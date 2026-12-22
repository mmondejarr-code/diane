-- Notes to your future self: sealed until the day you chose. Run once in the Supabase SQL editor.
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
