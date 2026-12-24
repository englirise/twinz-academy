-- ============================================================
-- توينز أكاديمي — المرحلة السابعة
--  نسب المدرسين والتسوية الشهرية:
--   1) ربط المصروف بمدرس وشهر (صرف مستحقات)
--   2) كشف تسوية لكل المدرسين في شهر: التحصيل، النسبة، المستحق، المصروف، الباقي
--   3) صرف مستحقات (بيتسجل مصروف في الخزنة + تنبيه للمالك)
--   4) إلغاء صرف (void) — مفيش حذف، والسجل بيفضل
-- ============================================================

-- ---------- 1) ربط المصروف بمدرس وشهر ----------
alter table public.expenses add column if not exists teacher_id uuid references public.teachers(id) on delete set null;
alter table public.expenses add column if not exists teacher_month text;
create index if not exists expenses_teacher_idx on public.expenses(teacher_id, teacher_month);

-- ---------- 2) كشف التسوية ----------
create or replace function public.teachers_settlement(p_month text default null)
returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_center uuid := public.my_center_id();
  v_month  text := coalesce(nullif(btrim(p_month), ''), to_char(current_date, 'YYYY-MM'));
  v_start  date;
  v_end    date;
  v_rows   jsonb;
  v_col    numeric := 0;
  v_due    numeric := 0;
  v_paid   numeric := 0;
begin
  if v_center is null then raise exception 'غير مصرح'; end if;
  if not public.is_owner() then raise exception 'غير مصرح — التسويات للمالك بس'; end if;
  if v_month !~ '^\d{4}-\d{2}$' then raise exception 'الشهر غير صحيح'; end if;

  v_start := (v_month || '-01')::date;
  v_end   := (v_start + interval '1 month')::date;

  with base as (
    select
      t.id,
      t.name,
      t.phone,
      coalesce(
        t.commission_pct,
        (select s.teacher_commission_pct from public.settings s where s.center_id = v_center)
      ) as pct,
      (t.commission_pct is not null) as pct_own,
      (select count(*) from public.groups g where g.teacher_id = t.id and g.center_id = v_center) as groups_count,
      (select coalesce(sum(p.paid), 0)
         from public.payments p
         join public.groups g on g.id = p.group_id
        where g.teacher_id = t.id
          and p.voided = false
          and (p.paid_at at time zone 'Africa/Cairo')::date >= v_start
          and (p.paid_at at time zone 'Africa/Cairo')::date <  v_end) as collected,
      (select coalesce(sum(e.amount), 0)
         from public.expenses e
        where e.teacher_id = t.id
          and e.teacher_month = v_month
          and e.voided = false) as paid
    from public.teachers t
    where t.center_id = v_center and t.active
  ), calc as (
    select b.*,
           case when b.pct is null then null else round(b.collected * b.pct / 100, 2) end as due
    from base b
  )
  select
    coalesce(jsonb_agg(jsonb_build_object(
      'id', id,
      'name', name,
      'phone', phone,
      'pct', pct,
      'pct_set', pct is not null,
      'pct_own', pct_own,
      'groups', groups_count,
      'collected', collected,
      'due', due,
      'paid', paid,
      'remaining', case when due is null then null else due - paid end
    ) order by name), '[]'::jsonb),
    coalesce(sum(collected), 0),
    coalesce(sum(due), 0),
    coalesce(sum(paid), 0)
  into v_rows, v_col, v_due, v_paid
  from calc;

  return jsonb_build_object(
    'month', v_month,
    'teachers', v_rows,
    'totals', jsonb_build_object(
      'collected', v_col,
      'due', v_due,
      'paid', v_paid,
      'remaining', v_due - v_paid
    )
  );
end $$;

-- ---------- 3) صرف مستحقات مدرس ----------
create or replace function public.pay_teacher(
  p_teacher uuid,
  p_month   text,
  p_amount  numeric,
  p_note    text default null
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_center uuid := public.my_center_id();
  v_month  text := btrim(coalesce(p_month, ''));
  v_name   text;
  v_id     uuid;
  v_title  text;
begin
  if not public.is_owner() then raise exception 'غير مصرح — صرف المستحقات للمالك بس'; end if;
  if v_center is null then raise exception 'غير مصرح'; end if;
  if v_month !~ '^\d{4}-\d{2}$' then raise exception 'الشهر غير صحيح'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'المبلغ غير صحيح'; end if;

  select t.name into v_name from public.teachers t
   where t.id = p_teacher and t.center_id = v_center and t.active;
  if v_name is null then raise exception 'المدرس غير موجود'; end if;

  v_title := 'مستحقات ' || v_name || ' — ' || v_month;

  insert into public.expenses(
    center_id, title, amount, category, spent_on, paid_by, paid_by_name, note, teacher_id, teacher_month
  ) values (
    v_center, v_title, p_amount, 'مستحقات مدرسين', current_date,
    auth.uid(), public.my_name(), nullif(btrim(coalesce(p_note, '')), ''), p_teacher, v_month
  ) returning id into v_id;

  perform public.raise_alert(
    'teacher_payout',
    'صرف مستحقات مدرس',
    v_name || ' — ' || v_month || ' — ' || to_char(p_amount, 'FM999G999D99') || ' ج.م'
      || coalesce(' (' || nullif(btrim(p_note), '') || ')', ''),
    'expenses', v_id,
    jsonb_build_object('teacher_id', p_teacher, 'month', v_month, 'amount', p_amount)
  );

  return jsonb_build_object('ok', true, 'id', v_id, 'title', v_title, 'amount', p_amount);
end $$;

-- ---------- 4) إلغاء صرف (بدون حذف) ----------
create or replace function public.void_teacher_payout(
  p_expense uuid,
  p_reason  text
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_center uuid := public.my_center_id();
  v_row public.expenses%rowtype;
begin
  if not public.is_owner() then raise exception 'غير مصرح'; end if;
  select * into v_row from public.expenses
   where id = p_expense and center_id = v_center and teacher_id is not null;
  if v_row.id is null then raise exception 'الصرف غير موجود'; end if;
  if v_row.voided then raise exception 'الصرف ملغي بالفعل'; end if;

  update public.expenses
     set voided = true, voided_at = now(), voided_by = auth.uid(),
         void_reason = nullif(btrim(coalesce(p_reason, '')), '')
   where id = p_expense;

  perform public.raise_alert(
    'teacher_payout_void',
    'إلغاء صرف مستحقات',
    v_row.title || ' — ' || to_char(v_row.amount, 'FM999G999D99') || ' ج.م'
      || coalesce(' — السبب: ' || nullif(btrim(p_reason), ''), ''),
    'expenses', p_expense,
    jsonb_build_object('teacher_id', v_row.teacher_id, 'month', v_row.teacher_month, 'amount', v_row.amount)
  );

  return jsonb_build_object('ok', true, 'id', p_expense);
end $$;

revoke execute on function public.teachers_settlement(text) from public, anon;
revoke execute on function public.pay_teacher(uuid, text, numeric, text) from public, anon;
revoke execute on function public.void_teacher_payout(uuid, text) from public, anon;
grant execute on function public.teachers_settlement(text) to authenticated;
grant execute on function public.pay_teacher(uuid, text, numeric, text) to authenticated;
grant execute on function public.void_teacher_payout(uuid, text) to authenticated;
