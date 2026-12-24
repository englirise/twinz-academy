-- ============================================================
-- توينز أكاديمي — المرحلة التالتة
--  1) إعدادات السنتر: شعار + ألوان + تليفون (بيظهروا في الكارت والتقارير)
--  2) تصنيفات المصروفات (قابلة للتعديل من الإعدادات، مربوطة بالخزنة)
--  3) نسبة المدرسين كإعداد (فاضية لحد ما كريم يحددها)
--  4) تقرير حضور شهري لكل طالب + رسالة غياب جاهزة لولي الأمر
-- ============================================================

-- ---------- 1) إعدادات السنتر ----------
alter table public.settings add column if not exists logo text;                       -- صورة الشعار (data URL)
alter table public.settings add column if not exists primary_color text not null default '#0B1B33';
alter table public.settings add column if not exists accent_color  text not null default '#D9A521';
alter table public.settings add column if not exists card_size text not null default 'cr80';  -- cr80 | a4
alter table public.settings add column if not exists expense_categories jsonb not null
  default '["إيجار","كهربا","مرتبات","مستلزمات","غيرها"]'::jsonb;
alter table public.settings add column if not exists teacher_commission_pct numeric;   -- فاضي = لسه متحددش
alter table public.settings add column if not exists absence_message text;             -- قالب رسالة الغياب

-- ---------- 2) تقرير الحضور الشهري لطالب ----------
create or replace function public.student_attendance_report(p_student uuid, p_month text default null)
returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_center uuid := public.my_center_id();
  v_s public.students;
  v_g public.groups;
  v_month text := coalesce(nullif(p_month,''), to_char(current_date, 'YYYY-MM'));
  v_start date;
  v_end date;
  v_today date := current_date;
  v_expected int := 0;
  v_present int := 0;
  v_absent int := 0;
  v_late int := 0;
  v_excused int := 0;
  v_absent_dates jsonb;
  v_records jsonb;
  v_dows int[];
  v_pct numeric := 0;
begin
  select * into v_s from public.students where id = p_student and center_id = v_center;
  if not found then raise exception 'الطالب غير موجود'; end if;
  if not (public.is_admin() or public.teacher_owns_student(p_student)) then raise exception 'غير مصرح'; end if;
  if v_s.group_id is not null then select * into v_g from public.groups where id = v_s.group_id; end if;

  v_start := to_date(v_month || '-01', 'YYYY-MM-DD');
  v_end   := (v_start + interval '1 month - 1 day')::date;

  -- أيام المجموعة (0=الأحد ... 6=السبت)
  select coalesce(array_agg(case d
             when 'sun' then 0 when 'mon' then 1 when 'tue' then 2 when 'wed' then 3
             when 'thu' then 4 when 'fri' then 5 when 'sat' then 6 end), '{}')
    into v_dows
    from unnest(coalesce(v_g.days, '{}')) d
    where d in ('sun','mon','tue','wed','thu','fri','sat');

  -- عدد الحصص المتوقعة = أيام المجموعة داخل الشهر (من تاريخ اشتراك الطالب لحد النهاردة)
  select count(*) into v_expected
    from generate_series(v_start, least(v_end, v_today), interval '1 day') d
    where extract(dow from d)::int = any(v_dows)
      and d::date >= greatest(v_start, coalesce(v_s.joined_at, v_start));

  select
    count(*) filter (where a.status = 'present'),
    count(*) filter (where a.status = 'absent'),
    count(*) filter (where a.status = 'late'),
    count(*) filter (where a.status = 'excused')
    into v_present, v_absent, v_late, v_excused
    from public.attendance a
    where a.student_id = p_student and a.session_date between v_start and v_end;

  select coalesce(jsonb_agg(to_char(a.session_date,'YYYY-MM-DD') order by a.session_date), '[]'::jsonb)
    into v_absent_dates
    from public.attendance a
    where a.student_id = p_student and a.session_date between v_start and v_end
      and a.status = 'absent';

  select coalesce(jsonb_agg(jsonb_build_object(
            'date', to_char(a.session_date,'YYYY-MM-DD'),
            'status', a.status,
            'note', a.note,
            'recorded_by_name', (select pr.full_name from public.profiles pr where pr.id = a.recorded_by)
          ) order by a.session_date desc), '[]'::jsonb)
    into v_records
    from public.attendance a
    where a.student_id = p_student and a.session_date between v_start and v_end;

  if v_expected > 0 then
    v_pct := round((v_present + v_late)::numeric * 100 / v_expected, 0);
  end if;

  return jsonb_build_object(
    'student', to_jsonb(v_s),
    'group', (select to_jsonb(g) from public.groups g where g.id = v_s.group_id),
    'center', (select to_jsonb(c) from public.centers c where c.id = v_center),
    'settings', (select jsonb_build_object('logo', s.logo, 'primary_color', s.primary_color,
                                           'accent_color', s.accent_color, 'absence_message', s.absence_message)
                 from public.settings s where s.center_id = v_center),
    'month', v_month,
    'month_start', v_start,
    'month_end', v_end,
    'today', v_today,
    'group_days', coalesce(v_g.days, '{}'),
    'sessions_expected', v_expected,
    'present', v_present,
    'absent', v_absent,
    'late', v_late,
    'excused', v_excused,
    'attended', v_present + v_late,
    'pct', v_pct,
    'absent_dates', v_absent_dates,
    'records', v_records
  );
end $$;

-- ---------- 3) كل الغياب في شهر (للتنبيه الجماعي لأولياء الأمور) ----------
create or replace function public.month_absences(p_month text default null)
returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_center uuid := public.my_center_id();
  v_month text := coalesce(nullif(p_month,''), to_char(current_date, 'YYYY-MM'));
  v_start date := to_date(coalesce(nullif(p_month,''), to_char(current_date,'YYYY-MM')) || '-01', 'YYYY-MM-DD');
  v_end date;
  v_out jsonb;
begin
  if not public.is_admin() then raise exception 'غير مصرح'; end if;
  v_end := (v_start + interval '1 month - 1 day')::date;
  select coalesce(jsonb_agg(x order by x->>'student_name'), '[]'::jsonb) into v_out from (
    select jsonb_build_object(
             'student_id', s.id,
             'student_name', s.name,
             'code', s.code,
             'parent_phone', coalesce(s.parent_phone, s.phone),
             'group_name', g.name,
             'absences', count(*),
             'dates', jsonb_agg(to_char(a.session_date,'YYYY-MM-DD') order by a.session_date)
           ) as x
      from public.attendance a
      join public.students s on s.id = a.student_id
      left join public.groups g on g.id = s.group_id
     where a.center_id = v_center and a.status = 'absent'
       and a.session_date between v_start and v_end
     group by s.id, s.name, s.code, s.parent_phone, s.phone, g.name
  ) t;
  return jsonb_build_object('month', v_month, 'students', v_out);
end $$;

grant execute on function public.student_attendance_report(uuid, text) to authenticated;
grant execute on function public.month_absences(text) to authenticated;
