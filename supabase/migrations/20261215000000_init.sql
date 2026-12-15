-- =====================================================================
--  EngliVerse — Supabase schema
--  كل الجداول مقفولة بـ RLS: القراءة والكتابة تتم فقط عبر Edge Function "api"
--  (service role). المتصفح لا يلمس الجداول مباشرة.
-- =====================================================================

create table if not exists public.settings (
  key text primary key,
  value text not null default ''
);

create table if not exists public.secrets (
  key text primary key,
  value text not null
);

create table if not exists public.team (
  email text primary key,
  role text not null check (role in ('admin','staff')),
  granted_by text default '',
  created_at bigint not null default (extract(epoch from now())*1000)::bigint
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  email text not null unique,
  role text not null default 'student' check (role in ('student','staff','admin')),
  status text not null default 'active' check (status in ('active','blocked')),
  created_at bigint not null default (extract(epoch from now())*1000)::bigint,
  last_login bigint default 0,
  xp integer not null default 0,
  level integer not null default 0,
  streak integer not null default 0,
  last_active_day integer default 0,
  device text default '',
  placement_level integer
);

create table if not exists public.visits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text default '', email text default '',
  login_at bigint not null, last_seen bigint not null, logout_at bigint default 0,
  duration_sec integer default 0, device text default '',
  status text not null default 'active'
);
create index if not exists visits_user_idx on public.visits(user_id);
create index if not exists visits_login_idx on public.visits(login_at);
create index if not exists visits_status_seen_idx on public.visits(status, last_seen);

create table if not exists public.activity (
  id bigserial primary key,
  ts bigint not null, user_id uuid, name text default '',
  type text not null, detail text default '', value text default ''
);
create index if not exists activity_ts_idx on public.activity(ts);
create index if not exists activity_user_idx on public.activity(user_id, type, ts);

create table if not exists public.progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id text not null,
  level integer,
  score integer not null default 0,
  passed boolean not null default false,
  attempts integer not null default 0,
  updated_at bigint not null,
  primary key (user_id, item_id)
);

create table if not exists public.quiz (
  id bigserial primary key,
  ts bigint not null, user_id uuid references public.profiles(id) on delete cascade, name text default '',
  kind text not null, ref_id text default '', level integer,
  score integer default 0, total integer default 0, percent integer default 0
);
create index if not exists quiz_ts_idx on public.quiz(ts);
create index if not exists quiz_user_idx on public.quiz(user_id);

create table if not exists public.ielts (
  id bigserial primary key,
  ts bigint not null, user_id uuid references public.profiles(id) on delete cascade, name text default '',
  skill text not null, task_id text not null, band numeric, words integer default 0,
  text text default '', review_band numeric, feedback text default '', ai_feedback text default ''
);
create index if not exists ielts_user_idx on public.ielts(user_id);

create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  level integer, lesson_id text default '', skill text not null default 'listening',
  title text not null, url text default '', content text default '', instructions text default '',
  questions text default '', active boolean not null default true,
  created_at bigint not null default (extract(epoch from now())*1000)::bigint
);

-- قفل كل الجداول (لا سياسات = لا وصول إلا بمفتاح الخدمة)
alter table public.settings enable row level security;
alter table public.secrets enable row level security;
alter table public.team enable row level security;
alter table public.profiles enable row level security;
alter table public.visits enable row level security;
alter table public.activity enable row level security;
alter table public.progress enable row level security;
alter table public.quiz enable row level security;
alter table public.ielts enable row level security;
alter table public.activities enable row level security;

-- إنشاء ملف المستخدم تلقائياً عند التسجيل + تحديد دوره من جدول الفريق أو بريد المالك
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare r text; owner text;
begin
  select value into owner from public.settings where key = 'ownerEmail';
  select role into r from public.team where email = lower(new.email);
  if r is null and owner is not null and lower(owner) = lower(new.email) then r := 'admin'; end if;
  insert into public.profiles (id, email, name, role)
  values (new.id, lower(new.email), coalesce(nullif(new.raw_user_meta_data->>'name',''), split_part(new.email,'@',1)), coalesce(r,'student'))
  on conflict (id) do nothing;
  return new;
end; $$;

revoke execute on function public.handle_new_user() from anon, authenticated, public;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- زيادة XP بشكل ذري
create or replace function public.add_xp(uid uuid, amt integer, new_level integer default null)
returns public.profiles language sql security definer set search_path = public as $$
  update public.profiles set xp = xp + amt, level = coalesce(greatest(level, new_level), level)
  where id = uid returning *;
$$;
revoke execute on function public.add_xp(uuid, integer, integer) from anon, authenticated, public;
grant execute on function public.add_xp(uuid, integer, integer) to service_role;

-- الإعدادات الافتراضية (غيّر ownerEmail لبريدك قبل التشغيل)
insert into public.settings(key, value) values
  ('ownerEmail', 'rafeekelmeanawy@gmail.com'),
  ('platformName', 'EngliVerse'), ('announcement', ''), ('lockLevels', 'true'), ('allowRegistration', 'true'),
  ('passMark', '70'), ('dailyGoal', '2'), ('aiEnabled', 'true'), ('aiProvider', 'gemini'),
  ('aiModel', 'gemini-2.5-flash'), ('aiDailyLimit', '40')
on conflict (key) do nothing;
