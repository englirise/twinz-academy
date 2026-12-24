-- ============================================================
-- توينز أكاديمي — المرحلة الخامسة
--  1) الامتحانات والدرجات (لكل مجموعة، وكل مدرس لمجموعته بس)
--  2) كشف درجات الطالب + متوسطه
--  3) تقرير مستوى الطالب (درجات + حضور + تأخير) في صفحة واحدة
--  4) بوابة ولي الأمر — مسودة مقفولة (مفيش أي وصول لحد ما كريم يوافق)
-- ============================================================

-- ---------- 1) الامتحانات ----------
create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  name text not null,
  exam_date date not null default current_date,
  max_score numeric(6,2) not null default 100,
  note text,
  active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_by_name text,
  created_at timestamptz not null default now()
);
create index if not exists exams_center_group_idx on public.exams(center_id, group_id, exam_date desc);

create table if not exists public.exam_scores (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id) on delete cascade,
  exam_id uuid not null references public.exams(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  score numeric(6,2),
  note text,
  recorded_by uuid references auth.users(id) on delete set null,
  recorded_by_name text,
  updated_at timestamptz not null default now(),
  unique (exam_id, student_id)
);
create index if not exists exam_scores_student_idx on public.exam_scores(center_id, student_id);

alter table public.exams enable row level security;
alter table public.exam_scores enable row level security;

-- القراءة: الإدارة + مدرس المجموعة
drop policy if exists exams_read on public.exams;
create policy exams_read on public.exams for select to authenticated
  using (center_id = public.my_center_id() and (public.is_admin() or group_id in (
    select g.id from public.groups g where g.teacher_id = public.my_teacher_id()
  )));

drop policy if exists exams_insert on public.exams;
create policy exams_insert on public.exams for insert to authenticated
  with check (center_id = public.my_center_id() and (public.is_admin() or group_id in (
    select g.id from public.groups g where g.teacher_id = public.my_teacher_id()
  )));

drop policy if exists exams_update on public.exams;
create policy exams_update on public.exams for update to authenticated
  using (center_id = public.my_center_id() and (public.is_admin() or group_id in (
    select g.id from public.groups g where g.teacher_id = public.my_teacher_id()
  )))
  with check (center_id = public.my_center_id());

drop policy if exists exams_delete on public.exams;
create policy exams_delete on public.exams for delete to authenticated
  using (center_id = public.my_center_id() and public.is_owner());

-- الدرجات: نفس المنطق
drop policy if exists scores_read on public.exam_scores;
create policy scores_read on public.exam_scores for select to authenticated
  using (center_id = public.my_center_id() and (
    public.is_admin() or exists (
      select 1 from public.exams e join public.groups g on g.id = e.group_id
      where e.id = exam_scores.exam_id and g.teacher_id = public.my_teacher_id()
    )
  ));

drop policy if exists scores_write on public.exam_scores;
create policy scores_write on public.exam_scores for insert to authenticated
  with check (center_id = public.my_center_id() and (
    public.is_admin() or exists (
      select 1 from public.exams e join public.groups g on g.id = e.group_id
      where e.id = exam_scores.exam_id and g.teacher_id = public.my_teacher_id()
    )
  ));

drop policy if exists scores_update on public.exam_scores;
create policy scores_update on public.exam_scores for update to authenticated
  using (center_id = public.my_center_id() and (
    public.is_admin() or exists (
      select 1 from public.exams e join public.groups g on g.id = e.group_id
      where e.id = exam_scores.exam_id and g.teacher_id = public.my_teacher_id()
    )
  ))
  with check (center_id = public.my_center_id());

-- ---------- 2) سجل التدقيق على الامتحانات والدرجات ----------
drop trigger if exists audit_exams on public.exams;
create trigger audit_exams after insert or update or delete on public.exams
  for each row execute function public.audit_row();

drop trigger if exists audit_scores on public.exam_scores;
create trigger audit_scores after insert or update or delete on public.exam_scores
  for each row execute function public.audit_row();

-- ---------- 3) كشف درجات طالب ----------
create or replace function public.student_grades(p_student uuid)
returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_center uuid := public.my_center_id();
  v_s public.students;
  v_rows jsonb;
  v_avg numeric;
  v_count int;
begin
  select * into v_s from public.students where id = p_student and center_id = v_center;
  if not found then raise exception 'الطالب غير موجود'; end if;
  if not (public.is_admin() or public.teacher_owns_student(p_student)) then raise exception 'غير مصرح'; end if;

  select coalesce(jsonb_agg(jsonb_build_object(
            'exam_id', e.id, 'name', e.name, 'date', e.exam_date, 'max_score', e.max_score,
            'score', s.score,
            'pct', case when s.score is null then null else round(s.score * 100 / nullif(e.max_score,0), 1) end,
            'note', s.note, 'group', g.name
          ) order by e.exam_date desc), '[]'::jsonb)
    into v_rows
    from public.exams e
    join public.groups g on g.id = e.group_id
    left join public.exam_scores s on s.exam_id = e.id and s.student_id = p_student
   where e.center_id = v_center and e.active
     and (v_s.group_id is not null and e.group_id = v_s.group_id or s.id is not null);

  select round(avg(s.score * 100 / nullif(e.max_score,0)), 1), count(*)
    into v_avg, v_count
    from public.exam_scores s join public.exams e on e.id = s.exam_id
   where s.student_id = p_student and s.score is not null and e.max_score > 0;

  return jsonb_build_object(
    'student', to_jsonb(v_s),
    'exams', v_rows,
    'average_pct', v_avg,
    'graded_count', v_count
  );
end $$;

-- ---------- 4) تقرير مستوى الطالب (درجات + حضور + تأخير) ----------
create or replace function public.student_level(p_student uuid, p_month text default null)
returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_center uuid := public.my_center_id();
  v_grades jsonb;
  v_att jsonb;
  v_s public.students;
begin
  select * into v_s from public.students where id = p_student and center_id = v_center;
  if not found then raise exception 'الطالب غير موجود'; end if;
  if not (public.is_admin() or public.teacher_owns_student(p_student)) then raise exception 'غير مصرح'; end if;

  v_grades := public.student_grades(p_student);
  v_att := public.student_attendance_report(p_student, p_month);

  return jsonb_build_object(
    'student', to_jsonb(v_s),
    'group', v_att->'group',
    'center', (select to_jsonb(c) from public.centers c where c.id = v_center),
    'settings', v_att->'settings',
    'month', v_att->>'month',
    'average_pct', v_grades->'average_pct',
    'graded_count', v_grades->'graded_count',
    'exams', v_grades->'exams',
    'sessions_expected', v_att->'sessions_expected',
    'present', v_att->'present',
    'absent', v_att->'absent',
    'late', v_att->'late',
    'excused', v_att->'excused',
    'attended', v_att->'attended',
    'pct', v_att->'pct',
    'absent_dates', v_att->'absent_dates'
  );
end $$;

-- ---------- 5) بوابة ولي الأمر — مسودة مقفولة ----------
-- الجدول موجود للتجهيز، بس مفيهوش أي سياسة قراءة لأي حد غير المالك،
-- ومفيش أي مفتاح بيتفعّل من غير موافقة كريم.
create table if not exists public.parent_links (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  token text not null unique default replace(gen_random_uuid()::text,'-',''),
  active boolean not null default false,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz,
  note text
);
alter table public.parent_links enable row level security;

drop policy if exists parent_links_owner on public.parent_links;
create policy parent_links_owner on public.parent_links for all to authenticated
  using (center_id = public.my_center_id() and public.is_owner())
  with check (center_id = public.my_center_id() and public.is_owner());

grant execute on function public.student_grades(uuid) to authenticated;
grant execute on function public.student_level(uuid, text) to authenticated;
