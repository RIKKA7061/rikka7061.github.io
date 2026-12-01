# Eleven Prompt

eleven.me.kr 의 **프롬프트 조립 퍼즐 게임**. 블록 코딩처럼 프롬프트 블록(할 일 · 형식 · 조건 · 문서 …)을 끌어다 조립해서 AI가 업무를 정확히 해내게 만들면 별을 받아요. 프로필과 1:1 메시지(예전 Eleven Talk)도 그대로 들어 있어요.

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

SQL Editor 에서 [`supabase/game.sql`](supabase/game.sql) → [`supabase/stages.sql`](supabase/stages.sql) 순서로 Run. 끝.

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
| 스테이지 | 의뢰 · 문서, 블록 팔레트(종류별 색), 끌어다 놓기 또는 눌러서 넣기 · 순서 바꾸기 · 빼기, 완성된 프롬프트 글로 보기, 실행 → AI 대답 · 별 · 힌트 |
| 랭킹 | 별 개수 순 (같으면 적은 블록), 내 순위 |
| 하드 모드 (꺼 둠) | 프롬프트를 직접 써서 AI 로 채점하는 문제 8개 |
| 로그인 | 이메일 · 비밀번호로 가입 / 로그인 |
| 프로필 만들기 | 아이디(@), 이름, 상태 메시지 |
| 친구 | 아이디로 친구 찾기 · 추가 · 삭제, 이름 검색, 프로필 보기 |
| 채팅 | 대화 목록 (마지막 메시지 · 시간 · 안 읽은 수), 새 채팅 |
| 채팅방 | 실시간 메시지, 읽음 표시(안 읽으면 `1`), 날짜 구분, 링크, 이전 메시지 더 보기, 실패하면 다시 보내기 |
| 더보기 | 프로필 편집(사진 · 이름 · 상태), 나와의 채팅, 내 아이디 복사, 로그아웃 |

- 휴대폰: 아래 탭 + 채팅방 전체 화면 (뒤로가기 버튼으로 나가기)
- PC: 왼쪽 목록 + 오른쪽 채팅방, 엔터로 보내기 (줄바꿈은 Shift+엔터)
- 기기가 다크 모드면 자동으로 어두운 화면

## 파일

| 파일 | 내용 |
|---|---|
| `index.html` | 화면 틀 |
| `assets/app.js` | 앱 동작 전부 (게임 · 랭킹 · 채팅 · 프로필 · 하드 모드) |
| `assets/app.css` | 꾸밈 |
| `config.js` | 앱 이름, Supabase 연결 정보 |
| `supabase/schema.sql` | 프로필 · 친구 · 메시지 · 보안 규칙 · 실시간 · 사진 저장소 |
| `supabase/game.sql` | 게임: 스테이지 · 실행 기록 · 진행 · 랭킹, 판정 함수 `run_stage` (정답은 앱에 안 보임) |
| `supabase/stages.sql` | 스테이지 내용 (`build_stages.py` 로 만듦) |
| `supabase/prompt.sql` | 문제 · 테스트 · 제출 · 랭킹 (숨은 테스트는 채점 함수만 읽음) |
| `supabase/problems.sql` | 문제 내용 (`build_problems.py` 로 만듦) |
| `supabase/functions/grade/index.ts` | 채점 함수 (Edge Function): 프롬프트를 Claude Haiku 5.5 로 실행 → 채점 → 기록 |
| `assets/vendor/supabase.js` | Supabase 연결 도구 (supabase-js 2.119.0, MIT) |

## 알아둘 점 (무료 요금제)

- 일주일 동안 아무도 안 쓰면 Supabase 프로젝트가 **일시 정지**돼요. 대시보드에서 Restore 를 누르면 다시 켜져요.
- 데이터베이스 500MB, 사진 저장 1GB 정도까지 무료예요. 처음에는 충분해요.
- 아직 없는 것: 단체 채팅, 사진 · 파일 보내기, 메시지 삭제, 차단 · 신고, 푸시 알림.
  다른 사람에게 널리 공개하기 전에는 **차단 · 신고**와 **이용약관 · 개인정보처리방침**을 먼저 넣는 걸 권해요.
