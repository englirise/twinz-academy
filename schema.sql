-- ============================================================
-- Twinz Academy — قاعدة بيانات نظام إدارة السنتر (النسخة 1)
-- Supabase / PostgreSQL
-- ملاحظة: مفيش حذف نهائي لأي سجل مالي أو حضور. الإلغاء (void) بس.
-- ============================================================
create extension if not exists pgcrypto with schema extensions;

-- ---------- الجداول ----------

create table if not exists public.centers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  address text,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  center_id uuid references public.centers(id) on delete cascade,
  full_name text not null default '',
  phone text,
  role text not null default 'pending' check (role in ('owner','secretary','teacher','pending')),
  teacher_id uuid,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.teachers (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id) on delete cascade,
  name text not null,
  phone text,
  commission_pct numeric(5,2) not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_teacher_fk') then
    alter table public.profiles add constraint profiles_teacher_fk
      foreign key (teacher_id) references public.teachers(id) on delete set null;
  end if;
end $$;

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id) on delete cascade,
  name text not null,
  color text not null default '#0B1B33',
  sort_order int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id) on delete cascade,
  name text not null,
  subject_id uuid references public.subjects(id) on delete set null,
  teacher_id uuid references public.teachers(id) on delete set null,
  days text[] not null default '{}',
  time text,
  monthly_fee numeric(10,2) not null default 0,
  capacity int,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id) on delete cascade,
  code text not null,
  name text not null,
  phone text,
  parent_phone text,
  group_id uuid references public.groups(id) on delete set null,
  grade text,
  school text,
  notes text,
  active boolean not null default true,
  joined_at date not null default current_date,
  created_at timestamptz not null default now(),
  unique (center_id, code)
);
create index if not exists students_center_group_idx on public.students(center_id, group_id);
create index if not exists students_center_name_idx on public.students(center_id, lower(name));

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  group_id uuid references public.groups(id) on delete set null,
  session_date date not null default current_date,
  status text not null default 'present' check (status in ('present','absent','late','excused')),
  note text,
  recorded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (student_id, session_date)
);
create index if not exists attendance_center_date_idx on public.attendance(center_id, session_date);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id) on delete cascade,
  receipt_no bigint not null,
  student_id uuid not null references public.students(id) on delete cascade,
  group_id uuid references public.groups(id) on delete set null,
  month text not null,
  gross numeric(10,2) not null default 0,
  discount numeric(10,2) not null default 0,
  paid numeric(10,2) not null default 0,
  method text not null default 'cash',
  note text,
  received_by uuid references auth.users(id) on delete set null,
  received_by_name text,
  paid_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  voided boolean not null default false,
  voided_at timestamptz,
  voided_by uuid references auth.users(id) on delete set null,
  voided_by_name text,
  void_reason text,
  unique (center_id, receipt_no)
);
create index if not exists payments_center_month_idx on public.payments(center_id, month);
create index if not exists payments_center_paid_at_idx on public.payments(center_id, paid_at);
create unique index if not exists payments_live_unique on public.payments(student_id, month) where voided = false;

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id) on delete cascade,
  title text not null,
  amount numeric(10,2) not null default 0,
  category text not null default 'عام',
  spent_on date not null default current_date,
  paid_by uuid references auth.users(id) on delete set null,
  paid_by_name text,
  note text,
  created_at timestamptz not null default now(),
  voided boolean not null default false,
  voided_at timestamptz,
  voided_by uuid references auth.users(id) on delete set null,
  void_reason text
);

create table if not exists public.cash_sessions (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id) on delete cascade,
  staff_id uuid not null references auth.users(id) on delete cascade,
  staff_name text,
  session_date date not null default current_date,
  expected numeric(10,2) not null default 0,
  counted numeric(10,2) not null default 0,
  handed numeric(10,2) not null default 0,
  difference numeric(10,2) not null default 0,
  note text,
  created_at timestamptz not null default now()
);
create unique index if not exists cash_sessions_unique on public.cash_sessions(center_id, staff_id, session_date);

create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id) on delete cascade,
  kind text not null,
  title text not null,
  body text,
  record_table text,
  record_id uuid,
  payload jsonb not null default '{}'::jsonb,
  actor_id uuid,
  actor_name text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists alerts_center_idx on public.alerts(center_id, created_at desc);

create table if not exists public.audit_log (
  id bigserial primary key,
  center_id uuid,
  actor_id uuid,
  actor_name text,
  action text not null,
  table_name text not null,
  record_id uuid,
  summary text,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_center_idx on public.audit_log(center_id, created_at desc);

create table if not exists public.settings (
  center_id uuid primary key references public.centers(id) on delete cascade,
  default_fee numeric(10,2) not null default 0,
  receipt_seq bigint not null default 1000,
  months jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- ---------- دوال مساعدة ----------

create or replace function public.norm_phone(p text) returns text
language sql immutable as $$
  select case
    when p is null then null
    else (
      with d as (select regexp_replace(p, '[^0-9]', '', 'g') as v)
      select case
        when length(v) = 12 and left(v,2) = '20' then '0' || substr(v,3)
        when length(v) = 10 and left(v,1) = '1' then '0' || v
        else v
      end from d
    )
  end
$$;

create or replace function public.my_center_id() returns uuid
language sql stable security definer set search_path = public, pg_temp as $$
  select center_id from public.profiles where id = auth.uid() and active limit 1
$$;

create or replace function public.my_role() returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select role from public.profiles where id = auth.uid() and active limit 1
$$;

create or replace function public.my_name() returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select full_name from public.profiles where id = auth.uid() limit 1
$$;

create or replace function public.my_teacher_id() returns uuid
language sql stable security definer set search_path = public, pg_temp as $$
  select teacher_id from public.profiles where id = auth.uid() and active limit 1
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select role in ('owner','secretary') from public.profiles where id = auth.uid() and active limit 1), false)
$$;

create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select role = 'owner' from public.profiles where id = auth.uid() and active limit 1), false)
$$;

create or replace function public.teacher_owns_group(p_group uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.groups g
    where g.id = p_group
      and g.teacher_id is not null
      and g.teacher_id = (select teacher_id from public.profiles where id = auth.uid() and active)
  )
$$;

create or replace function public.teacher_owns_student(p_student uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.students s
    join public.groups g on g.id = s.group_id
    where s.id = p_student
      and g.teacher_id is not null
      and g.teacher_id = (select teacher_id from public.profiles where id = auth.uid() and active)
  )
$$;

-- ---------- سجل التدقيق ----------

create or replace function public.audit_row() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_actor uuid := auth.uid();
  v_name text;
  v_center uuid;
  v_action text;
  v_before jsonb;
  v_after jsonb;
begin
  if TG_OP = 'INSERT' then
    v_action := 'insert'; v_after := to_jsonb(new);
  elsif TG_OP = 'UPDATE' then
    v_action := 'update'; v_before := to_jsonb(old); v_after := to_jsonb(new);
  else
    v_action := 'delete'; v_before := to_jsonb(old);
  end if;

  select full_name into v_name from public.profiles where id = v_actor;
  v_center := coalesce(
    (v_after->>'center_id')::uuid,
    (v_before->>'center_id')::uuid,
    public.my_center_id()
  );

  insert into public.audit_log(center_id, actor_id, actor_name, action, table_name, record_id, before, after)
  values (
    v_center, v_actor, coalesce(v_name, 'النظام'), v_action, TG_TABLE_NAME,
    coalesce((v_after->>'id')::uuid, (v_before->>'id')::uuid),
    v_before, v_after
  );
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['students','groups','teachers','subjects','payments','attendance','expenses','cash_sessions','profiles','centers']
  loop
    execute format('drop trigger if exists trg_audit on public.%I', t);
    execute format('create trigger trg_audit after insert or update or delete on public.%I for each row execute function public.audit_row()', t);
  end loop;
end $$;

-- ---------- التنبيهات ----------

create or replace function public.raise_alert(
  p_kind text,
  p_title text,
  p_body text default null,
  p_table text default null,
  p_record uuid default null,
  p_payload jsonb default '{}'::jsonb
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_id uuid;
  v_center uuid := public.my_center_id();
  v_name text := public.my_name();
begin
  if v_center is null then
    return null;
  end if;
  insert into public.alerts(center_id, kind, title, body, record_table, record_id, payload, actor_id, actor_name)
  values (v_center, p_kind, p_title, p_body, p_table, p_record, coalesce(p_payload, '{}'::jsonb), auth.uid(), v_name)
  returning id into v_id;
  return v_id;
end $$;

-- تنبيهات تلقائية على التغييرات الحساسة
create or replace function public.alert_sensitive_change() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_center uuid := coalesce((to_jsonb(new)->>'center_id')::uuid, public.my_center_id());
  v_name text := public.my_name();
begin
  if TG_TABLE_NAME = 'students' then
    if TG_OP = 'UPDATE' and (old.grade is distinct from new.grade) then
      insert into public.alerts(center_id, kind, title, body, record_table, record_id, payload, actor_id, actor_name)
      values (v_center, 'grade_change', 'تعديل درجة طالب',
        v_name || ' عدّل درجة الطالب ' || new.name || ' من «' || coalesce(old.grade,'-') || '» إلى «' || coalesce(new.grade,'-') || '»',
        'students', new.id, jsonb_build_object('from', old.grade, 'to', new.grade), auth.uid(), v_name);
    end if;
    if TG_OP = 'UPDATE' and old.active and not new.active then
      insert into public.alerts(center_id, kind, title, body, record_table, record_id, payload, actor_id, actor_name)
      values (v_center, 'student_archived', 'أرشفة/حذف طالب',
        v_name || ' أرشف الطالب ' || new.name || ' (كود ' || new.code || ')',
        'students', new.id, '{}'::jsonb, auth.uid(), v_name);
    end if;
  elsif TG_TABLE_NAME = 'groups' then
    if TG_OP = 'UPDATE' and (old.monthly_fee is distinct from new.monthly_fee) then
      insert into public.alerts(center_id, kind, title, body, record_table, record_id, payload, actor_id, actor_name)
      values (v_center, 'fee_change', 'تعديل سعر مجموعة',
        v_name || ' عدّل سعر مجموعة ' || new.name || ' من ' || old.monthly_fee || ' إلى ' || new.monthly_fee || ' جنيه',
        'groups', new.id, jsonb_build_object('from', old.monthly_fee, 'to', new.monthly_fee), auth.uid(), v_name);
    end if;
  elsif TG_TABLE_NAME = 'teachers' then
    if TG_OP = 'UPDATE' and (old.commission_pct is distinct from new.commission_pct) then
      insert into public.alerts(center_id, kind, title, body, record_table, record_id, payload, actor_id, actor_name)
      values (v_center, 'commission_change', 'تعديل نسبة مدرس',
        v_name || ' عدّل نسبة ' || new.name || ' من ' || old.commission_pct || '% إلى ' || new.commission_pct || '%',
        'teachers', new.id, jsonb_build_object('from', old.commission_pct, 'to', new.commission_pct), auth.uid(), v_name);
    end if;
  end if;
  return null;
end $$;

drop trigger if exists trg_alert_students on public.students;
create trigger trg_alert_students after update on public.students
for each row execute function public.alert_sensitive_change();

drop trigger if exists trg_alert_groups on public.groups;
create trigger trg_alert_groups after update on public.groups
for each row execute function public.alert_sensitive_change();

drop trigger if exists trg_alert_teachers on public.teachers;
create trigger trg_alert_teachers after update on public.teachers
for each row execute function public.alert_sensitive_change();

-- ---------- حماية الصلاحيات ----------

create or replace function public.guard_profile_update() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  new.id := old.id;
  if auth.uid() is not null and not public.is_owner() then
    new.role := old.role;
    new.center_id := old.center_id;
    new.teacher_id := old.teacher_id;
    new.active := old.active;
  end if;
  return new;
end $$;

drop trigger if exists trg_guard_profile on public.profiles;
create trigger trg_guard_profile before update on public.profiles
for each row execute function public.guard_profile_update();

-- السكرتير ما يقدرش يغيّر سعر ولا يأرشف طالب ولا يغيّر مدرس المجموعة
create or replace function public.guard_staff_edits() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null or public.is_owner() then
    return new;
  end if;
  if TG_TABLE_NAME = 'groups' then
    new.monthly_fee := old.monthly_fee;
  elsif TG_TABLE_NAME = 'students' then
    if old.active and not new.active then
      new.active := true;
    end if;
    new.center_id := old.center_id;
  end if;
  return new;
end $$;

drop trigger if exists trg_guard_group on public.groups;
create trigger trg_guard_group before update on public.groups
for each row execute function public.guard_staff_edits();

drop trigger if exists trg_guard_student on public.students;
create trigger trg_guard_student before update on public.students
for each row execute function public.guard_staff_edits();

-- ---------- إنشاء حسابات الموظفين (مالك فقط) ----------

-- مولد كلمات مرور
create or replace function public.gen_password(p_len int default 10) returns text
language sql volatile as $$
  select (select string_agg(substr('abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ', (random()*45)::int + 1, 1), '') from generate_series(1, greatest(p_len - 2, 6)))
      || (random()*9)::int::text || (random()*9)::int::text
$$;

create or replace function public.admin_create_staff(
  p_phone text,
  p_password text,
  p_full_name text,
  p_role text,
  p_teacher_id uuid default null
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_center uuid;
  v_email text;
  v_phone text;
  v_uid uuid;
  v_pw text;
  v_teacher uuid := p_teacher_id;
begin
  if not public.is_owner() then
    raise exception 'غير مصرح';
  end if;
  if p_role not in ('owner','secretary','teacher') then
    raise exception 'الدور غير صحيح';
  end if;
  v_center := public.my_center_id();
  v_phone := public.norm_phone(p_phone);
  if v_phone is null or length(v_phone) < 8 then
    raise exception 'رقم الموبايل غير صحيح';
  end if;
  v_email := v_phone || '@twinz.local';
  if exists (select 1 from auth.users where email = v_email) then
    raise exception 'الرقم ده مسجل بالفعل';
  end if;

  if p_password is null or length(p_password) < 6 then
    v_pw := public.gen_password(10);
  else
    v_pw := p_password;
  end if;

  if p_role = 'teacher' and v_teacher is null then
    insert into public.teachers (center_id, name, phone)
    values (v_center, coalesce(nullif(p_full_name,''), 'مدرس'), v_phone)
    returning id into v_teacher;
  end if;

  v_uid := gen_random_uuid();
  insert into auth.users (
    id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_sso_user, is_anonymous,
    phone, confirmation_token, recovery_token, email_change, email_change_token_new,
    email_change_token_current, phone_change, phone_change_token, reauthentication_token
  ) values (
    v_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    v_email, extensions.crypt(v_pw, extensions.gen_salt('bf')), now(),
    now(), now(), '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', p_full_name), false, false,
    NULL, '', '', '', '', '', '', '', ''
  );

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_uid, v_uid::text,
    jsonb_build_object('sub', v_uid::text, 'email', v_email, 'email_verified', true),
    'email', now(), now(), now());

  insert into public.profiles (id, center_id, full_name, phone, role, teacher_id, active)
  values (v_uid, v_center, coalesce(p_full_name,''), v_phone, p_role, v_teacher, true);

  insert into public.audit_log(center_id, actor_id, actor_name, action, table_name, record_id, summary)
  values (v_center, auth.uid(), public.my_name(), 'create_staff', 'profiles', v_uid,
          'إضافة حساب ' || coalesce(p_full_name,'') || ' (' || p_role || ')');

  return jsonb_build_object('ok', true, 'user_id', v_uid, 'password', v_pw, 'teacher_id', v_teacher);
end $$;

create or replace function public.admin_set_password(p_user_id uuid, p_password text default null)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_pw text;
begin
  if not public.is_owner() then
    raise exception 'غير مصرح';
  end if;
  if not exists (select 1 from public.profiles where id = p_user_id and center_id = public.my_center_id()) then
    raise exception 'المستخدم غير موجود';
  end if;
  if p_password is null or length(p_password) < 6 then
    v_pw := public.gen_password(10);
  else
    v_pw := p_password;
  end if;
  update auth.users
     set encrypted_password = extensions.crypt(v_pw, extensions.gen_salt('bf')), updated_at = now()
   where id = p_user_id;
  insert into public.audit_log(center_id, actor_id, actor_name, action, table_name, record_id, summary)
  values (public.my_center_id(), auth.uid(), public.my_name(), 'reset_password', 'profiles', p_user_id, 'تغيير كلمة مرور حساب');
  return jsonb_build_object('ok', true, 'password', v_pw);
end $$;

create or replace function public.admin_delete_staff(p_user_id uuid)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_center uuid := public.my_center_id();
  v_name text;
begin
  if not public.is_owner() then
    raise exception 'حذف الحسابات للمالك بس';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'مش ممكن تحذف حسابك أنت';
  end if;
  select full_name into v_name from public.profiles where id = p_user_id and center_id = v_center;
  if v_name is null then
    raise exception 'الحساب غير موجود';
  end if;
  if exists (select 1 from public.payments where received_by = p_user_id)
     or exists (select 1 from public.expenses where paid_by = p_user_id)
     or exists (select 1 from public.cash_sessions where staff_id = p_user_id) then
    raise exception 'الحساب ده عليه سجلات مالية — أوقفه بدل ما تحذفه';
  end if;
  insert into public.audit_log(center_id, actor_id, actor_name, action, table_name, record_id, summary)
  values (v_center, auth.uid(), public.my_name(), 'delete_staff', 'profiles', p_user_id, 'حذف حساب ' || coalesce(v_name,''));
  delete from auth.users where id = p_user_id;
  return jsonb_build_object('ok', true);
end $$;

grant execute on function public.gen_password(int) to authenticated;
grant execute on function public.admin_create_staff(text,text,text,text,uuid) to authenticated;
grant execute on function public.admin_set_password(uuid,text) to authenticated;
grant execute on function public.admin_delete_staff(uuid) to authenticated;

-- ---------- بيانات المستخدم الحالي ----------

create or replace function public.whoami() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'profile', to_jsonb(p),
    'center', (select to_jsonb(c) from public.centers c where c.id = p.center_id),
    'teacher', (select to_jsonb(t) from public.teachers t where t.id = p.teacher_id),
    'settings', (select to_jsonb(s) from public.settings s where s.center_id = p.center_id)
  )
  from public.profiles p
  where p.id = auth.uid() and p.active
$$;

-- ---------- تسجيل الدفعات بإيصال مرقّم ----------

create or replace function public.record_payment(
  p_student uuid,
  p_month text,
  p_gross numeric,
  p_discount numeric default 0,
  p_method text default 'cash',
  p_note text default null
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_center uuid := public.my_center_id();
  v_student public.students;
  v_group public.groups;
  v_receipt bigint;
  v_paid numeric;
  v_id uuid;
  v_name text := public.my_name();
begin
  if not public.is_admin() then
    raise exception 'غير مصرح';
  end if;
  select * into v_student from public.students where id = p_student and center_id = v_center;
  if not found then
    raise exception 'الطالب غير موجود';
  end if;
  if p_month is null or p_month !~ '^[0-9]{4}-[0-9]{2}$' then
    raise exception 'الشهر غير صحيح';
  end if;
  if p_gross is null or p_gross < 0 or coalesce(p_discount,0) < 0 then
    raise exception 'المبلغ غير صحيح';
  end if;
  if coalesce(p_discount,0) > p_gross then
    raise exception 'الخصم أكبر من المبلغ';
  end if;
  if exists (select 1 from public.payments where student_id = p_student and month = p_month and voided = false) then
    raise exception 'فيه دفعة مسجلة للطالب ده في الشهر ده بالفعل';
  end if;

  if v_student.group_id is not null then
    select * into v_group from public.groups where id = v_student.group_id;
  end if;

  update public.settings set receipt_seq = receipt_seq + 1, updated_at = now()
   where center_id = v_center
  returning receipt_seq into v_receipt;

  if v_receipt is null then
    insert into public.settings(center_id, receipt_seq) values (v_center, 1001)
    on conflict (center_id) do update set receipt_seq = public.settings.receipt_seq + 1
    returning receipt_seq into v_receipt;
  end if;

  v_paid := p_gross - coalesce(p_discount, 0);

  insert into public.payments(center_id, receipt_no, student_id, group_id, month, gross, discount, paid,
                              method, note, received_by, received_by_name)
  values (v_center, v_receipt, p_student, v_student.group_id, p_month, p_gross, coalesce(p_discount,0), v_paid,
          coalesce(p_method,'cash'), p_note, auth.uid(), v_name)
  returning id into v_id;

  if coalesce(p_discount, 0) > 0 then
    perform public.raise_alert('discount', 'خصم على دفعة',
      v_name || ' سجّل خصم ' || p_discount || ' جنيه للطالب ' || v_student.name || ' (إيصال ' || v_receipt || ')',
      'payments', v_id, jsonb_build_object('receipt_no', v_receipt, 'discount', p_discount, 'paid', v_paid));
  end if;

  return jsonb_build_object('ok', true, 'id', v_id, 'receipt_no', v_receipt, 'paid', v_paid);
end $$;

create or replace function public.void_payment(p_payment uuid, p_reason text)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_center uuid := public.my_center_id();
  v_pay public.payments;
  v_name text := public.my_name();
begin
  if not public.is_owner() then
    raise exception 'إلغاء الدفعات للمالك بس';
  end if;
  select * into v_pay from public.payments where id = p_payment and center_id = v_center;
  if not found then
    raise exception 'الدفعة غير موجودة';
  end if;
  if v_pay.voided then
    raise exception 'الدفعة ملغية بالفعل';
  end if;
  update public.payments
     set voided = true, voided_at = now(), voided_by = auth.uid(), voided_by_name = v_name,
         void_reason = coalesce(p_reason, 'بدون سبب مسجل')
   where id = p_payment;

  perform public.raise_alert('payment_void', 'إلغاء دفعة',
    v_name || ' ألغى الإيصال رقم ' || v_pay.receipt_no || ' بمبلغ ' || v_pay.paid || ' جنيه — السبب: ' || coalesce(p_reason,'-'),
    'payments', p_payment, jsonb_build_object('receipt_no', v_pay.receipt_no, 'paid', v_pay.paid));

  return jsonb_build_object('ok', true);
end $$;

create or replace function public.update_payment(
  p_payment uuid,
  p_gross numeric,
  p_discount numeric,
  p_reason text
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_center uuid := public.my_center_id();
  v_pay public.payments;
  v_name text := public.my_name();
begin
  if not public.is_owner() then
    raise exception 'تعديل الدفعات للمالك بس';
  end if;
  select * into v_pay from public.payments where id = p_payment and center_id = v_center;
  if not found then
    raise exception 'الدفعة غير موجودة';
  end if;
  if v_pay.voided then
    raise exception 'الدفعة ملغية';
  end if;
  update public.payments
     set gross = p_gross, discount = coalesce(p_discount,0), paid = p_gross - coalesce(p_discount,0),
         note = coalesce(note,'') || ' | تعديل: ' || coalesce(p_reason,'-')
   where id = p_payment;

  perform public.raise_alert('payment_edit', 'تعديل مبلغ دفعة',
    v_name || ' عدّل الإيصال رقم ' || v_pay.receipt_no || ' من ' || v_pay.paid || ' إلى ' || (p_gross - coalesce(p_discount,0)) || ' جنيه — السبب: ' || coalesce(p_reason,'-'),
    'payments', p_payment, jsonb_build_object('receipt_no', v_pay.receipt_no, 'before', v_pay.paid, 'after', p_gross - coalesce(p_discount,0)));

  return jsonb_build_object('ok', true);
end $$;

-- ---------- المصروفات ----------

create or replace function public.record_expense(
  p_title text,
  p_amount numeric,
  p_category text default 'عام',
  p_spent_on date default current_date,
  p_note text default null
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_center uuid := public.my_center_id();
  v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'غير مصرح';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'المبلغ غير صحيح';
  end if;
  insert into public.expenses(center_id, title, amount, category, spent_on, paid_by, paid_by_name, note)
  values (v_center, p_title, p_amount, coalesce(p_category,'عام'), coalesce(p_spent_on, current_date), auth.uid(), public.my_name(), p_note)
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

-- ---------- تقفيل الخزنة ----------

create or replace function public.cash_expected(p_staff uuid, p_date date)
returns numeric
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((
    select sum(p.paid) from public.payments p
    where p.center_id = public.my_center_id()
      and p.received_by = p_staff and p.voided = false
      and (p.paid_at at time zone 'Africa/Cairo')::date = p_date
  ), 0)
  - coalesce((
    select sum(e.amount) from public.expenses e
    where e.center_id = public.my_center_id()
      and e.paid_by = p_staff and e.voided = false
      and e.spent_on = p_date
  ), 0)
$$;

create or replace function public.close_cash(
  p_date date,
  p_counted numeric,
  p_handed numeric,
  p_note text default null
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_center uuid := public.my_center_id();
  v_expected numeric;
  v_diff numeric;
  v_id uuid;
  v_name text := public.my_name();
begin
  if v_center is null then
    raise exception 'غير مصرح';
  end if;
  v_expected := public.cash_expected(auth.uid(), p_date);
  v_diff := coalesce(p_counted,0) - v_expected;

  insert into public.cash_sessions(center_id, staff_id, staff_name, session_date, expected, counted, handed, difference, note)
  values (v_center, auth.uid(), v_name, p_date, v_expected, coalesce(p_counted,0), coalesce(p_handed,0), v_diff, p_note)
  on conflict (center_id, staff_id, session_date) do update
    set expected = excluded.expected,
        counted = excluded.counted,
        handed = excluded.handed,
        difference = excluded.difference,
        note = excluded.note,
        created_at = now()
  returning id into v_id;

  if v_diff <> 0 then
    perform public.raise_alert('cash_diff', 'فرق في الخزنة',
      v_name || ' قفل الخزنة يوم ' || p_date || ': المتوقع ' || v_expected || ' والمعدود ' || coalesce(p_counted,0) || ' (فرق ' || v_diff || ')',
      'cash_sessions', v_id, jsonb_build_object('expected', v_expected, 'counted', p_counted, 'difference', v_diff));
  end if;

  return jsonb_build_object('ok', true, 'expected', v_expected, 'difference', v_diff, 'id', v_id);
end $$;

-- ---------- لوحة المالك ----------

create or replace function public.owner_dashboard(p_date date default current_date)
returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_center uuid := public.my_center_id();
  v_month text := to_char(p_date, 'YYYY-MM');
  v_admin boolean := public.is_admin();
  v_tid uuid := public.my_teacher_id();
begin
  if v_center is null then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object(
    'students', (select count(*) from public.students s where s.center_id = v_center and s.active
                 and (v_admin or exists (select 1 from public.groups g where g.id = s.group_id and g.teacher_id = v_tid))),
    'groups', (select count(*) from public.groups g where g.center_id = v_center and g.active
               and (v_admin or g.teacher_id = v_tid)),
    'income_today', (select coalesce(sum(p.paid),0) from public.payments p
                     where p.center_id = v_center and p.voided = false and (p.paid_at at time zone 'Africa/Cairo')::date = p_date),
    'expenses_today', (select coalesce(sum(e.amount),0) from public.expenses e
                       where e.center_id = v_center and e.voided = false and e.spent_on = p_date),
    'receipts_today', (select count(*) from public.payments p
                       where p.center_id = v_center and p.voided = false and (p.paid_at at time zone 'Africa/Cairo')::date = p_date),
    'marked_today', (select count(*) from public.attendance a
                     where a.center_id = v_center and a.session_date = p_date),
    'present_today', (select count(*) from public.attendance a
                      where a.center_id = v_center and a.session_date = p_date and a.status in ('present','late')),
    'absent_today', (select count(*) from public.attendance a
                     where a.center_id = v_center and a.session_date = p_date and a.status = 'absent'),
    'overdue_count', (select count(*) from public.students s
                      where s.center_id = v_center and s.active
                        and not exists (select 1 from public.payments p where p.student_id = s.id and p.month = v_month and p.voided = false)),
    'overdue_amount', (select coalesce(sum(coalesce(g.monthly_fee,0)),0) from public.students s
                       left join public.groups g on g.id = s.group_id
                       where s.center_id = v_center and s.active
                         and not exists (select 1 from public.payments p where p.student_id = s.id and p.month = v_month and p.voided = false)),
    'collected_month', (select coalesce(sum(p.paid),0) from public.payments p
                        where p.center_id = v_center and p.month = v_month and p.voided = false),
    'cash_diff_today', (select coalesce(sum(c.difference),0) from public.cash_sessions c
                        where c.center_id = v_center and c.session_date = p_date),
    'cash_closed_today', (select count(*) from public.cash_sessions c
                          where c.center_id = v_center and c.session_date = p_date),
    'alerts_unread', (select count(*) from public.alerts a where a.center_id = v_center and a.read_at is null),
    'voids_today', (select count(*) from public.payments p
                    where p.center_id = v_center and p.voided and (p.voided_at at time zone 'Africa/Cairo')::date = p_date)
  );
end $$;

create or replace function public.mark_alerts_read()
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update public.alerts set read_at = now()
   where center_id = public.my_center_id() and read_at is null;
  return jsonb_build_object('ok', true);
end $$;

-- ---------- الصلاحيات ----------

grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
revoke all on all tables in schema public from anon;

-- ---------- RLS ----------

alter table public.centers       enable row level security;
alter table public.profiles      enable row level security;
alter table public.teachers      enable row level security;
alter table public.subjects      enable row level security;
alter table public.groups        enable row level security;
alter table public.students      enable row level security;
alter table public.attendance    enable row level security;
alter table public.payments      enable row level security;
alter table public.expenses      enable row level security;
alter table public.cash_sessions enable row level security;
alter table public.alerts        enable row level security;
alter table public.audit_log     enable row level security;
alter table public.settings      enable row level security;

-- centers
drop policy if exists centers_read on public.centers;
create policy centers_read on public.centers for select to authenticated
  using (id = public.my_center_id());
drop policy if exists centers_write on public.centers;
create policy centers_write on public.centers for all to authenticated
  using (id = public.my_center_id() and public.is_owner())
  with check (id = public.my_center_id() and public.is_owner());

-- profiles
drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated
  using (id = auth.uid() or (center_id = public.my_center_id() and public.is_owner()));
drop policy if exists profiles_self_update on public.profiles;
create policy profiles_self_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists profiles_owner_write on public.profiles;
create policy profiles_owner_write on public.profiles for update to authenticated
  using (center_id = public.my_center_id() and public.is_owner())
  with check (center_id = public.my_center_id());
drop policy if exists profiles_owner_delete on public.profiles;
create policy profiles_owner_delete on public.profiles for delete to authenticated
  using (center_id = public.my_center_id() and public.is_owner() and id <> auth.uid());

-- teachers
drop policy if exists teachers_read on public.teachers;
create policy teachers_read on public.teachers for select to authenticated
  using (center_id = public.my_center_id());
drop policy if exists teachers_write on public.teachers;
create policy teachers_write on public.teachers for all to authenticated
  using (center_id = public.my_center_id() and public.is_owner())
  with check (center_id = public.my_center_id() and public.is_owner());

-- subjects
drop policy if exists subjects_read on public.subjects;
create policy subjects_read on public.subjects for select to authenticated
  using (center_id = public.my_center_id());
drop policy if exists subjects_write on public.subjects;
create policy subjects_write on public.subjects for all to authenticated
  using (center_id = public.my_center_id() and public.is_owner())
  with check (center_id = public.my_center_id() and public.is_owner());

-- groups
drop policy if exists groups_read on public.groups;
create policy groups_read on public.groups for select to authenticated
  using (center_id = public.my_center_id() and (public.is_admin() or teacher_id = public.my_teacher_id()));
drop policy if exists groups_write on public.groups;
drop policy if exists groups_insert on public.groups;
create policy groups_insert on public.groups for insert to authenticated
  with check (center_id = public.my_center_id() and public.is_admin());
drop policy if exists groups_update on public.groups;
create policy groups_update on public.groups for update to authenticated
  using (center_id = public.my_center_id() and public.is_admin())
  with check (center_id = public.my_center_id() and public.is_admin());
drop policy if exists groups_delete on public.groups;
create policy groups_delete on public.groups for delete to authenticated
  using (center_id = public.my_center_id() and public.is_owner());

-- students
drop policy if exists students_read on public.students;
create policy students_read on public.students for select to authenticated
  using (center_id = public.my_center_id()
         and (public.is_admin() or public.teacher_owns_group(group_id)));
drop policy if exists students_write on public.students;
drop policy if exists students_insert on public.students;
create policy students_insert on public.students for insert to authenticated
  with check (center_id = public.my_center_id() and public.is_admin());
drop policy if exists students_update on public.students;
create policy students_update on public.students for update to authenticated
  using (center_id = public.my_center_id() and public.is_admin())
  with check (center_id = public.my_center_id() and public.is_admin());
drop policy if exists students_delete on public.students;
create policy students_delete on public.students for delete to authenticated
  using (center_id = public.my_center_id() and public.is_owner());

-- attendance
drop policy if exists attendance_read on public.attendance;
create policy attendance_read on public.attendance for select to authenticated
  using (center_id = public.my_center_id()
         and (public.is_admin() or public.teacher_owns_student(student_id)));
drop policy if exists attendance_insert on public.attendance;
create policy attendance_insert on public.attendance for insert to authenticated
  with check (center_id = public.my_center_id()
         and (public.is_admin() or public.teacher_owns_student(student_id)));
drop policy if exists attendance_update on public.attendance;
create policy attendance_update on public.attendance for update to authenticated
  using (center_id = public.my_center_id()
         and (public.is_admin() or public.teacher_owns_student(student_id)))
  with check (center_id = public.my_center_id()
         and (public.is_admin() or public.teacher_owns_student(student_id)));

-- payments: القراءة للإدارة بس، والكتابة كلها عبر دوال
drop policy if exists payments_read on public.payments;
create policy payments_read on public.payments for select to authenticated
  using (center_id = public.my_center_id() and public.is_admin());

-- expenses
drop policy if exists expenses_read on public.expenses;
create policy expenses_read on public.expenses for select to authenticated
  using (center_id = public.my_center_id() and public.is_admin());

-- cash sessions: المالك يشوف الكل، والموظف يشوف بتاعه
drop policy if exists cash_read on public.cash_sessions;
create policy cash_read on public.cash_sessions for select to authenticated
  using (center_id = public.my_center_id() and (public.is_owner() or staff_id = auth.uid()));

-- alerts: المالك بس
drop policy if exists alerts_read on public.alerts;
create policy alerts_read on public.alerts for select to authenticated
  using (center_id = public.my_center_id() and public.is_owner());

-- audit log: المالك بس، ومفيش تعديل ولا حذف خالص
drop policy if exists audit_read on public.audit_log;
create policy audit_read on public.audit_log for select to authenticated
  using (center_id = public.my_center_id() and public.is_owner());

-- settings
drop policy if exists settings_read on public.settings;
create policy settings_read on public.settings for select to authenticated
  using (center_id = public.my_center_id());
drop policy if exists settings_write on public.settings;
create policy settings_write on public.settings for all to authenticated
  using (center_id = public.my_center_id() and public.is_owner())
  with check (center_id = public.my_center_id() and public.is_owner());


-- ===== المرحلة التانية: اشتراكات + كشف حساب + تقارير =====
-- ===== المرحلة التانية: اشتراكات + كشف حساب + تقارير =====
alter table public.payments add column if not exists months_count int not null default 1;
alter table public.payments add column if not exists covers_until date;
alter table public.settings add column if not exists expiry_warning_days int not null default 7;

update public.payments
   set covers_until = (date_trunc('month', (month || '-01')::date) + interval '1 month' - interval '1 day')::date
 where covers_until is null;

create or replace function public.student_coverage(p_student uuid) returns date
language sql stable security definer set search_path = public, pg_temp as $$
  select max(p.covers_until) from public.payments p
  where p.student_id = p_student and p.voided = false
$$;

create or replace function public.record_payment(
  p_student uuid,
  p_month text,
  p_gross numeric,
  p_discount numeric default 0,
  p_method text default 'cash',
  p_note text default null,
  p_months int default 1
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_center uuid := public.my_center_id();
  v_student public.students;
  v_receipt bigint;
  v_paid numeric;
  v_id uuid;
  v_name text := public.my_name();
  v_start date;
  v_until date;
  v_months int := greatest(coalesce(p_months, 1), 1);
  v_covered date;
begin
  if not public.is_admin() then
    raise exception 'غير مصرح';
  end if;
  select * into v_student from public.students where id = p_student and center_id = v_center;
  if not found then raise exception 'الطالب غير موجود'; end if;
  if p_month is null or p_month !~ '^[0-9]{4}-[0-9]{2}$' then raise exception 'الشهر غير صحيح'; end if;
  if p_gross is null or p_gross < 0 or coalesce(p_discount,0) < 0 then raise exception 'المبلغ غير صحيح'; end if;
  if coalesce(p_discount,0) > p_gross then raise exception 'الخصم أكبر من المبلغ'; end if;

  v_start := (p_month || '-01')::date;
  v_until := (v_start + make_interval(months => v_months) - interval '1 day')::date;
  v_covered := public.student_coverage(p_student);
  if v_covered is not null and v_covered >= v_until then
    raise exception 'الطالب متغطي بالفعل لحد %', to_char(v_covered, 'YYYY-MM-DD');
  end if;
  if exists (select 1 from public.payments where student_id = p_student and month = p_month and voided = false) then
    raise exception 'فيه دفعة مسجلة للطالب ده في الشهر ده بالفعل';
  end if;

  update public.settings set receipt_seq = receipt_seq + 1, updated_at = now()
   where center_id = v_center returning receipt_seq into v_receipt;
  if v_receipt is null then
    insert into public.settings(center_id, receipt_seq) values (v_center, 1001)
    on conflict (center_id) do update set receipt_seq = public.settings.receipt_seq + 1
    returning receipt_seq into v_receipt;
  end if;

  v_paid := p_gross - coalesce(p_discount, 0);

  insert into public.payments(center_id, receipt_no, student_id, group_id, month, gross, discount, paid,
                              method, note, received_by, received_by_name, months_count, covers_until)
  values (v_center, v_receipt, p_student, v_student.group_id, p_month, p_gross, coalesce(p_discount,0), v_paid,
          coalesce(p_method,'cash'), p_note, auth.uid(), v_name, v_months, v_until)
  returning id into v_id;

  if coalesce(p_discount, 0) > 0 then
    perform public.raise_alert('discount', 'خصم على دفعة',
      v_name || ' سجّل خصم ' || p_discount || ' جنيه للطالب ' || v_student.name || ' (إيصال ' || v_receipt || ')',
      'payments', v_id, jsonb_build_object('receipt_no', v_receipt, 'discount', p_discount, 'paid', v_paid));
  end if;

  return jsonb_build_object('ok', true, 'id', v_id, 'receipt_no', v_receipt, 'paid', v_paid,
                            'months', v_months, 'covers_until', v_until);
end $$;

create or replace function public.owner_dashboard(p_date date default current_date)
returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_center uuid := public.my_center_id();
  v_month text := to_char(p_date, 'YYYY-MM');
  v_admin boolean := public.is_admin();
  v_tid uuid := public.my_teacher_id();
  v_warn int := coalesce((select expiry_warning_days from public.settings where center_id = public.my_center_id()), 7);
begin
  if v_center is null then return '{}'::jsonb; end if;
  return jsonb_build_object(
    'students', (select count(*) from public.students s where s.center_id = v_center and s.active
                 and (v_admin or exists (select 1 from public.groups g where g.id = s.group_id and g.teacher_id = v_tid))),
    'groups', (select count(*) from public.groups g where g.center_id = v_center and g.active
               and (v_admin or g.teacher_id = v_tid)),
    'income_today', (select coalesce(sum(p.paid),0) from public.payments p
                     where p.center_id = v_center and p.voided = false and (p.paid_at at time zone 'Africa/Cairo')::date = p_date),
    'expenses_today', (select coalesce(sum(e.amount),0) from public.expenses e
                       where e.center_id = v_center and e.voided = false and e.spent_on = p_date),
    'receipts_today', (select count(*) from public.payments p
                       where p.center_id = v_center and p.voided = false and (p.paid_at at time zone 'Africa/Cairo')::date = p_date),
    'marked_today', (select count(*) from public.attendance a where a.center_id = v_center and a.session_date = p_date),
    'present_today', (select count(*) from public.attendance a where a.center_id = v_center and a.session_date = p_date and a.status in ('present','late')),
    'absent_today', (select count(*) from public.attendance a where a.center_id = v_center and a.session_date = p_date and a.status = 'absent'),
    'expired_count', (
      select count(*) from public.students s
      where s.center_id = v_center and s.active
        and (v_admin or exists (select 1 from public.groups g where g.id = s.group_id and g.teacher_id = v_tid))
        and coalesce(public.student_coverage(s.id), '1900-01-01'::date) < p_date
    ),
    'expiring_count', (
      select count(*) from public.students s
      where s.center_id = v_center and s.active
        and (v_admin or exists (select 1 from public.groups g where g.id = s.group_id and g.teacher_id = v_tid))
        and public.student_coverage(s.id) between p_date and p_date + v_warn
    ),
    'overdue_count', (
      select count(*) from public.students s
      where s.center_id = v_center and s.active
        and (v_admin or exists (select 1 from public.groups g where g.id = s.group_id and g.teacher_id = v_tid))
        and coalesce(public.student_coverage(s.id), '1900-01-01'::date) < p_date
    ),
    'overdue_amount', (
      select coalesce(sum(coalesce(g.monthly_fee,0)),0) from public.students s
      left join public.groups g on g.id = s.group_id
      where s.center_id = v_center and s.active
        and (v_admin or exists (select 1 from public.groups g2 where g2.id = s.group_id and g2.teacher_id = v_tid))
        and coalesce(public.student_coverage(s.id), '1900-01-01'::date) < p_date
    ),
    'collected_month', (select coalesce(sum(p.paid),0) from public.payments p
                        where p.center_id = v_center and p.month = v_month and p.voided = false),
    'cash_diff_today', (select coalesce(sum(c.difference),0) from public.cash_sessions c
                        where c.center_id = v_center and c.session_date = p_date),
    'cash_closed_today', (select count(*) from public.cash_sessions c where c.center_id = v_center and c.session_date = p_date),
    'alerts_unread', (select count(*) from public.alerts a where a.center_id = v_center and a.read_at is null),
    'voids_today', (select count(*) from public.payments p
                    where p.center_id = v_center and p.voided and (p.voided_at at time zone 'Africa/Cairo')::date = p_date),
    'warning_days', v_warn
  );
end $$;

create or replace function public.student_statement(p_student uuid)
returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_center uuid := public.my_center_id();
  v_s public.students;
  v_g public.groups;
  v_payments jsonb;
  v_paid numeric := 0;
  v_discount numeric := 0;
  v_voided numeric := 0;
  v_covered date;
  v_expected numeric := 0;
  v_months int := 0;
  v_warn int := 7;
begin
  select * into v_s from public.students where id = p_student and center_id = v_center;
  if not found then raise exception 'الطالب غير موجود'; end if;
  if not (public.is_admin() or public.teacher_owns_student(p_student)) then raise exception 'غير مصرح'; end if;
  if v_s.group_id is not null then select * into v_g from public.groups where id = v_s.group_id; end if;
  select coalesce(expiry_warning_days, 7) into v_warn from public.settings where center_id = v_center;

  select coalesce(jsonb_agg(jsonb_build_object(
            'id', p.id, 'receipt_no', p.receipt_no, 'month', p.month, 'months_count', p.months_count,
            'covers_until', p.covers_until, 'gross', p.gross, 'discount', p.discount, 'paid', p.paid,
            'method', p.method, 'note', p.note, 'paid_at', p.paid_at, 'received_by_name', p.received_by_name,
            'voided', p.voided, 'void_reason', p.void_reason, 'voided_at', p.voided_at
          ) order by p.receipt_no desc), '[]'::jsonb)
    into v_payments
    from public.payments p where p.student_id = p_student;

  select coalesce(sum(paid),0), coalesce(sum(discount),0), coalesce(sum(paid) filter (where voided),0)
    into v_paid, v_discount, v_voided
    from public.payments where student_id = p_student and voided = false;

  v_covered := public.student_coverage(p_student);
  v_months := greatest(1, (extract(year from age(date_trunc('month', current_date), date_trunc('month', v_s.joined_at))) * 12
                     + extract(month from age(date_trunc('month', current_date), date_trunc('month', v_s.joined_at))))::int + 1);
  v_expected := coalesce(v_g.monthly_fee, 0) * v_months;

  return jsonb_build_object(
    'student', to_jsonb(v_s),
    'group', (select to_jsonb(g) from public.groups g where g.id = v_s.group_id),
    'payments', v_payments,
    'paid', v_paid,
    'discounts', v_discount,
    'voided_total', v_voided,
    'coverage_until', v_covered,
    'expected', v_expected,
    'remaining', greatest(v_expected - v_paid, 0),
    'months_expected', v_months,
    'warning_days', v_warn,
    'today', current_date
  );
end $$;

create or replace function public.monthly_report(p_month text)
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
    'income', (select coalesce(sum(p.paid),0) from public.payments p
               where p.center_id = v_center and p.voided = false
                 and (p.paid_at at time zone 'Africa/Cairo')::date >= v_start
                 and (p.paid_at at time zone 'Africa/Cairo')::date < v_end),
    'expenses', (select coalesce(sum(e.amount),0) from public.expenses e
                 where e.center_id = v_center and e.voided = false and e.spent_on >= v_start and e.spent_on < v_end),
    'receipts', (select count(*) from public.payments p
                 where p.center_id = v_center and p.voided = false
                   and (p.paid_at at time zone 'Africa/Cairo')::date >= v_start
                   and (p.paid_at at time zone 'Africa/Cairo')::date < v_end),
    'discounts', (select coalesce(sum(p.discount),0) from public.payments p
                  where p.center_id = v_center and p.voided = false
                    and (p.paid_at at time zone 'Africa/Cairo')::date >= v_start
                    and (p.paid_at at time zone 'Africa/Cairo')::date < v_end),
    'voids', (select count(*) from public.payments p
              where p.center_id = v_center and p.voided
                and (p.voided_at at time zone 'Africa/Cairo')::date >= v_start
                and (p.voided_at at time zone 'Africa/Cairo')::date < v_end),
    'attendance', (select count(*) from public.attendance a where a.center_id = v_center and a.session_date >= v_start and a.session_date < v_end),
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
      ) t
    ), '[]'::jsonb)
  );
end $$;

grant execute on function public.student_coverage(uuid) to authenticated;
grant execute on function public.record_payment(uuid,text,numeric,numeric,text,text,int) to authenticated;
grant execute on function public.student_statement(uuid) to authenticated;
grant execute on function public.monthly_report(text) to authenticated;


-- ===== كروت QR + مسح الحضور =====
-- ===== كروت QR + مسح الحضور =====
create table if not exists public.scan_log (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id) on delete cascade,
  student_id uuid references public.students(id) on delete set null,
  code text,
  status text not null,
  group_id uuid,
  scanned_by uuid references auth.users(id) on delete set null,
  scanned_by_name text,
  device text,
  created_at timestamptz not null default now()
);
create index if not exists scan_log_center_idx on public.scan_log(center_id, created_at desc);

alter table public.scan_log enable row level security;
drop policy if exists scan_log_read on public.scan_log;
create policy scan_log_read on public.scan_log for select to authenticated
  using (center_id = public.my_center_id() and public.is_admin());
grant select on public.scan_log to authenticated;

create or replace function public.scan_attendance(
  p_code text,
  p_device text default null,
  p_group uuid default null
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_center uuid := public.my_center_id();
  v_s public.students;
  v_status text;
  v_today date := (now() at time zone 'Africa/Cairo')::date;
  v_existing public.attendance;
  v_name text := public.my_name();
begin
  if v_center is null then raise exception 'غير مصرح'; end if;
  if p_code is null or length(trim(p_code)) = 0 then
    raise exception 'كود فاضي';
  end if;

  select * into v_s from public.students
   where center_id = v_center and code = trim(p_code) limit 1;

  if not found then
    insert into public.scan_log(center_id, code, status, scanned_by, scanned_by_name, device)
    values (v_center, trim(p_code), 'not_found', auth.uid(), v_name, p_device);
    return jsonb_build_object('status', 'not_found', 'code', trim(p_code));
  end if;

  if not v_s.active then
    insert into public.scan_log(center_id, student_id, code, status, scanned_by, scanned_by_name, device)
    values (v_center, v_s.id, v_s.code, 'inactive', auth.uid(), v_name, p_device);
    return jsonb_build_object('status', 'inactive', 'student', jsonb_build_object('name', v_s.name, 'code', v_s.code));
  end if;

  if p_group is not null and v_s.group_id is distinct from p_group then
    insert into public.scan_log(center_id, student_id, code, status, group_id, scanned_by, scanned_by_name, device)
    values (v_center, v_s.id, v_s.code, 'wrong_group', v_s.group_id, auth.uid(), v_name, p_device);
    return jsonb_build_object('status', 'wrong_group',
      'student', jsonb_build_object('name', v_s.name, 'code', v_s.code, 'group_id', v_s.group_id));
  end if;

  if not public.is_admin() and not public.teacher_owns_group(v_s.group_id) then
    raise exception 'الطالب مش في مجموعتك';
  end if;

  select * into v_existing from public.attendance
   where student_id = v_s.id and session_date = v_today limit 1;

  if found then
    v_status := 'duplicate';
  else
    insert into public.attendance(center_id, student_id, group_id, session_date, status, recorded_by)
    values (v_center, v_s.id, v_s.group_id, v_today, 'present', auth.uid())
    on conflict (student_id, session_date) do nothing;
    v_status := 'ok';
  end if;

  insert into public.scan_log(center_id, student_id, code, status, group_id, scanned_by, scanned_by_name, device)
  values (v_center, v_s.id, v_s.code, v_status, v_s.group_id, auth.uid(), v_name, p_device);

  return jsonb_build_object(
    'status', v_status,
    'time', to_char(now() at time zone 'Africa/Cairo', 'HH24:MI'),
    'student', jsonb_build_object('id', v_s.id, 'name', v_s.name, 'code', v_s.code, 'group_id', v_s.group_id),
    'existing_status', v_existing.status
  );
end $$;

create or replace function public.admin_regenerate_code(p_student uuid)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_center uuid := public.my_center_id();
  v_s public.students;
  v_new text;
  v_n int;
begin
  if not public.is_owner() then raise exception 'تغيير الكود للمالك بس'; end if;
  select * into v_s from public.students where id = p_student and center_id = v_center;
  if not found then raise exception 'الطالب غير موجود'; end if;
  select coalesce(max(code::int), 1000) + 1 into v_n from public.students
   where center_id = v_center and code ~ '^[0-9]+$';
  v_new := v_n::text;
  update public.students set code = v_new where id = p_student;
  perform public.raise_alert('code_change', 'تغيير كود طالب',
    public.my_name() || ' غيّر كود الطالب ' || v_s.name || ' من ' || v_s.code || ' إلى ' || v_new,
    'students', p_student, jsonb_build_object('from', v_s.code, 'to', v_new));
  return jsonb_build_object('ok', true, 'code', v_new);
end $$;

grant execute on function public.scan_attendance(text,text,uuid) to authenticated;
grant execute on function public.admin_regenerate_code(uuid) to authenticated;
