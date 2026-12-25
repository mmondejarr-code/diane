-- Reminders for the lucid dreaming practice. Run once in the Supabase SQL editor.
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
