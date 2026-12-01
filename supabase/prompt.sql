-- =====================================================================
--  Eleven Prompt : AI 활용(프롬프트) 문제 · 제출 · 랭킹
--  schema.sql(프로필·메시지) 다음에 실행. 여러 번 실행해도 괜찮다.
--  문제 내용은 problems.sql 에 따로 있다.
--
--  보안 원칙
--   - 문제 설명과 '예시 테스트'는 로그인한 사람 누구나 본다
--   - '숨은 테스트'(채점용 입력·정답)는 아무도 못 본다. 채점 서버(Edge Function)만 읽는다
--   - 제출 기록은 본인만 본다. 기록은 채점 서버만 남긴다 (점수 조작 불가)
-- =====================================================================

-- ---------- 문제 ----------
create table if not exists public.problems (
  id                text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  seq               integer not null,                       -- 문제 번호 (목록 순서)
  title             text not null,
  category          text not null default '업무 문서',
  difficulty        smallint not null default 1 check (difficulty between 1 and 3),  -- 1 입문 · 2 보통 · 3 어려움
  summary           text not null default '',               -- 목록에 보이는 한 줄 설명
  statement         text not null,                          -- 문제 본문 (간단한 마크다운)
  max_prompt_chars  integer not null default 1500,
  published         boolean not null default true,
  created_at        timestamptz not null default now()
);
alter table public.problems enable row level security;
drop policy if exists "problems_select" on public.problems;
create policy "problems_select" on public.problems for select to authenticated using (published);

-- ---------- 테스트 (예시 + 숨은 테스트) ----------
create table if not exists public.problem_tests (
  id          bigint generated always as identity primary key,
  problem_id  text not null references public.problems (id) on delete cascade,
  idx         integer not null,                 -- 테스트 순서
  is_sample   boolean not null default false,   -- true 면 문제 화면에 공개되는 예시
  input       text not null,                    -- 프롬프트의 {{input}} 자리에 들어갈 내용
  expected    text not null default '',         -- 예시에서 보여 줄 모범 출력 (설명용)
  checks      jsonb not null default '[]',      -- 채점 규칙 (grade 함수가 해석)
  unique (problem_id, idx)
);
alter table public.problem_tests enable row level security;
drop policy if exists "problem_tests_select_sample" on public.problem_tests;
create policy "problem_tests_select_sample" on public.problem_tests for select to authenticated using (is_sample);

-- ---------- 제출 기록 ----------
create table if not exists public.submissions (
  id             bigint generated always as identity primary key,
  user_id        uuid not null references public.profiles (id) on delete cascade,
  problem_id     text not null references public.problems (id) on delete cascade,
  kind           text not null check (kind in ('run', 'submit')),   -- run: 예시로 실행, submit: 채점 제출
  prompt         text not null,
  score          integer not null default 0 check (score between 0 and 100),
  passed         integer not null default 0,
  total          integer not null default 0,
  details        jsonb not null default '[]',
  input_tokens   integer not null default 0,
  output_tokens  integer not null default 0,
  created_at     timestamptz not null default now()
);
alter table public.submissions enable row level security;
create index if not exists submissions_user_idx on public.submissions (user_id, problem_id, created_at desc);
create index if not exists submissions_day_idx on public.submissions (created_at);
drop policy if exists "submissions_select_own" on public.submissions;
create policy "submissions_select_own" on public.submissions for select to authenticated using (user_id = auth.uid());
-- 쓰기는 채점 서버(service role)만. 앱(로그인한 사람)에게는 읽기만 허락

-- ---------- 앱이 쓰는 함수 ----------

-- 내 진행 상황: 문제별 최고 점수 · 제출 횟수
create or replace function public.my_progress()
returns table (problem_id text, best_score integer, submits integer, solved boolean, last_at timestamptz)
language sql stable security definer set search_path = public as $$
  select s.problem_id, max(s.score)::int, count(*)::int, max(s.score) = 100, max(s.created_at)
  from public.submissions s
  where s.user_id = auth.uid() and s.kind = 'submit'
  group by s.problem_id;
$$;

-- 문제별 통계: 푼 사람 수 · 도전한 사람 수 (목록에 표시)
create or replace function public.problem_stats()
returns table (problem_id text, solvers integer, challengers integer)
language sql stable security definer set search_path = public as $$
  select s.problem_id,
         count(distinct s.user_id) filter (where s.score = 100)::int,
         count(distinct s.user_id)::int
  from public.submissions s
  where s.kind = 'submit'
  group by s.problem_id;
$$;

-- 랭킹: 문제별 최고 점수를 더한 총점 → 푼 문제 수 → 먼저 도달한 사람 순
create or replace function public.leaderboard(lim integer default 100)
returns table (user_id uuid, handle text, name text, avatar_url text, solved integer, total_score integer, reached_at timestamptz)
language sql stable security definer set search_path = public as $$
  with best as (
    select s.user_id, s.problem_id, max(s.score) as score, min(s.created_at) filter (where s.score > 0) as first_at
    from public.submissions s where s.kind = 'submit'
    group by s.user_id, s.problem_id
  )
  select p.id, p.handle, p.name, p.avatar_url,
         count(*) filter (where b.score = 100)::int,
         sum(b.score)::int,
         max(b.first_at)
  from best b join public.profiles p on p.id = b.user_id
  group by p.id
  having sum(b.score) > 0
  order by 6 desc, 5 desc, 7 asc
  limit greatest(1, least(lim, 500));
$$;

-- 오늘(한국 시간) 내가 쓴 횟수: 남은 횟수 표시용
create or replace function public.my_usage_today()
returns table (runs integer, submits integer)
language sql stable security definer set search_path = public as $$
  select count(*) filter (where kind = 'run')::int, count(*) filter (where kind = 'submit')::int
  from public.submissions
  where user_id = auth.uid()
    and created_at >= (date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul');
$$;

revoke execute on function public.my_progress() from public, anon;
revoke execute on function public.problem_stats() from public, anon;
revoke execute on function public.leaderboard(integer) from public, anon;
revoke execute on function public.my_usage_today() from public, anon;
grant execute on function public.my_progress() to authenticated;
grant execute on function public.problem_stats() to authenticated;
grant execute on function public.leaderboard(integer) to authenticated;
grant execute on function public.my_usage_today() to authenticated;

-- 테이블 권한 (실제로 보이는 줄은 위 보안 규칙이 정한다)
grant select on public.problems to authenticated;
grant select on public.problem_tests to authenticated;
grant select on public.submissions to authenticated;
revoke insert, update, delete on public.problems, public.problem_tests, public.submissions from anon, authenticated;

-- 채점 서버(Edge Function, service_role)가 쓸 권한
grant usage on schema public to service_role;
grant select on public.problems, public.problem_tests, public.profiles to service_role;
grant select, insert on public.submissions to service_role;
grant usage, select on all sequences in schema public to service_role;
