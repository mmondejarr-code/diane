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

drop policy if exists "own profile" on profiles;
create policy "own profile" on profiles for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "own entries" on entries;
create policy "own entries" on entries for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- If you ran an earlier version of this file, this adds what's new:
alter table entries add column if not exists signals jsonb;
alter table entries add column if not exists thread jsonb not null default '[]';
alter table entries add column if not exists asking boolean not null default false;

-- ---------- Diane's library (admin only) ----------
-- No row-level policies on purpose: the app's users can't read or write these tables at all.
-- Only the server reaches them, with the service_role key, after checking the caller is an admin.
create table if not exists library_sources (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  title text not null,
  author text,
  edition text,
  origin text,            -- where the copy came from
  license text not null check (license in ('public_domain', 'licensed', 'own_notes')),
  license_holder text,
  terms text,             -- the license terms, or where the signed agreement is kept
  passages int not null default 0
);

create table if not exists library_passages (
  id bigint generated always as identity primary key,
  source_id uuid not null references library_sources on delete cascade,
  idx int not null,
  page int,
  text text not null,
  tsv tsvector generated always as (to_tsvector('simple', text)) stored
);
create index if not exists library_passages_tsv on library_passages using gin (tsv);

alter table library_sources enable row level security;
alter table library_passages enable row level security;

-- Keyword search: passages that share the most words with the query, best first.
create or replace function search_library(q text, n int default 4)
returns table (title text, author text, page int, text text)
language sql stable as $$
  select s.title, s.author, p.page, p.text
  from library_passages p join library_sources s on s.id = p.source_id,
       websearch_to_tsquery('simple', q) query
  where p.tsv @@ query
  order by ts_rank(p.tsv, query) desc
  limit n;
$$;
revoke execute on function search_library(text, int) from public, anon, authenticated;

-- ---------- how many calls each person makes per hour ----------
create table if not exists api_calls (
  user_id uuid not null references auth.users on delete cascade,
  hour timestamptz not null,
  n int not null default 0,
  primary key (user_id, hour)
);
alter table api_calls enable row level security;

-- Adds one call and says whether it is still within the cap. Old hours are cleared as it goes.
create or replace function take_call(who uuid, cap int) returns boolean
language plpgsql set search_path = public as $$
declare total int;
begin
  delete from api_calls where user_id = who and hour < now() - interval '1 day';
  insert into api_calls (user_id, hour, n) values (who, date_trunc('hour', now()), 1)
  on conflict (user_id, hour) do update set n = api_calls.n + 1
  returning n into total;
  return total <= cap;
end $$;
revoke execute on function take_call(uuid, int) from public, anon, authenticated;
grant execute on function take_call(uuid, int) to service_role;

-- ---------- notes to your future self ----------
-- Row level security, like entries: each person reaches only their own.
create table if not exists letters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  opens_on date not null,       -- the day it can be read, in the writer's own calendar
  text text not null,
  opened_at timestamptz         -- null until it's read
);
create index if not exists letters_user_day on letters (user_id, opens_on);
alter table letters enable row level security;
drop policy if exists "own letters" on letters;
create policy "own letters" on letters for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------- photos, stickers and collages ----------
create table if not exists pictures (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('photo', 'sticker')),
  entry_id uuid references entries on delete set null,  -- the entry it belongs to, or was cut from
  path text not null,                                   -- where the file is, in the bucket below
  w int not null,
  h int not null
);
create index if not exists pictures_user on pictures (user_id, created_at desc);
create table if not exists collages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  paper text not null default 'cream',
  items jsonb not null default '[]'   -- which stickers, where, how big, how turned
);
alter table pictures enable row level security;
alter table collages enable row level security;
drop policy if exists "own pictures" on pictures;
create policy "own pictures" on pictures for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "own collages" on collages;
create policy "own collages" on collages for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- The files: a private bucket where each person reaches only the folder named with their own id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pictures', 'pictures', false, 6291456, array['image/jpeg', 'image/png'])
on conflict (id) do nothing;
drop policy if exists "own picture files" on storage.objects;
create policy "own picture files" on storage.objects for all to authenticated
  using (bucket_id = 'pictures' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'pictures' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- what Diane wrote, kept with the account ----------
-- Run once in the Supabase SQL editor.
create table if not exists keepsakes (
  user_id uuid not null references auth.users on delete cascade,
  key text not null,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);
alter table keepsakes enable row level security;
drop policy if exists "own keepsakes" on keepsakes;
create policy "own keepsakes" on keepsakes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------- reminders ----------
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Where each phone receives its reminders.
create table if not exists push_subs (
  endpoint text primary key,
  user_id uuid not null references auth.users on delete cascade,
  sub jsonb not null,
  created_at timestamptz not null default now()
);
-- When each person wants them, in their own time zone.
create table if not exists reminders (
  user_id uuid primary key references auth.users on delete cascade,
  tz text not null,
  lang text not null default 'en',
  checks int not null default 3 check (checks between 0 and 6),
  night text,                                  -- "22:30", or null for none
  morning text,
  sent jsonb not null default '[]',            -- the last ones sent, so none goes out twice
  ran_at timestamptz not null default now()
);
alter table push_subs enable row level security;
alter table reminders enable row level security;
drop policy if exists "own push subs" on push_subs;
create policy "own push subs" on push_subs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "own reminders" on reminders;
create policy "own reminders" on reminders for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Keys only the server reads (no policies on purpose). It makes its own notification keys the first time.
create table if not exists app_secrets (key text primary key, value text not null);
alter table app_secrets enable row level security;
insert into app_secrets (key, value) values ('cron', gen_random_uuid()::text) on conflict (key) do nothing;

-- Every five minutes, ask Diane's server whether anyone is due. Change the address if the app moves.
select cron.schedule('diane-reminders', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://diane-3o24.vercel.app/api/remind',
    headers := jsonb_build_object('content-type', 'application/json', 'x-diane-cron', (select value from public.app_secrets where key = 'cron')),
    body := '{"action":"run"}'::jsonb,
    timeout_milliseconds := 30000
  ) where exists (select 1 from public.push_subs);
$$);
