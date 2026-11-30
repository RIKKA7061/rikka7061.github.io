-- =====================================================================
--  Eleven Talk : 프로필 + 1:1 메시지
--  Supabase 대시보드 → SQL Editor → New query 에 이 파일 내용을 통째로 붙여 넣고 Run.
--  여러 번 실행해도 괜찮게 만들었다 (이미 있으면 건너뜀).
--
--  보안 원칙 (Row Level Security)
--   - 로그인한 사람만 프로필을 볼 수 있다 (아이디로 친구를 찾기 위해)
--   - 내 프로필·내 친구 목록만 고칠 수 있다
--   - 채팅방과 메시지는 그 방에 들어 있는 사람만 볼 수 있다
--   - 메시지는 내 이름으로만, 내가 들어 있는 방에만 보낼 수 있다
-- =====================================================================

-- ---------- 프로필 ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  handle      text not null unique check (handle ~ '^[a-z0-9_]{3,20}$'),   -- 친구 찾기용 아이디
  name        text not null check (char_length(name) between 1 and 20),
  status      text not null default '' check (char_length(status) <= 60),  -- 상태 메시지
  avatar_url  text check (avatar_url is null or char_length(avatar_url) <= 500),
  created_at  timestamptz not null default now()
);
alter table public.profiles enable row level security;

drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles for select to authenticated using (true);
drop policy if exists "profiles_insert" on public.profiles;
create policy "profiles_insert" on public.profiles for insert to authenticated with check (id = auth.uid());
drop policy if exists "profiles_update" on public.profiles;
create policy "profiles_update" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- ---------- 친구 (내가 추가한 사람 목록) ----------
create table if not exists public.friends (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  friend_id  uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);
alter table public.friends enable row level security;

drop policy if exists "friends_select" on public.friends;
create policy "friends_select" on public.friends for select to authenticated using (user_id = auth.uid());
drop policy if exists "friends_insert" on public.friends;
create policy "friends_insert" on public.friends for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "friends_delete" on public.friends;
create policy "friends_delete" on public.friends for delete to authenticated using (user_id = auth.uid());

-- ---------- 채팅방 ----------
create table if not exists public.rooms (
  id               uuid primary key default gen_random_uuid(),
  direct_key       text unique,                         -- 1:1 방: 두 사람 id 를 정렬해 붙인 값 (같은 두 사람은 방 하나)
  created_at       timestamptz not null default now(),
  last_message_at  timestamptz not null default now()
);
alter table public.rooms enable row level security;

create table if not exists public.room_members (
  room_id       uuid not null references public.rooms (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  last_read_at  timestamptz not null default now(),     -- 여기까지 읽음 (안 읽은 수 · 읽음 표시용)
  joined_at     timestamptz not null default now(),
  primary key (room_id, user_id)
);
alter table public.room_members enable row level security;
create index if not exists room_members_user_idx on public.room_members (user_id);

-- 내가 그 방에 들어 있는지 (정책 안에서 쓰는 도우미. 정책끼리 서로 부르며 맴돌지 않게 security definer)
create or replace function public.is_room_member(r uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.room_members where room_id = r and user_id = auth.uid());
$$;

drop policy if exists "rooms_select" on public.rooms;
create policy "rooms_select" on public.rooms for select to authenticated using (public.is_room_member(id));

drop policy if exists "room_members_select" on public.room_members;
create policy "room_members_select" on public.room_members for select to authenticated using (public.is_room_member(room_id));
drop policy if exists "room_members_update" on public.room_members;
create policy "room_members_update" on public.room_members for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
-- 바꿀 수 있는 칸은 '여기까지 읽음' 하나뿐
revoke update on public.room_members from authenticated, anon;
grant update (last_read_at) on public.room_members to authenticated;

-- ---------- 메시지 ----------
create table if not exists public.messages (
  id          bigint generated always as identity primary key,
  room_id     uuid not null references public.rooms (id) on delete cascade,
  sender_id   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 2000),
  created_at  timestamptz not null default now()
);
alter table public.messages enable row level security;
create index if not exists messages_room_idx on public.messages (room_id, id desc);

drop policy if exists "messages_select" on public.messages;
create policy "messages_select" on public.messages for select to authenticated using (public.is_room_member(room_id));
drop policy if exists "messages_insert" on public.messages;
create policy "messages_insert" on public.messages for insert to authenticated
  with check (sender_id = auth.uid() and public.is_room_member(room_id));
-- 보낸 메시지 수정·삭제는 아직 없음 (나중에 추가)
revoke update, delete on public.messages from authenticated, anon;

-- 메시지가 오면: 방의 마지막 시간 갱신 + 보낸 사람은 자기 메시지를 읽은 것으로
create or replace function public.on_message_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.rooms set last_message_at = new.created_at where id = new.room_id;
  update public.room_members set last_read_at = greatest(last_read_at, new.created_at)
    where room_id = new.room_id and user_id = new.sender_id;
  return new;
end $$;
drop trigger if exists messages_after_insert on public.messages;
create trigger messages_after_insert after insert on public.messages
  for each row execute function public.on_message_insert();

-- 보낸 시간은 서버 시간으로 고정 (조작 방지)
create or replace function public.on_message_before()
returns trigger language plpgsql as $$
begin
  new.created_at := now();
  return new;
end $$;
drop trigger if exists messages_before_insert on public.messages;
create trigger messages_before_insert before insert on public.messages
  for each row execute function public.on_message_before();

-- ---------- 기능 (앱에서 부르는 함수) ----------

-- 1:1 채팅방 열기: 없으면 만들고, 있으면 그 방 id. 나 자신을 고르면 '나와의 채팅'
create or replace function public.start_dm(other uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me  uuid := auth.uid();
  k   text;
  rid uuid;
begin
  if me is null then raise exception '로그인이 필요해요'; end if;
  if not exists (select 1 from public.profiles where id = other) then raise exception '없는 사용자예요'; end if;
  if not exists (select 1 from public.profiles where id = me) then raise exception '프로필을 먼저 만들어 주세요'; end if;
  k := least(me::text, other::text) || ':' || greatest(me::text, other::text);
  insert into public.rooms (direct_key) values (k) on conflict (direct_key) do nothing returning id into rid;
  if rid is null then select id into rid from public.rooms where direct_key = k; end if;
  insert into public.room_members (room_id, user_id) values (rid, me) on conflict do nothing;
  if other <> me then
    insert into public.room_members (room_id, user_id) values (rid, other) on conflict do nothing;
  end if;
  return rid;
end $$;

-- 채팅 목록: 상대 프로필, 마지막 메시지, 안 읽은 수 (메시지가 있는 방만)
create or replace function public.my_rooms()
returns table (
  room_id uuid, other_id uuid, other_name text, other_avatar text,
  last_body text, last_sender uuid, last_at timestamptz, unread integer
) language sql stable security definer set search_path = public as $$
  select r.id,
         p.id, p.name, p.avatar_url,
         lm.body, lm.sender_id, lm.created_at,
         (select count(*)::int from public.messages m2
            where m2.room_id = r.id and m2.created_at > me.last_read_at and m2.sender_id <> auth.uid())
  from public.room_members me
  join public.rooms r on r.id = me.room_id
  left join lateral (select o.user_id from public.room_members o where o.room_id = r.id and o.user_id <> auth.uid() limit 1) o on true
  join public.profiles p on p.id = coalesce(o.user_id, auth.uid())
  join lateral (select m.body, m.sender_id, m.created_at from public.messages m where m.room_id = r.id order by m.id desc limit 1) lm on true
  where me.user_id = auth.uid()
  order by lm.created_at desc;
$$;

-- 아이디가 비어 있는지 (가입할 때 확인)
create or replace function public.handle_available(h text)
returns boolean language sql stable security definer set search_path = public as $$
  select h ~ '^[a-z0-9_]{3,20}$' and not exists (select 1 from public.profiles where handle = h);
$$;

-- 로그인 안 한 사람은 함수를 못 쓰게
revoke execute on function public.start_dm(uuid) from public, anon;
revoke execute on function public.my_rooms() from public, anon;
revoke execute on function public.is_room_member(uuid) from public, anon;
grant execute on function public.start_dm(uuid) to authenticated;
grant execute on function public.my_rooms() to authenticated;
grant execute on function public.is_room_member(uuid) to authenticated;
grant execute on function public.handle_available(text) to authenticated, anon;

-- ---------- 앱(로그인한 사람)이 테이블을 쓸 수 있게 ----------
-- 최근 Supabase 프로젝트는 새 테이블을 앱에 자동으로 열어 주지 않아서 직접 허락한다.
-- (실제로 어떤 줄을 볼 수 있는지는 위의 보안 규칙(RLS)이 정한다)
grant usage on schema public to anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, delete on public.friends to authenticated;
grant select on public.rooms to authenticated;
grant select on public.room_members to authenticated;
grant update (last_read_at) on public.room_members to authenticated;
grant select, insert on public.messages to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- ---------- 실시간 (새 메시지 · 읽음 표시) ----------
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages') then
    alter publication supabase_realtime add table public.messages;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'room_members') then
    alter publication supabase_realtime add table public.room_members;
  end if;
end $$;

-- ---------- 프로필 사진 저장소 ----------
-- 공개 버킷: 사진 주소를 아는 사람은 볼 수 있음. 올리기·바꾸기·지우기는 내 폴더(내 id)에서만
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars_select_own" on storage.objects;
create policy "avatars_select_own" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatars_insert_own" on storage.objects;
create policy "avatars_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatars_update_own" on storage.objects;
create policy "avatars_update_own" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatars_delete_own" on storage.objects;
create policy "avatars_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
