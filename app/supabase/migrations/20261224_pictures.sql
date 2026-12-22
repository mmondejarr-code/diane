-- Photos on entries, stickers cut from them, and collages. Run once in the Supabase SQL editor.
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
