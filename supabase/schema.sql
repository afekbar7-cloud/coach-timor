-- Coach Timor: database schema for Supabase.
-- Run once in: Supabase dashboard -> SQL Editor -> New query -> paste -> Run.
-- Safe to read: no secrets here. Every table is locked by Row Level Security (RLS):
-- a signed-in user sees and changes only rows whose owner_id is their own user id.
-- Safety: a user who still owns data CANNOT be deleted (no "on delete cascade" on owner_id),
-- so one wrong click in Authentication -> Users can't wipe Timor's data.

create extension if not exists pgcrypto;

-- One row per user: partnership percent, default private lesson price, last backup time.
create table public.settings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id),
  share_percent numeric(5,2) not null default 40 check (share_percent between 0 and 100),
  default_private_price numeric(10,2) not null default 170 check (default_private_price >= 0),
  last_backup_at timestamptz,
  created_at timestamptz not null default now(),
  unique (owner_id)
);

-- Monthly plans of the branch (twice a week, once a week, partial).
create table public.plans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id),
  name text not null,
  monthly_price numeric(10,2) not null check (monthly_price >= 0),
  sessions_per_week numeric(3,1),
  created_at timestamptz not null default now()
);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id),
  name text not null,
  schedule_text text,
  capacity int check (capacity is null or capacity > 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Trainees are never deleted, only archived (status = 'archived'), to keep history.
-- Health declaration: only whether it was received and when. Never its content.
create table public.trainees (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id),
  full_name text not null,
  phone text,
  birth_year int check (birth_year is null or birth_year between 1920 and 2030),
  parent_name text,
  parent_phone text,
  level smallint check (level is null or level between 1 and 5),
  in_branch boolean not null default false,
  private_client boolean not null default false,
  group_id uuid references public.groups(id) on delete set null,
  plan_id uuid references public.plans(id) on delete set null,
  health_decl_received boolean not null default false,
  health_decl_date date,
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now()
);

-- One meeting of a group on a date. Attendance is recorded against it.
create table public.group_sessions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id),
  group_id uuid not null references public.groups(id) on delete cascade,
  date date not null,
  created_at timestamptz not null default now(),
  unique (group_id, date)
);

create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id),
  session_id uuid not null references public.group_sessions(id) on delete cascade,
  trainee_id uuid not null references public.trainees(id) on delete cascade,
  present boolean not null default true,
  unique (session_id, trainee_id)
);

-- One row per active branch trainee per month. month is always the 1st of the month.
create table public.branch_payments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id),
  trainee_id uuid not null references public.trainees(id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  amount_due numeric(10,2) not null default 0 check (amount_due >= 0),
  paid boolean not null default false,
  paid_date date,
  note text,
  created_at timestamptz not null default now(),
  unique (trainee_id, month)
);

-- Private lessons. A pair lesson is one row per trainee with their share of the price.
create table public.private_lessons (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id),
  date date not null,
  trainee_id uuid not null references public.trainees(id) on delete cascade,
  price numeric(10,2) not null default 170 check (price >= 0),
  paid boolean not null default false,
  method text check (method is null or method in ('bit', 'transfer', 'card', 'cash', 'standing_order')),
  note text,
  created_at timestamptz not null default now()
);

create table public.progress_notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id),
  trainee_id uuid not null references public.trainees(id) on delete cascade,
  date date not null default current_date,
  text text not null,
  created_at timestamptz not null default now()
);

-- Row Level Security: each user only sees and changes their own rows.
do $$
declare t text;
begin
  foreach t in array array['settings','plans','groups','trainees','group_sessions',
                           'attendance','branch_payments','private_lessons','progress_notes']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "own rows" on public.%I for all to authenticated
                    using (owner_id = (select auth.uid()))
                    with check (owner_id = (select auth.uid()))', t);
    -- Signed-out visitors (the anon key) get no access at all, not even an empty read.
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
