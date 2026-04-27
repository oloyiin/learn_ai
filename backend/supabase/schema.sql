-- Run with: supabase db push --file supabase/schema.sql

-- Extensions ----------------------------------------------------------------
create extension if not exists "pgcrypto"; -- gen_random_uuid()
create extension if not exists "citext";
create extension if not exists "moddatetime";

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username citext unique,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create or replace function public.handle_new_user_profile()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, username, created_at, updated_at)
  values (
    new.id,
    coalesce(
      nullif(split_part(new.email, '@', 1), ''),
      concat('user-', substr(new.id::text, 1, 8))
    ),
    timezone('utc', now()),
    timezone('utc', now())
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user_profile();

-- New streak fields (added safely for existing deployments)
alter table if exists public.profiles
  add column if not exists streak_count integer not null default 0,
  add column if not exists streak_updated_at timestamptz;

alter table if exists public.profiles
  alter column streak_count set not null,
  alter column streak_count set default 0;

drop trigger if exists handle_profiles_updated_at on public.profiles;

create trigger handle_profiles_updated_at
  before update on public.profiles
  for each row
  execute function moddatetime(updated_at);

alter table public.profiles enable row level security;

drop policy if exists "Profiles are readable by the owner" on public.profiles;
create policy "Profiles are readable by the owner"
  on public.profiles
  for select
  using (auth.uid() = id);

drop policy if exists "Profiles are readable by authenticated users" on public.profiles;
create policy "Profiles are readable by authenticated users"
  on public.profiles
  for select
  using (auth.role() = 'authenticated');

drop policy if exists "Profiles are updatable by the owner" on public.profiles;
create policy "Profiles are updatable by the owner"
  on public.profiles
  for update
  using (auth.uid() = id);

drop policy if exists "Profiles are insertable by the owner" on public.profiles;
create policy "Profiles are insertable by the owner"
  on public.profiles
  for insert
  with check (auth.uid() = id);

-- Folders -------------------------------------------------------------------
create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  user_profile_id uuid,
  parent_id uuid,
  name text not null,
  description text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint folders_parent_not_self check (parent_id is null or parent_id <> id),
  constraint folders_name_unique_per_parent unique (user_id, parent_id, name)
);

alter table if exists public.folders
  add column if not exists user_profile_id uuid;

update public.folders f
set user_profile_id = f.user_id
where user_profile_id is null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'folders_user_profile_fk'
  ) then
    alter table public.folders
      add constraint folders_user_profile_fk
      foreign key (user_profile_id) references public.profiles (id) on delete cascade;
  end if;
end $$;

alter table public.folders
  alter column user_profile_id set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'folders_id_user_unique'
  ) then
    alter table public.folders
      add constraint folders_id_user_unique unique (id, user_id);
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'folders_parent_fk'
  ) then
    alter table public.folders
      drop constraint if exists folders_parent_same_owner;
    alter table public.folders
      add constraint folders_parent_fk
      foreign key (parent_id) references public.folders (id) on delete cascade;
  end if;
end $$;

create index if not exists folders_user_idx on public.folders (user_id);
create index if not exists folders_parent_idx on public.folders (parent_id);

create or replace function public.sync_folder_profile_id()
returns trigger
language plpgsql
as $$
begin
  new.user_profile_id := coalesce(new.user_profile_id, new.user_id);
  return new;
end;
$$;

drop trigger if exists sync_folder_profile_id on public.folders;
create trigger sync_folder_profile_id
  before insert or update on public.folders
  for each row
  execute function public.sync_folder_profile_id();

drop trigger if exists touch_folder_updated_at on public.folders;
create trigger touch_folder_updated_at
  before update on public.folders
  for each row
  execute function moddatetime(updated_at);

-- Folder Shares -------------------------------------------------------------
create table if not exists public.folder_shares (
  id uuid primary key default gen_random_uuid(),
  folder_id uuid not null references public.folders (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  member_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'viewer', -- viewer | editor
  created_at timestamptz not null default timezone('utc', now()),
  unique (folder_id, member_id)
);

create index if not exists folder_shares_member_idx on public.folder_shares (member_id);

alter table public.folder_shares enable row level security;

-- Allow inserts from any session (needed for trigger-propagated shares)
drop policy if exists "insert_authenticated_share" on public.folder_shares;
drop policy if exists "folder_shares_insert_any_authenticated" on public.folder_shares;
drop policy if exists "folder_shares_insert_all" on public.folder_shares;
create policy "folder_shares_insert_all"
  on public.folder_shares
  for insert
  with check (true);

-- Allow owners or members to read share rows
drop policy if exists "select_involved_share" on public.folder_shares;
create policy "select_involved_share"
  on public.folder_shares
  for select
  using (owner_id = auth.uid() or member_id = auth.uid());

-- Allow owners or members to delete share rows (remove self or remove member)
drop policy if exists "delete_involved_share" on public.folder_shares;
create policy "delete_involved_share"
  on public.folder_shares
  for delete
  using (owner_id = auth.uid() or member_id = auth.uid());

-- Inherit shares from parent folder when new child is created
create or replace function public.inherit_folder_shares()
returns trigger
language plpgsql
security invoker
as $$
begin
  if new.parent_id is null then
    return new;
  end if;

  insert into public.folder_shares (folder_id, owner_id, member_id, role)
  select new.id, fs.owner_id, fs.member_id, fs.role
  from public.folder_shares fs
  where fs.folder_id = new.parent_id
  on conflict (folder_id, member_id) do nothing;

  -- Also grant access to the original owners themselves so they can see child folders
  insert into public.folder_shares (folder_id, owner_id, member_id, role)
  select new.id, fs.owner_id, fs.owner_id, fs.role
  from public.folder_shares fs
  where fs.folder_id = new.parent_id
  on conflict (folder_id, member_id) do nothing;

  return new;
end;
$$;

-- Propagate a new share to all descendant folders so members see subfolders
create or replace function public.propagate_folder_share()
returns trigger
language plpgsql
security invoker
as $$
begin
  with recursive descendants as (
    select f.id
    from public.folders f
    where f.parent_id = new.folder_id
    union all
    select f2.id
    from public.folders f2
    join descendants d on f2.parent_id = d.id
  )
  insert into public.folder_shares (folder_id, owner_id, member_id, role)
  select d.id, new.owner_id, new.member_id, new.role
  from descendants d
  on conflict (folder_id, member_id) do nothing;

  return new;
end;
$$;

drop trigger if exists propagate_folder_share on public.folder_shares;
create trigger propagate_folder_share
  after insert on public.folder_shares
  for each row
  execute function public.propagate_folder_share();

drop trigger if exists inherit_folder_shares on public.folders;
create trigger inherit_folder_shares
  after insert on public.folders
  for each row
  execute function public.inherit_folder_shares();

alter table public.folders enable row level security;

drop policy if exists "Folder access limited to owner" on public.folders;
create policy "Folder access limited to owner"
  on public.folders
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Shared folders readable by members" on public.folders;
create policy "Shared folders readable by members"
  on public.folders
  for select
  using (
    exists (
      select 1
      from public.folder_shares fs
      where fs.folder_id = id
        and fs.member_id = auth.uid()
    )
  );

drop policy if exists "Folders insert via shared parent" on public.folders;
create policy "Folders insert via shared parent"
  on public.folders
  for insert
  with check (
    parent_id is null
    or exists (
      select 1 from public.folder_shares fs
      where fs.folder_id = parent_id
        and fs.member_id = auth.uid()
    )
  );

-- Notes ---------------------------------------------------------------------
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  folder_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  content text, -- plain text for now; larger uploads use Supabase Storage
  source_filename text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists notes_folder_idx on public.notes (folder_id);
create index if not exists notes_user_idx on public.notes (user_id);

drop trigger if exists touch_note_updated_at on public.notes;
create trigger touch_note_updated_at
  before update on public.notes
  for each row
  execute function moddatetime(updated_at);

alter table public.notes enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'notes_folder_fk'
  ) then
    alter table public.notes
      drop constraint if exists notes_folder_owner_match;
    alter table public.notes
      add constraint notes_folder_fk
      foreign key (folder_id) references public.folders (id) on delete cascade;
  end if;
end $$;

drop policy if exists "Notes accessible to owner" on public.notes;
create policy "Notes accessible to owner"
  on public.notes
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Notes readable by shared members" on public.notes;
create policy "Notes readable by shared members"
  on public.notes
  for select
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.folders f
      where f.id = folder_id
        and f.user_id = auth.uid()
    )
    or exists (
      select 1
      from public.folder_shares fs
      where fs.folder_id = folder_id
        and fs.member_id = auth.uid()
    )
  );

drop policy if exists "Notes insert via shared folder" on public.notes;
create policy "Notes insert via shared folder"
  on public.notes
  for insert
  with check (
    auth.uid() = user_id
    or exists (
      select 1
      from public.folder_shares fs
      where fs.folder_id = folder_id
        and fs.member_id = auth.uid()
    )
  );

drop policy if exists "Notes update via shared folder" on public.notes;
create policy "Notes update via shared folder"
  on public.notes
  for update
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.folders f
      where f.id = folder_id
        and f.user_id = auth.uid()
    )
    or exists (
      select 1
      from public.folder_shares fs
      where fs.folder_id = folder_id
        and fs.member_id = auth.uid()
    )
  )
  with check (
    auth.uid() = user_id
    or exists (
      select 1 from public.folders f
      where f.id = folder_id
        and f.user_id = auth.uid()
    )
    or exists (
      select 1
      from public.folder_shares fs
      where fs.folder_id = folder_id
        and fs.member_id = auth.uid()
    )
  );

drop policy if exists "Notes delete via shared folder" on public.notes;
create policy "Notes delete via shared folder"
  on public.notes
  for delete
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.folders f
      where f.id = folder_id
        and f.user_id = auth.uid()
    )
    or exists (
      select 1
      from public.folder_shares fs
      where fs.folder_id = folder_id
        and fs.member_id = auth.uid()
    )
  );

-- Flashcard Decks -----------------------------------------------------------
create table if not exists public.flashcard_decks (
  id uuid primary key default gen_random_uuid(),
  folder_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  description text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'flashcard_decks_id_user_unique'
  ) then
    alter table public.flashcard_decks
      add constraint flashcard_decks_id_user_unique unique (id, user_id);
  end if;
end $$;

alter table public.flashcard_decks
  drop constraint if exists flashcard_decks_folder_owner_match;
alter table public.flashcard_decks
  drop constraint if exists flashcard_decks_folder_fk;
alter table public.flashcard_decks
  add constraint flashcard_decks_folder_fk
  foreign key (folder_id) references public.folders (id) on delete cascade;

create index if not exists flashcard_decks_folder_idx on public.flashcard_decks (folder_id);

drop trigger if exists touch_deck_updated_at on public.flashcard_decks;
create trigger touch_deck_updated_at
  before update on public.flashcard_decks
  for each row
  execute function moddatetime(updated_at);

alter table public.flashcard_decks enable row level security;

drop policy if exists "Flashcard decks owned by user" on public.flashcard_decks;
create policy "Flashcard decks owned by user"
  on public.flashcard_decks
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Flashcard decks readable by shared members" on public.flashcard_decks;
create policy "Flashcard decks readable by shared members"
  on public.flashcard_decks
  for select
  using (
    auth.uid() = user_id
    or exists (
      select 1
      from public.folders f
      where f.id = folder_id
        and f.user_id = auth.uid()
    )
    or exists (
      select 1
      from public.folder_shares fs
      where fs.folder_id = folder_id
        and fs.member_id = auth.uid()
    )
  );

drop policy if exists "Flashcard decks insert via shared folder" on public.flashcard_decks;
create policy "Flashcard decks insert via shared folder"
  on public.flashcard_decks
  for insert
  with check (
    auth.uid() = user_id
    or exists (
      select 1
      from public.folders f
      where f.id = folder_id
        and f.user_id = auth.uid()
    )
    or exists (
      select 1
      from public.folder_shares fs
      where fs.folder_id = folder_id
        and fs.member_id = auth.uid()
    )
  );

drop policy if exists "Flashcard decks update via shared folder" on public.flashcard_decks;
create policy "Flashcard decks update via shared folder"
  on public.flashcard_decks
  for update
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.folders f
      where f.id = folder_id
        and f.user_id = auth.uid()
    )
    or exists (
      select 1
      from public.folder_shares fs
      where fs.folder_id = folder_id
        and fs.member_id = auth.uid()
    )
  )
  with check (
    auth.uid() = user_id
    or exists (
      select 1 from public.folders f
      where f.id = folder_id
        and f.user_id = auth.uid()
    )
    or exists (
      select 1
      from public.folder_shares fs
      where fs.folder_id = folder_id
        and fs.member_id = auth.uid()
    )
  );

drop policy if exists "Flashcard decks delete via shared folder" on public.flashcard_decks;
create policy "Flashcard decks delete via shared folder"
  on public.flashcard_decks
  for delete
  using (
    auth.uid() = user_id
    or exists (
      select 1
      from public.folders f
      where f.id = folder_id
        and f.user_id = auth.uid()
    )
    or exists (
      select 1
      from public.folder_shares fs
      where fs.folder_id = folder_id
        and fs.member_id = auth.uid()
    )
  );

-- Flashcards ----------------------------------------------------------------
create table if not exists public.flashcards (
  id uuid primary key default gen_random_uuid(),
  deck_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  question text not null,
  answer text not null,
  hint text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists flashcards_deck_idx on public.flashcards (deck_id);

alter table public.flashcards
  drop constraint if exists flashcards_deck_owner_match cascade;
alter table public.flashcards
  drop constraint if exists flashcards_deck_fk;
alter table public.flashcards
  add constraint flashcards_deck_fk
  foreign key (deck_id) references public.flashcard_decks (id) on delete cascade;

drop trigger if exists touch_flashcard_updated_at on public.flashcards;
create trigger touch_flashcard_updated_at
  before update on public.flashcards
  for each row
  execute function moddatetime(updated_at);

alter table public.flashcards enable row level security;

drop policy if exists "Flashcards owned by user" on public.flashcards;
create policy "Flashcards owned by user"
  on public.flashcards
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Flashcards readable by shared members" on public.flashcards;
create policy "Flashcards readable by shared members"
  on public.flashcards
  for select
  using (
    auth.uid() = user_id
    or exists (
      select 1
      from public.flashcard_decks d
      join public.folders f on f.id = d.folder_id
      where d.id = deck_id
        and f.user_id = auth.uid()
    )
    or exists (
      with recursive ancestors as (
        select f.id, f.parent_id
        from public.folders f
        join public.flashcard_decks d on d.folder_id = f.id
        where d.id = deck_id
        union all
        select f2.id, f2.parent_id
        from public.folders f2
        join ancestors a on f2.id = a.parent_id
      )
      select 1
      from public.folder_shares fs
      join ancestors a on fs.folder_id = a.id
      where fs.member_id = auth.uid()
    )
  );

drop policy if exists "Flashcards insert via shared folder" on public.flashcards;
create policy "Flashcards insert via shared folder"
  on public.flashcards
  for insert
  with check (
    auth.uid() = user_id
    or exists (
      select 1
      from public.flashcard_decks d
      join public.folders f on f.id = d.folder_id
      where d.id = deck_id
        and f.user_id = auth.uid()
    )
    or exists (
      with recursive ancestors as (
        select f.id, f.parent_id
        from public.folders f
        join public.flashcard_decks d on d.folder_id = f.id
        where d.id = deck_id
        union all
        select f2.id, f2.parent_id
        from public.folders f2
        join ancestors a on f2.id = a.parent_id
      )
      select 1
      from public.folder_shares fs
      join ancestors a on fs.folder_id = a.id
      where fs.member_id = auth.uid()
    )
  );

drop policy if exists "Flashcards update via shared folder" on public.flashcards;
create policy "Flashcards update via shared folder"
  on public.flashcards
  for update
  using (
    auth.uid() = user_id
    or exists (
      select 1
      from public.flashcard_decks d
      join public.folders f on f.id = d.folder_id
      where d.id = deck_id
        and f.user_id = auth.uid()
    )
    or exists (
      with recursive ancestors as (
        select f.id, f.parent_id
        from public.folders f
        join public.flashcard_decks d on d.folder_id = f.id
        where d.id = deck_id
        union all
        select f2.id, f2.parent_id
        from public.folders f2
        join ancestors a on f2.id = a.parent_id
      )
      select 1
      from public.folder_shares fs
      join ancestors a on fs.folder_id = a.id
      where fs.member_id = auth.uid()
    )
  )
  with check (
    auth.uid() = user_id
    or exists (
      select 1
      from public.flashcard_decks d
      join public.folders f on f.id = d.folder_id
      where d.id = deck_id
        and f.user_id = auth.uid()
    )
    or exists (
      with recursive ancestors as (
        select f.id, f.parent_id
        from public.folders f
        join public.flashcard_decks d on d.folder_id = f.id
        where d.id = deck_id
        union all
        select f2.id, f2.parent_id
        from public.folders f2
        join ancestors a on f2.id = a.parent_id
      )
      select 1
      from public.folder_shares fs
      join ancestors a on fs.folder_id = a.id
      where fs.member_id = auth.uid()
    )
  );

drop policy if exists "Flashcards delete via shared folder" on public.flashcards;
create policy "Flashcards delete via shared folder"
  on public.flashcards
  for delete
  using (
    auth.uid() = user_id
    or exists (
      select 1
      from public.flashcard_decks d
      join public.folders f on f.id = d.folder_id
      where d.id = deck_id
        and f.user_id = auth.uid()
    )
    or exists (
      with recursive ancestors as (
        select f.id, f.parent_id
        from public.folders f
        join public.flashcard_decks d on d.folder_id = f.id
        where d.id = deck_id
        union all
        select f2.id, f2.parent_id
        from public.folders f2
        join ancestors a on f2.id = a.parent_id
      )
      select 1
      from public.folder_shares fs
      join ancestors a on fs.folder_id = a.id
      where fs.member_id = auth.uid()
    )
  );

-- Friends & Messaging -------------------------------------------------------
create table if not exists public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users (id) on delete cascade,
  addressee_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  note text,
  created_at timestamptz not null default timezone('utc', now()),
  constraint friend_requests_not_self check (requester_id <> addressee_id)
);

create index if not exists friend_requests_requester_idx on public.friend_requests (requester_id);
create index if not exists friend_requests_addressee_idx on public.friend_requests (addressee_id);
create unique index if not exists friend_requests_pair_unique
  on public.friend_requests (least(requester_id, addressee_id), greatest(requester_id, addressee_id))
  where status in ('pending', 'accepted');

alter table public.friend_requests enable row level security;

drop policy if exists "Friend requests visible to participants" on public.friend_requests;
create policy "Friend requests visible to participants"
  on public.friend_requests
  for select
  using (auth.uid() = requester_id or auth.uid() = addressee_id);

drop policy if exists "Friend requests insertable by requester" on public.friend_requests;
create policy "Friend requests insertable by requester"
  on public.friend_requests
  for insert
  with check (auth.uid() = requester_id);

drop policy if exists "Friend requests updatable by participants" on public.friend_requests;
create policy "Friend requests updatable by participants"
  on public.friend_requests
  for update
  using (auth.uid() = requester_id or auth.uid() = addressee_id)
  with check (auth.uid() = requester_id or auth.uid() = addressee_id);

create table if not exists public.friend_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users (id) on delete cascade,
  recipient_id uuid not null references auth.users (id) on delete cascade,
  content text not null,
  created_at timestamptz not null default timezone('utc', now()),
  constraint friend_messages_not_self check (sender_id <> recipient_id)
);

create index if not exists friend_messages_sender_idx on public.friend_messages (sender_id);
create index if not exists friend_messages_recipient_idx on public.friend_messages (recipient_id);
create index if not exists friend_messages_pair_idx on public.friend_messages (sender_id, recipient_id);

alter table public.friend_messages enable row level security;

drop policy if exists "Friend messages visible to participants" on public.friend_messages;
create policy "Friend messages visible to participants"
  on public.friend_messages
  for select
  using (
    (auth.uid() = sender_id or auth.uid() = recipient_id)
    and exists (
      select 1
      from public.friend_requests fr
      where fr.status = 'accepted'
        and (
          (fr.requester_id = sender_id and fr.addressee_id = recipient_id)
          or (fr.requester_id = recipient_id and fr.addressee_id = sender_id)
        )
    )
  );

drop policy if exists "Friend messages insertable by sender" on public.friend_messages;
create policy "Friend messages insertable by sender"
  on public.friend_messages
  for insert
  with check (
    auth.uid() = sender_id
    and exists (
      select 1
      from public.friend_requests fr
      where fr.status = 'accepted'
        and (
          (fr.requester_id = sender_id and fr.addressee_id = recipient_id)
          or (fr.requester_id = recipient_id and fr.addressee_id = sender_id)
        )
    )
  );

-- Helper Views --------------------------------------------------------------
drop view if exists public.v_user_folders;

create or replace view public.v_user_folders as
select
  f.id,
  f.user_id,
  f.user_profile_id,
  f.parent_id,
  f.name,
  f.description,
  f.created_at,
  f.updated_at,
  coalesce(
    array_agg(s.member_id) filter (where s.member_id is not null),
    '{}'::uuid[]
  ) as shared_with
from public.folders f
left join public.folder_shares s on s.folder_id = f.id
group by f.id, f.user_id, f.user_profile_id, f.parent_id, f.name, f.description, f.created_at, f.updated_at;

create or replace view public.v_friendships as
select
  fr.id,
  fr.requester_id as user_id,
  fr.addressee_id as friend_id,
  fr.created_at as accepted_at
from public.friend_requests fr
where fr.status = 'accepted'
union
select
  fr.id,
  fr.addressee_id as user_id,
  fr.requester_id as friend_id,
  fr.created_at as accepted_at
from public.friend_requests fr
where fr.status = 'accepted';

grant select on public.v_user_folders to authenticated;
grant select on public.v_friendships to authenticated;

-- Row Level Security defaults ----------------------------------------------
alter default privileges in schema public
  grant select, insert, update, delete on tables to service_role;