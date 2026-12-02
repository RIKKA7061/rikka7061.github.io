# Eleven Prompt

eleven.me.kr 의 **프롬프트 조립 퍼즐 게임**. 블록 코딩처럼 프롬프트 블록(할 일 · 형식 · 조건 · 문서 …)을 끌어다 조립해서 AI가 업무를 정확히 해내게 만들면 별을 받고, 별로 **티어**가 올라가요.

- **가입 없이 게스트로**: 처음 들어오면 플레이어 이름만 정하고 바로 시작 (Supabase 익명 로그인). 기록은 그 브라우저에 묶여요.
- **티어**: 별 1개 = 100 PP. 아이언 · 브론즈 · 실버 · 골드 · 플래티넘 · 다이아몬드(각 IV→I) → 마스터 → 그랜드마스터 → 챌린저(그랜드마스터 점수 + 랭킹 3위 안)

- **기본 게임은 AI API 를 쓰지 않아요.** 블록 조합마다 AI 대답을 미리 써 두고, 서버가 조합을 판정해서 그 대답을 보여 줘요 (운영 비용 0원).
- **하드 모드(AI 채점)** 는 준비만 해 뒀어요. 프롬프트를 직접 써서 실제 AI(Claude Haiku 5.5)로 채점하는 방식이고, `config.js` 의 `aiProblems: true` 로 켭니다.

- 화면: 이 저장소 (GitHub Pages 로 배포, `main` 에 올리면 자동)
- 서버: [Supabase](https://supabase.com) 무료 요금제 (로그인 · 데이터베이스 · 실시간 · 프로필 사진 · 채점 함수)
- AI: 하드 모드를 켤 때만 [Anthropic](https://console.anthropic.com) Claude Haiku 5.5 (사용한 만큼 요금)

## 처음 한 번만: 서버 연결하기

1. **Supabase 프로젝트 만들기**
   [supabase.com/dashboard](https://supabase.com/dashboard) → New project. 지역(Region)은 `Northeast Asia (Seoul)` 추천. 데이터베이스 비밀번호는 따로 잘 보관하세요 (앱에는 안 씁니다).

2. **데이터베이스 만들기**
   왼쪽 메뉴 **SQL Editor** → New query → 이 저장소의 [`supabase/schema.sql`](supabase/schema.sql) 내용을 통째로 붙여 넣고 **Run**.
   ("Success" 가 나오면 끝. 여러 번 실행해도 괜찮아요)

3. **로그인 설정**
   - **Authentication → URL Configuration** → Site URL 을 `https://eleven.me.kr` 로.
   - **Authentication → Sign In / Providers → Email** 의 *Confirm email* 을 **끄기** 추천.
     무료 요금제의 기본 메일 발송은 한 시간에 몇 통밖에 안 돼서, 켜 두면 가입이 막힐 수 있어요.
     (켜 두려면 Authentication → Emails 에서 SMTP 를 따로 연결하세요)

4. **연결 정보 넣기**
   대시보드 위쪽 **Connect** 버튼(또는 Project Settings → API)에서
   - **Project URL** (`https://xxxx.supabase.co`)
   - **anon public 키** 또는 **publishable 키** (`sb_publishable_...`)

   를 복사해 [`config.js`](config.js) 의 `supabaseUrl`, `supabaseKey` 에 넣고 `main` 에 올리면 끝.

   > 이 두 값은 원래 공개되는 값이라 괜찮아요. 데이터는 `schema.sql` 의 보안 규칙(RLS)이 지켜요.
   > **service_role 키 · secret 키(`sb_secret_...`)는 절대 넣지 마세요.**

## 게임 켜기

0. **게스트 입장**: Authentication → Sign In / Providers → **Allow anonymous sign-ins** 켜고 Save
1. SQL Editor 에서 [`supabase/game.sql`](supabase/game.sql) → [`supabase/stages.sql`](supabase/stages.sql) 순서로 Run. 끝.
- 티어 기준을 바꾸려면 `assets/app.js` 의 `TIERS` (스테이지를 늘리면 기준도 올려 주세요)
- 스테이지마다 **이야기**(상사가 일을 맡기는 대화)와 **선배 힌트 3개**가 있어요 (`build_stages.py` 의 `STORY`)
- `game.sql` 이나 `stages.sql` 이 바뀌면 둘 다 다시 Run 하면 돼요 (기록은 그대로 남아요)
- 방문자 수(오늘 · 누적)는 `track_visit` 함수가 브라우저마다 한 번씩 셉니다

- 스테이지 추가 · 수정: `supabase/build_stages.py` 의 `STAGES` 를 고치고 `python3 supabase/build_stages.py` → 새 `stages.sql` 을 Run
- 별: ★ 성공 · ★ 기준 블록 수 이하 · ★ 3번 안에 성공. 별 계산과 기록은 서버(`run_stage` 함수)가 해서 조작할 수 없어요
- ⚠️ 이 저장소는 공개라서 `build_stages.py` · `stages.sql` 의 정답도 GitHub 에서 보여요. 정답을 숨기려면 문제 원본을 비공개 저장소로 옮기세요

## 하드 모드 켜기 (AI 채점, 선택)

1. **데이터베이스**: SQL Editor 에서 [`supabase/prompt.sql`](supabase/prompt.sql) → [`supabase/problems.sql`](supabase/problems.sql) 순서로 Run.
2. **Anthropic API 키**: [console.anthropic.com](https://console.anthropic.com) → Billing 에서 크레딧 충전(최소 $5) → Settings → **API Keys** → Create Key.
   - **Limits** 에서 월 사용 한도를 꼭 걸어 두세요 (예: $10). 예상 비용: 제출 1번에 약 1원.
3. **채점 함수 배포**: Supabase 대시보드 → **Edge Functions** → Deploy a new function → **Via Editor**
   - 이름: `grade` (꼭 이 이름)
   - 내용: [`supabase/functions/grade/index.ts`](supabase/functions/grade/index.ts) 를 통째로 붙여 넣고 **Deploy**
4. **비밀 값**: Edge Functions → **Secrets** 에서 `ANTHROPIC_API_KEY` = 2번에서 만든 키 추가.
   - 선택: `DAILY_RUNS`(한 사람 하루 예시 실행, 기본 30), `DAILY_SUBMITS`(하루 제출, 기본 20), `GLOBAL_DAILY_CALLS`(사이트 전체 하루 AI 호출, 기본 5000)
   - API 키는 이 비밀 값에만 넣고, `config.js` 나 저장소에는 절대 넣지 마세요.

> 채점이 "다시 로그인해 주세요"로 계속 실패하면: 함수 설정에서 *Verify JWT* 를 끄세요. 함수가 직접 로그인을 확인합니다.

### 문제 추가 · 수정

`supabase/build_problems.py` 의 `PROBLEMS` 를 고치고 `python3 supabase/build_problems.py` → 새로 만들어진 `problems.sql` 을 SQL Editor 에서 Run.
문제마다 공개 예시 1개 + 숨은 테스트 4개, 채점 규칙 종류는 파일 맨 위 설명을 보세요.

## 기능

| 화면 | 할 수 있는 것 |
|---|---|
| 게임 | 월드 지도, 업무 문서 마을 8스테이지 (앞 스테이지를 깨면 열림), 별 기록 |
| 스테이지 | 상사의 부탁(이야기) · 선배에게 물어보기(힌트) · 문서, 블록 팔레트(종류별 색), 끌어다 놓기 또는 눌러서 넣기 · 순서 바꾸기 · 빼기, 완성된 프롬프트 글로 보기, 실행 → AI 대답 · 별 · 힌트 |
| 랭킹 | 점수(PP) 순 + 티어 배지, 내 티어 카드(다음 단계까지 남은 점수) |
| 시작 화면 | 플레이어 이름만 입력하고 게스트로 시작, 오늘 · 누적 방문자, by 일레븐(YouTube) |
| 내 정보 | 티어 · 기록, 티어 안내, 이름 바꾸기, 새 게스트로 처음부터 (자동화 노트 바로가기는 `config.js` 의 `showNote: true` 일 때만) |
| 하드 모드 (꺼 둠) | 프롬프트를 직접 써서 AI 로 채점하는 문제 8개 |

- 휴대폰: 아래 탭 + 스테이지 전체 화면 (뒤로가기 버튼으로 나가기)
- PC: 왼쪽 지도 + 오른쪽 스테이지
- 기기가 다크 모드면 자동으로 어두운 화면

## 파일

| 파일 | 내용 |
|---|---|
| `index.html` | 화면 틀 |
| `assets/app.js` | 앱 동작 전부 (게스트 입장 · 게임 · 티어 · 랭킹 · 내 정보 · 하드 모드) |
| `assets/app.css` | 꾸밈 |
| `config.js` | 앱 이름, Supabase 연결 정보 |
| `supabase/schema.sql` | 프로필(이름) · 보안 규칙 (친구 · 메시지 테이블은 예전 채팅용으로 남아 있지만 앱에서 안 씀) |
| `supabase/game.sql` | 게임: 스테이지 · 실행 기록 · 진행 · 랭킹, 판정 함수 `run_stage` (정답은 앱에 안 보임) |
| `supabase/stages.sql` | 스테이지 내용 (`build_stages.py` 로 만듦) |
| `supabase/prompt.sql` | 문제 · 테스트 · 제출 · 랭킹 (숨은 테스트는 채점 함수만 읽음) |
| `supabase/problems.sql` | 문제 내용 (`build_problems.py` 로 만듦) |
| `supabase/functions/grade/index.ts` | 채점 함수 (Edge Function): 프롬프트를 Claude Haiku 5.5 로 실행 → 채점 → 기록 |
| `assets/vendor/supabase.js` | Supabase 연결 도구 (supabase-js 2.119.0, MIT) |

## 알아둘 점 (무료 요금제)

- 일주일 동안 아무도 안 쓰면 Supabase 프로젝트가 **일시 정지**돼요. 대시보드에서 Restore 를 누르면 다시 켜져요.
- 데이터베이스 500MB, 사진 저장 1GB 정도까지 무료예요. 처음에는 충분해요.
- 게스트는 누구나 만들 수 있어서, 사람이 많아지면 Authentication → Attack Protection 에서 **CAPTCHA** 를 켜는 걸 권해요.
- 이름에 욕설 거르기는 아직 없어요.
