-- Her pattern readings, the "Ask Diane" conversations, the line for each moon and her notes, so they follow you to a new phone.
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
