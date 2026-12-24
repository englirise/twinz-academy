-- ============================================================
-- توينز أكاديمي — المرحلة الرابعة
--  1) الفروع (اختيارية): جدول فروع + ربط الموظف/المجموعة/الخزنة/المصروف بفرع
--  2) مستحقات المدرس (النسبة من الدفعات الفعلية، أو «غير محدد»)
--  3) مقارنة آخر ٦ شهور
--  4) فلتر فرع في تقرير الشهر
-- ============================================================

-- ---------- 1) الفروع ----------
create table if not exists public.branches (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id) on delete cascade,
  name text not null,
  phone text,
  address text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists branches_center_idx on public.branches(center_id, name);

alter table public.branches enable row level security;
drop policy if exists branches_read on public.branches;
create policy branches_read on public.branches for select to authenticated
  using (center_id = public.my_center_id());
drop policy if exists branches_write on public.branches;
create policy branches_write on public.branches for all to authenticated
  using (center_id = public.my_center_id() and public.is_owner())
  with check (center_id = public.my_center_id() and public.is_owner());

alter table public.profiles      add column if not exists branch_id uuid references public.branches(id) on delete set null;
alter table public.groups        add column if not exists branch_id uuid references public.branches(id) on delete set null;
alter table public.cash_sessions add column if not exists branch_id uuid references public.branches(id) on delete set null;
alter table public.expenses      add column if not exists branch_id uuid references public.branches(id) on delete set null;
alter table public.students      add column if not exists branch_id uuid references public.branches(id) on delete set null;

-- الفروع في whoami (عشان الواجهة تعرف القايمة)
create or replace function public.whoami() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'profile', to_jsonb(p),
    'center', (select to_jsonb(c) from public.centers c where c.id = p.center_id),
    'teacher', (select to_jsonb(t) from public.teachers t where t.id = p.teacher_id),
    'settings', (select to_jsonb(s) from public.settings s where s.center_id = p.center_id),
    'branches', coalesce((select jsonb_agg(to_jsonb(b) order by b.name) from public.branches b where b.center_id = p.center_id), '[]'::jsonb)
  )
  from public.profiles p
  where p.id = auth.uid() and p.active
$$;

-- ---------- 2) مستحقات المدرس ----------
create or replace function public.teacher_dues(p_month text default null, p_teacher uuid default null)
returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_center uuid := public.my_center_id();
  v_month text := coalesce(nullif(p_month,''), to_char(current_date,'YYYY-MM'));
  v_start date;
  v_end date;
  v_tid uuid := coalesce(p_teacher, public.my_teacher_id());
  v_pct numeric;
  v_rows jsonb;
  v_total numeric := 0;
  v_due numeric := 0;
  v_name text;
begin
  if v_center is null then raise exception 'غير مصرح'; end if;
  if not (public.is_owner() or public.is_admin() or v_tid = public.my_teacher_id()) then raise exception 'غير مصرح'; end if;
  if v_tid is null then
    return jsonb_build_object('month', v_month, 'teacher', null, 'pct', null, 'groups', '[]'::jsonb, 'collected', 0, 'due', null, 'pct_set', false);
  end if;
  v_start := (v_month || '-01')::date;
  v_end := (v_start + interval '1 month')::date;

  select t.name, t.commission_pct into v_name, v_pct from public.teachers t where t.id = v_tid and t.center_id = v_center;
  if v_pct is null then
    select s.teacher_commission_pct into v_pct from public.settings s where s.center_id = v_center;
  end if;

  select coalesce(jsonb_agg(x order by x->>'name'), '[]'::jsonb), coalesce(sum((x->>'collected')::numeric),0)
    into v_rows, v_total
    from (
      select jsonb_build_object(
        'id', g.id, 'name', g.name,
        'students', (select count(*) from public.students s where s.group_id = g.id and s.active),
        'collected', (select coalesce(sum(p.paid),0) from public.payments p
                      where p.group_id = g.id and p.voided = false
                        and (p.paid_at at time zone 'Africa/Cairo')::date >= v_start
                        and (p.paid_at at time zone 'Africa/Cairo')::date < v_end)
      ) as x
      from public.groups g
      where g.center_id = v_center and g.teacher_id = v_tid
    ) t;

  if v_pct is not null then v_due := round(v_total * v_pct / 100, 2); end if;

  return jsonb_build_object(
    'month', v_month,
    'teacher', v_name,
    'teacher_id', v_tid,
    'pct', v_pct,
    'pct_set', v_pct is not null,
    'groups', v_rows,
    'collected', v_total,
    'due', v_due
  );
end $$;

-- ---------- 3) مقارنة الشهور ----------
create or replace function public.month_series(p_months int default 6)
returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_center uuid := public.my_center_id();
  v_n int := greatest(1, least(coalesce(p_months,6), 24));
  v_out jsonb;
begin
  if not public.is_owner() then raise exception 'التقارير المالية للمالك بس'; end if;
  select coalesce(jsonb_agg(x order by x->>'month'), '[]'::jsonb) into v_out from (
    select jsonb_build_object(
      'month', to_char(m, 'YYYY-MM'),
      'income', (select coalesce(sum(p.paid),0) from public.payments p
                 where p.center_id = v_center and p.voided = false
                   and (p.paid_at at time zone 'Africa/Cairo')::date >= m::date
                   and (p.paid_at at time zone 'Africa/Cairo')::date < (m + interval '1 month')::date),
      'expenses', (select coalesce(sum(e.amount),0) from public.expenses e
                   where e.center_id = v_center and e.voided = false
                     and e.spent_on >= m::date and e.spent_on < (m + interval '1 month')::date),
      'receipts', (select count(*) from public.payments p
                   where p.center_id = v_center and p.voided = false
                     and (p.paid_at at time zone 'Africa/Cairo')::date >= m::date
                     and (p.paid_at at time zone 'Africa/Cairo')::date < (m + interval '1 month')::date),
      'attendance', (select count(*) from public.attendance a
                     where a.center_id = v_center and a.session_date >= m::date and a.session_date < (m + interval '1 month')::date),
      'absent', (select count(*) from public.attendance a
                 where a.center_id = v_center and a.status = 'absent'
                   and a.session_date >= m::date and a.session_date < (m + interval '1 month')::date)
    ) as x
    from generate_series(
      date_trunc('month', current_date) - ((v_n - 1) || ' month')::interval,
      date_trunc('month', current_date),
      interval '1 month') m
  ) t;
  return v_out;
end $$;

-- ---------- 4) تقرير الشهر + فلتر فرع ----------
drop function if exists public.monthly_report(text);
create or replace function public.monthly_report(p_month text, p_branch uuid default null)
returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_center uuid := public.my_center_id();
  v_start date;
  v_end date;
  v_admin boolean := true;
  v_tid uuid := public.my_teacher_id();
begin
  if not public.is_owner() then raise exception 'التقارير المالية للمالك بس'; end if;
  if v_center is null then return '{}'::jsonb; end if;
  if p_month is null or p_month !~ '^[0-9]{4}-[0-9]{2}$' then raise exception 'الشهر غير صحيح'; end if;
  v_start := (p_month || '-01')::date;
  v_end := (v_start + interval '1 month')::date;
  return jsonb_build_object(
    'month', p_month,
    'branch', p_branch,
    'income', (select coalesce(sum(p.paid),0) from public.payments p
               join public.students s on s.id = p.student_id
               left join public.groups g on g.id = s.group_id
               where p.center_id = v_center and p.voided = false
                 and (p_branch is null or g.branch_id = p_branch)
                 and (p.paid_at at time zone 'Africa/Cairo')::date >= v_start
                 and (p.paid_at at time zone 'Africa/Cairo')::date < v_end),
    'expenses', (select coalesce(sum(e.amount),0) from public.expenses e
                 where e.center_id = v_center and e.voided = false and e.spent_on >= v_start and e.spent_on < v_end
                   and (p_branch is null or e.branch_id = p_branch)),
    'receipts', (select count(*) from public.payments p
                 join public.students s on s.id = p.student_id
                 left join public.groups g on g.id = s.group_id
                 where p.center_id = v_center and p.voided = false
                   and (p_branch is null or g.branch_id = p_branch)
                   and (p.paid_at at time zone 'Africa/Cairo')::date >= v_start
                   and (p.paid_at at time zone 'Africa/Cairo')::date < v_end),
    'discounts', (select coalesce(sum(p.discount),0) from public.payments p
                  join public.students s on s.id = p.student_id
                  left join public.groups g on g.id = s.group_id
                  where p.center_id = v_center and p.voided = false
                    and (p_branch is null or g.branch_id = p_branch)
                    and (p.paid_at at time zone 'Africa/Cairo')::date >= v_start
                    and (p.paid_at at time zone 'Africa/Cairo')::date < v_end),
    'voids', (select count(*) from public.payments p
              where p.center_id = v_center and p.voided
                and (p.voided_at at time zone 'Africa/Cairo')::date >= v_start
                and (p.voided_at at time zone 'Africa/Cairo')::date < v_end),
    'attendance', (select count(*) from public.attendance a
                   left join public.groups g on g.id = a.group_id
                   where a.center_id = v_center and a.session_date >= v_start and a.session_date < v_end
                     and (p_branch is null or g.branch_id = p_branch)),
    'groups', coalesce((
      select jsonb_agg(x order by x->>'name')
      from (
        select jsonb_build_object(
          'id', g.id, 'name', g.name,
          'students', (select count(*) from public.students s where s.group_id = g.id and s.active),
          'marked', (select count(*) from public.attendance a where a.group_id = g.id and a.session_date >= v_start and a.session_date < v_end),
          'present', (select count(*) from public.attendance a where a.group_id = g.id and a.session_date >= v_start and a.session_date < v_end and a.status in ('present','late')),
          'absent', (select count(*) from public.attendance a where a.group_id = g.id and a.session_date >= v_start and a.session_date < v_end and a.status = 'absent'),
          'collected', (select coalesce(sum(p.paid),0) from public.payments p
                        where p.group_id = g.id and p.voided = false
                          and (p.paid_at at time zone 'Africa/Cairo')::date >= v_start
                          and (p.paid_at at time zone 'Africa/Cairo')::date < v_end)
        ) as x
        from public.groups g
        where g.center_id = v_center and (v_admin or g.teacher_id = v_tid)
          and (p_branch is null or g.branch_id = p_branch)
      ) t
    ), '[]'::jsonb)
  );
end $$;

grant execute on function public.teacher_dues(text, uuid) to authenticated;
grant execute on function public.month_series(int) to authenticated;
grant execute on function public.monthly_report(text, uuid) to authenticated;

-- ---------- ربط الخزنة والمصروف بالفرع تلقائيًا من فرع الموظف ----------
create or replace function public.set_branch_from_staff() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.branch_id is null then
    if tg_table_name = 'cash_sessions' then
      select p.branch_id into new.branch_id from public.profiles p where p.id = new.staff_id;
    elsif tg_table_name = 'expenses' then
      select p.branch_id into new.branch_id from public.profiles p where p.id = new.paid_by;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_cash_branch on public.cash_sessions;
create trigger trg_cash_branch before insert on public.cash_sessions
  for each row execute function public.set_branch_from_staff();

drop trigger if exists trg_expense_branch on public.expenses;
create trigger trg_expense_branch before insert on public.expenses
  for each row execute function public.set_branch_from_staff();
