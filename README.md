# Eleven Talk

eleven.me.kr 의 메신저 웹 앱. 지금은 **프로필 + 1:1 메시지**만 됩니다.

- 화면: 이 저장소 (GitHub Pages 로 배포, `main` 에 올리면 자동)
- 서버: [Supabase](https://supabase.com) 무료 요금제 (로그인 · 데이터베이스 · 실시간 · 프로필 사진)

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

## 기능

| 화면 | 할 수 있는 것 |
|---|---|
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
| `assets/app.js` | 앱 동작 전부 |
| `assets/app.css` | 꾸밈 |
| `config.js` | 앱 이름, Supabase 연결 정보 |
| `supabase/schema.sql` | 데이터베이스 · 보안 규칙 · 실시간 · 사진 저장소 (사이트에는 안 올라감) |
| `assets/vendor/supabase.js` | Supabase 연결 도구 (supabase-js 2.119.0, MIT) |

## 알아둘 점 (무료 요금제)

- 일주일 동안 아무도 안 쓰면 Supabase 프로젝트가 **일시 정지**돼요. 대시보드에서 Restore 를 누르면 다시 켜져요.
- 데이터베이스 500MB, 사진 저장 1GB 정도까지 무료예요. 처음에는 충분해요.
- 아직 없는 것: 단체 채팅, 사진 · 파일 보내기, 메시지 삭제, 차단 · 신고, 푸시 알림.
  다른 사람에게 널리 공개하기 전에는 **차단 · 신고**와 **이용약관 · 개인정보처리방침**을 먼저 넣는 걸 권해요.
