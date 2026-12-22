-- Counts each person's calls to Diane per hour, so one account can't run up the bill.
-- Run once in the Supabase SQL editor. No policies on purpose: only the server (service_role) reaches this.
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
