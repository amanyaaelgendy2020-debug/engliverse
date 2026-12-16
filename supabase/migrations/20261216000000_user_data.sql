-- Per-user key/value store (memorised words, preferences). Accessed only via the api edge function (service role).
create table if not exists public.user_data (
  user_id uuid not null references public.profiles(id) on delete cascade,
  k text not null,
  v jsonb not null default '{}'::jsonb,
  updated_at bigint not null default 0,
  primary key (user_id, k)
);
alter table public.user_data enable row level security;
