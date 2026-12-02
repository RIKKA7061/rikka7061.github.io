-- =====================================================================
--  Eleven Prompt 게임 : 프롬프트 조립 퍼즐 (AI API 없이 동작)
--  schema.sql(프로필·메시지) 다음에 실행. 여러 번 실행해도 괜찮다. 스테이지 내용은 stages.sql
--
--  원리: 스테이지마다 블록과 '결과(outcomes)'를 미리 만들어 둔다.
--        플레이어가 고른 블록 조합을 서버가 결과 규칙에 맞춰 보고, 미리 써 둔 AI 대답을 돌려준다.
--  보안: 결과 규칙(=정답)과 대답은 서버만 본다. 별·기록도 서버가 계산해서 남긴다 (조작 불가)
-- =====================================================================

-- ---------- 스테이지 ----------
create table if not exists public.game_stages (
  id          text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  world       integer not null default 1,
  world_name  text not null default '업무 문서 마을',
  seq         integer not null,                 -- 월드 안에서의 순서
  title       text not null,
  client      text not null default '팀장님',    -- 의뢰한 사람 (이야기용)
  brief       text not null,                    -- 의뢰 내용
  doc_title   text not null default '문서',
  doc         text not null,                    -- 입력 문서 (📄 블록이 AI에게 넘겨주는 내용)
  palette     jsonb not null,                   -- [{id, cat, text}] cat: role/task/format/rule/data/input
  outcomes    jsonb not null,                   -- [{id, when, success, output, why}] 위에서부터 처음 맞는 것
  par         integer not null,                 -- 이 블록 수 이하로 성공하면 별 하나 더
  published   boolean not null default true,
  unique (world, seq)
);
alter table public.game_stages enable row level security;
-- 이야기 · 선배 힌트 (나중에 추가된 칸)
alter table public.game_stages add column if not exists story jsonb not null default '[]';   -- [{who, text}] 상사가 일을 맡기는 대화
alter table public.game_stages add column if not exists hints jsonb not null default '[]';   -- ["...", ...] 선배에게 물으면 하나씩
-- 앱이 테이블을 직접 읽지 못하게 (정답이 들어 있음). 보여 줄 부분은 game_stage_list() 로만
revoke all on public.game_stages from anon, authenticated;

-- ---------- 실행 기록 · 진행 ----------
create table if not exists public.game_runs (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  stage_id    text not null references public.game_stages (id) on delete cascade,
  blocks      text[] not null,
  outcome_id  text not null,
  success     boolean not null,
  created_at  timestamptz not null default now()
);
alter table public.game_runs enable row level security;
create index if not exists game_runs_user_idx on public.game_runs (user_id, stage_id);
drop policy if exists "game_runs_select_own" on public.game_runs;
create policy "game_runs_select_own" on public.game_runs for select to authenticated using (user_id = auth.uid());

create table if not exists public.game_progress (
  user_id      uuid not null references public.profiles (id) on delete cascade,
  stage_id     text not null references public.game_stages (id) on delete cascade,
  stars        smallint not null default 0 check (stars between 0 and 3),
  best_blocks  integer,
  attempts     integer not null default 0,
  cleared_at   timestamptz,
  updated_at   timestamptz not null default now(),
  primary key (user_id, stage_id)
);
alter table public.game_progress enable row level security;
drop policy if exists "game_progress_select_own" on public.game_progress;
create policy "game_progress_select_own" on public.game_progress for select to authenticated using (user_id = auth.uid());

revoke insert, update, delete on public.game_runs, public.game_progress from anon, authenticated;
grant select on public.game_runs, public.game_progress to authenticated;

-- ---------- 규칙 맞추기 ----------
-- when: {}                     항상 맞음
--       {"has_all": [...]}     모두 있을 때
--       {"has_any": [...]}     하나라도 있을 때
--       {"lacks_any": [...]}   하나라도 없을 때
-- 여러 키를 함께 쓰면 모두 만족해야 맞음
create or replace function public.game_match(w jsonb, b text[])
returns boolean language sql immutable as $$
  select
    coalesce((select bool_and(x = any(b)) from jsonb_array_elements_text(coalesce(w->'has_all', '[]'::jsonb)) x), true)
    and (w->'has_any' is null or coalesce((select bool_or(x = any(b)) from jsonb_array_elements_text(w->'has_any') x), false))
    and (w->'lacks_any' is null or coalesce((select bool_or(not (x = any(b))) from jsonb_array_elements_text(w->'lacks_any') x), false));
$$;

-- ---------- 앱이 쓰는 함수 ----------

-- 스테이지 목록 (정답 · 대답은 빼고)
drop function if exists public.game_stage_list();  -- 돌려주는 칸이 바뀌어서 다시 만든다
create or replace function public.game_stage_list()
returns table (id text, world integer, world_name text, seq integer, title text, client text, brief text, doc_title text, doc text, palette jsonb, par integer, story jsonb, hints jsonb)
language sql stable security definer set search_path = public as $$
  select s.id, s.world, s.world_name, s.seq, s.title, s.client, s.brief, s.doc_title, s.doc, s.palette, s.par, s.story, s.hints
  from public.game_stages s where s.published order by s.world, s.seq;
$$;

-- 내 진행
create or replace function public.my_game_progress()
returns setof public.game_progress
language sql stable security definer set search_path = public as $$
  select * from public.game_progress where user_id = auth.uid();
$$;

-- 블록을 조립해 실행 → 결과 · 별 계산 · 기록
create or replace function public.run_stage(stage text, blocks text[])
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  s public.game_stages;
  o jsonb;
  ids text[];
  v_n int;
  v_tries int;
  v_stars int := 0;
  prev public.game_progress;
  prev_stage text;
  next_stage text;
begin
  if me is null then raise exception '로그인이 필요해요'; end if;
  if not exists (select 1 from public.profiles where id = me) then raise exception '프로필을 먼저 만들어 주세요'; end if;
  select * into s from public.game_stages where id = stage and published;
  if not found then raise exception '없는 스테이지예요'; end if;

  -- 앞 스테이지를 깨야 열린다
  select id into prev_stage from public.game_stages where world = s.world and seq < s.seq and published order by seq desc limit 1;
  if prev_stage is not null and not exists (select 1 from public.game_progress where user_id = me and stage_id = prev_stage and game_progress.stars > 0) then
    raise exception '앞 스테이지를 먼저 깨 주세요';
  end if;

  -- 블록 확인: 이 스테이지의 블록만, 같은 블록 두 번 금지, 최대 12개
  blocks := coalesce(blocks, '{}');
  v_n := coalesce(array_length(blocks, 1), 0);
  if v_n = 0 then raise exception '블록을 하나 이상 넣어 주세요'; end if;
  if v_n > 12 then raise exception '블록은 12개까지예요'; end if;
  select array_agg(e->>'id') into ids from jsonb_array_elements(s.palette) e;
  if exists (select 1 from unnest(blocks) x where not (x = any(ids))) then raise exception '이 스테이지에 없는 블록이 있어요'; end if;
  if (select count(distinct x) from unnest(blocks) x) <> v_n then raise exception '같은 블록은 한 번만 쓸 수 있어요'; end if;

  -- 위에서부터 처음 맞는 결과
  select e into o from jsonb_array_elements(s.outcomes) with ordinality t(e, i)
   where public.game_match(coalesce(e->'when', '{}'::jsonb), blocks) order by i limit 1;
  if o is null then
    o := jsonb_build_object('id', 'unknown', 'success', false, 'output', '음… 무엇을 해야 할지 잘 모르겠어요.', 'why', '블록 조합을 다시 살펴보세요.');
  end if;

  insert into public.game_runs (user_id, stage_id, blocks, outcome_id, success)
  values (me, s.id, blocks, coalesce(o->>'id', '?'), coalesce((o->>'success')::boolean, false));
  select count(*) into v_tries from public.game_runs where user_id = me and stage_id = s.id;

  -- 별: 성공 ★ + 기준 블록 수 이하 ★ + 3번 안에 성공 ★
  if coalesce((o->>'success')::boolean, false) then
    v_stars := 1 + (case when v_n <= s.par then 1 else 0 end) + (case when v_tries <= 3 then 1 else 0 end);
  end if;

  select * into prev from public.game_progress where user_id = me and stage_id = s.id;
  insert into public.game_progress as g (user_id, stage_id, stars, best_blocks, attempts, cleared_at, updated_at)
  values (me, s.id, v_stars, case when v_stars > 0 then v_n end, 1, case when v_stars > 0 then now() end, now())
  on conflict (user_id, stage_id) do update set
    stars = greatest(g.stars, excluded.stars),
    best_blocks = case when excluded.best_blocks is null then g.best_blocks
                       when g.best_blocks is null then excluded.best_blocks
                       else least(g.best_blocks, excluded.best_blocks) end,
    attempts = g.attempts + 1,
    cleared_at = coalesce(g.cleared_at, excluded.cleared_at),
    updated_at = now();

  select id into next_stage from public.game_stages where world = s.world and seq > s.seq and published order by seq limit 1;

  return jsonb_build_object(
    'outcome', o->>'id', 'success', coalesce((o->>'success')::boolean, false),
    'output', o->>'output', 'why', o->>'why',
    'stars', v_stars, 'best_stars', greatest(coalesce(prev.stars, 0), v_stars),
    'blocks', v_n, 'par', s.par, 'tries', v_tries, 'next_stage', next_stage
  );
end $$;

-- 게임 랭킹: 별 → 깬 스테이지 → 적은 블록 → 먼저 도달
create or replace function public.game_leaderboard(lim integer default 100)
returns table (user_id uuid, handle text, name text, avatar_url text, stars integer, cleared integer, blocks integer, reached_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, p.handle, p.name, p.avatar_url,
         sum(g.stars)::int, count(*) filter (where g.stars > 0)::int,
         coalesce(sum(g.best_blocks), 0)::int, max(g.cleared_at)
  from public.game_progress g join public.profiles p on p.id = g.user_id
  where g.stars > 0
  group by p.id
  order by 5 desc, 6 desc, 7 asc, 8 asc
  limit greatest(1, least(lim, 500));
$$;

-- 스테이지별 깬 사람 수
create or replace function public.game_stage_stats()
returns table (stage_id text, cleared integer, perfect integer)
language sql stable security definer set search_path = public as $$
  select stage_id, count(*) filter (where stars > 0)::int, count(*) filter (where stars = 3)::int
  from public.game_progress group by stage_id;
$$;

revoke execute on function public.game_stage_list() from public, anon;
revoke execute on function public.my_game_progress() from public, anon;
revoke execute on function public.run_stage(text, text[]) from public, anon;
revoke execute on function public.game_leaderboard(integer) from public, anon;
revoke execute on function public.game_stage_stats() from public, anon;
grant execute on function public.game_stage_list() to authenticated;
grant execute on function public.my_game_progress() to authenticated;
grant execute on function public.run_stage(text, text[]) to authenticated;
grant execute on function public.game_leaderboard(integer) to authenticated;
grant execute on function public.game_stage_stats() to authenticated;
grant usage on schema public to anon, authenticated;

-- =====================================================================
--  방문자 수: 오늘 · 누적 (브라우저마다 만든 방문자 번호로 셈)
-- =====================================================================
create table if not exists public.visitors (
  vid       uuid primary key,
  first_at  timestamptz not null default now()
);
create table if not exists public.visits (
  day  date not null,
  vid  uuid not null references public.visitors (vid) on delete cascade,
  primary key (day, vid)
);
alter table public.visitors enable row level security;
alter table public.visits enable row level security;
revoke all on public.visitors, public.visits from anon, authenticated;

-- 방문 기록하고 숫자 돌려주기 (한국 날짜 기준)
create or replace function public.track_visit(v uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare d date := (now() at time zone 'Asia/Seoul')::date;
begin
  if v is not null then
    insert into public.visitors (vid) values (v) on conflict do nothing;
    insert into public.visits (day, vid) values (d, v) on conflict do nothing;
  end if;
  return jsonb_build_object(
    'today', (select count(*) from public.visits where day = d),
    'total', (select count(*) from public.visitors));
end $$;
revoke execute on function public.track_visit(uuid) from public;
grant execute on function public.track_visit(uuid) to anon, authenticated;
