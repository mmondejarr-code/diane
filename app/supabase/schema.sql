-- Diane: run this once in the Supabase SQL editor.
-- Row level security: each person can read and write only their own rows.

create table if not exists profiles (
  user_id uuid primary key references auth.users on delete cascade,
  name text not null,
  birth_date date not null,
  birth_time text,              -- null when unknown
  birth_place jsonb not null,   -- {name, lat, lon, tz}
  chart jsonb not null,
  updated_at timestamptz default now()
);

create table if not exists entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('day', 'dream')),
  text text not null,
  sky jsonb not null,
  place jsonb,
  weather jsonb,
  reply text,
  thread jsonb not null default '[]',  -- Diane's replies and questions, and the answers
  asking boolean not null default false,
  signals jsonb                 -- mood, energy, themes, people, places, body, symbols, language
);
create index if not exists entries_user_time on entries (user_id, created_at desc);

alter table profiles enable row level security;
alter table entries enable row level security;

create policy "own profile" on profiles for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own entries" on entries for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- If you ran an earlier version of this file, this adds what's new:
alter table entries add column if not exists signals jsonb;
alter table entries add column if not exists thread jsonb not null default '[]';
alter table entries add column if not exists asking boolean not null default false;
