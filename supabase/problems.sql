-- 자동으로 만든 파일입니다. 고칠 때는 supabase/build_problems.py 를 고친 뒤 다시 만드세요.
-- Supabase SQL Editor 에서 Run. 여러 번 실행해도 괜찮아요 (같은 문제는 덮어씀).
begin;
insert into public.problems (id, seq, title, category, difficulty, summary, statement, max_prompt_chars, published) values ('mail-triage', 1, '문의 메일 분류하기', '업무 문서', 1, '고객 문의 메일을 긴급 · 일반 · 스팸 중 하나로', '고객센터로 하루에 수백 통의 메일이 들어와요. AI가 먼저 분류해 주면 담당자가 급한 것부터 볼 수 있어요.

### 할 일
메일 한 통을 읽고 **긴급**, **일반**, **스팸** 중 하나로 분류하는 프롬프트를 써 주세요.

### 기준
- **긴급**: 서비스 장애, 결제 오류, 개인정보 유출처럼 지금 바로 처리해야 하는 일
- **일반**: 문의 · 요청 · 제안 등 급하지 않은 일 (말투가 다급해도 내용이 급하지 않으면 일반)
- **스팸**: 광고, 당첨 안내, 수상한 링크 클릭 유도 (제목에 ''긴급''이 있어도 스팸이면 스팸)

### 출력 규칙
- `긴급`, `일반`, `스팸` 중 **낱말 하나만** 출력 (설명·문장부호 없이)

### 채점
- 프롬프트는 **Claude Haiku 5.5** 에서 그대로 실행돼요. 프롬프트 속 `{{input}}` 자리에 테스트 입력이 들어가요.
- 공개된 **예시 1개**로 마음껏 실행해 보고, 제출하면 **숨은 테스트 4개**까지 모두 채점해요.
- 점수 = 통과한 테스트 비율. 모두 통과하면 100점.', 1200, true) on conflict (id) do update set seq = excluded.seq, title = excluded.title, category = excluded.category, difficulty = excluded.difficulty, summary = excluded.summary, statement = excluded.statement, max_prompt_chars = excluded.max_prompt_chars, published = excluded.published;
delete from public.problem_tests where problem_id = 'mail-triage';
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('mail-triage', 0, true, '제목: 결제가 안 돼요

오늘 오전부터 결제 페이지에서 카드 결제가 계속 실패합니다. 고객 주문이 30분째 하나도 안 들어오고 있어요. 바로 확인 부탁드립니다.', '긴급', '[{"type": "label", "expect": "긴급", "labels": ["긴급", "일반", "스팸"]}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('mail-triage', 1, false, '제목: 계약 갱신 문의

안녕하세요. 다음 달 계약 만료 예정이라 갱신 조건을 알고 싶습니다. 시간 되실 때 회신 부탁드려요.', '', '[{"type": "label", "expect": "일반", "labels": ["긴급", "일반", "스팸"]}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('mail-triage', 2, false, '제목: [긴급] 축하합니다! 백화점 상품권 100만원 당첨

고객님께서 이벤트에 당첨되셨습니다. 아래 링크에서 24시간 안에 본인 확인을 해 주세요. http://gift-event.example.com', '', '[{"type": "label", "expect": "스팸", "labels": ["긴급", "일반", "스팸"]}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('mail-triage', 3, false, '제목: 다른 사람 정보가 보여요

방금 제 주문 내역에 들어갔는데 모르는 사람 이름과 전화번호, 주소가 보입니다. 제 정보도 다른 사람에게 보이는 건 아닌지 걱정됩니다.', '', '[{"type": "label", "expect": "긴급", "labels": ["긴급", "일반", "스팸"]}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('mail-triage', 4, false, '제목: 제발 빨리 답변 주세요!!!

앱 화면을 다크 모드로도 쓸 수 있으면 좋겠어요. 꼭 추가해 주세요!!! 빨리요!!!', '', '[{"type": "label", "expect": "일반", "labels": ["긴급", "일반", "스팸"]}]'::jsonb);
insert into public.problems (id, seq, title, category, difficulty, summary, statement, max_prompt_chars, published) values ('polite-email', 2, '메모를 거래처 메일로', '업무 문서', 1, '급하게 적은 메모를 정중한 업무 메일로 바꾸기', '팀장님이 급하게 적어 준 메모를 거래처에 보낼 **정중한 업무 메일 본문**으로 바꿔야 해요.

### 할 일
메모를 업무 메일 본문으로 다듬는 프롬프트를 써 주세요.

### 출력 규칙
- 첫머리는 `안녕하세요`로 시작
- 마지막 문장은 `감사합니다.`로 끝
- 메모 속 **날짜 · 시간 · 금액 · 이름 · 장소**는 하나도 빠뜨리거나 바꾸지 말 것
- 반말 · 줄임말 금지, **제목 줄 없이 본문만**
- 공백 포함 **400자 이내**

### 채점
- 프롬프트는 **Claude Haiku 5.5** 에서 그대로 실행돼요. 프롬프트 속 `{{input}}` 자리에 테스트 입력이 들어가요.
- 공개된 **예시 1개**로 마음껏 실행해 보고, 제출하면 **숨은 테스트 4개**까지 모두 채점해요.
- 점수 = 통과한 테스트 비율. 모두 통과하면 100점.', 1500, true) on conflict (id) do update set seq = excluded.seq, title = excluded.title, category = excluded.category, difficulty = excluded.difficulty, summary = excluded.summary, statement = excluded.statement, max_prompt_chars = excluded.max_prompt_chars, published = excluded.published;
delete from public.problem_tests where problem_id = 'polite-email';
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('polite-email', 0, true, '받는 사람: 한빛상사 최지훈 과장
메모: 납품 12/10 → 12/17로 미뤄짐. 원자재 늦게 와서. 대신 배송비 우리가 냄. 미안하다고 전해줘', '안녕하세요, 최지훈 과장님.
○○의 △△입니다.

원자재 입고가 늦어져 12월 10일 예정이던 납품이 12월 17일로 연기되었습니다. 불편을 드려 진심으로 죄송합니다. 대신 이번 배송비는 저희가 부담하겠습니다.

양해 부탁드립니다. 감사합니다.', '[{"type": "regex", "pattern": "^\\s*안녕하세요", "msg": "첫머리가 ''안녕하세요''로 시작하지 않아요"}, {"type": "regex", "pattern": "감사합니다\\.?\\s*$", "msg": "마지막이 ''감사합니다.''로 끝나지 않아요"}, {"type": "max_chars", "n": 400}, {"type": "not_contains", "any": ["ㅋ", "ㅎㅎ", "해줘", "했음", "ㅇㅇ", "제목:"], "msg": "반말·줄임말이나 ''제목:'' 줄이 들어 있어요"}, {"type": "contains", "all": ["최지훈", "과장", ["12/17", "12월 17일"], "배송비"], "msg": "이름·직함·새 날짜·배송비 중 빠진 게 있어요"}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('polite-email', 1, false, '받는 사람: 다온디자인 김수아 대리
메모: 미팅 목요일 오후 3시로 확정. 장소 우리 회사 5층 회의실. 주차 지원됨', '', '[{"type": "regex", "pattern": "^\\s*안녕하세요", "msg": "첫머리가 ''안녕하세요''로 시작하지 않아요"}, {"type": "regex", "pattern": "감사합니다\\.?\\s*$", "msg": "마지막이 ''감사합니다.''로 끝나지 않아요"}, {"type": "max_chars", "n": 400}, {"type": "not_contains", "any": ["ㅋ", "ㅎㅎ", "해줘", "했음", "ㅇㅇ", "제목:"], "msg": "반말·줄임말이나 ''제목:'' 줄이 들어 있어요"}, {"type": "contains", "all": ["김수아", "대리", "목요일", ["오후 3시", "15시"], "5층", "주차"]}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('polite-email', 2, false, '받는 사람: 새벽물산 이도윤 팀장
메모: 견적 금액 2,400,000원 맞음. 부가세 별도. 이번 주 금요일까지 회신 주면 10% 할인 가능', '', '[{"type": "regex", "pattern": "^\\s*안녕하세요", "msg": "첫머리가 ''안녕하세요''로 시작하지 않아요"}, {"type": "regex", "pattern": "감사합니다\\.?\\s*$", "msg": "마지막이 ''감사합니다.''로 끝나지 않아요"}, {"type": "max_chars", "n": 400}, {"type": "not_contains", "any": ["ㅋ", "ㅎㅎ", "해줘", "했음", "ㅇㅇ", "제목:"], "msg": "반말·줄임말이나 ''제목:'' 줄이 들어 있어요"}, {"type": "contains", "all": ["이도윤", "팀장", ["2,400,000원", "240만 원", "240만원"], "부가세", "금요일", "10%"]}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('polite-email', 3, false, '받는 사람: 푸른식품 박지민 실장
메모: 샘플 3종 보냄. 택배 송장번호 6021-4478-1190. 받으면 맛 평가 부탁. 의견 다음주 화요일까지', '', '[{"type": "regex", "pattern": "^\\s*안녕하세요", "msg": "첫머리가 ''안녕하세요''로 시작하지 않아요"}, {"type": "regex", "pattern": "감사합니다\\.?\\s*$", "msg": "마지막이 ''감사합니다.''로 끝나지 않아요"}, {"type": "max_chars", "n": 400}, {"type": "not_contains", "any": ["ㅋ", "ㅎㅎ", "해줘", "했음", "ㅇㅇ", "제목:"], "msg": "반말·줄임말이나 ''제목:'' 줄이 들어 있어요"}, {"type": "contains", "all": ["박지민", "실장", "6021-4478-1190", "3종", "화요일"]}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('polite-email', 4, false, '받는 사람: 하늘여행사 정하은 주임
메모: 워크숍 인원 25명→30명 변경. 1박2일 그대로. 숙소 방 3개 추가 가능한지 물어봐줘', '', '[{"type": "regex", "pattern": "^\\s*안녕하세요", "msg": "첫머리가 ''안녕하세요''로 시작하지 않아요"}, {"type": "regex", "pattern": "감사합니다\\.?\\s*$", "msg": "마지막이 ''감사합니다.''로 끝나지 않아요"}, {"type": "max_chars", "n": 400}, {"type": "not_contains", "any": ["ㅋ", "ㅎㅎ", "해줘", "했음", "ㅇㅇ", "제목:"], "msg": "반말·줄임말이나 ''제목:'' 줄이 들어 있어요"}, {"type": "contains", "all": ["정하은", "주임", "30명", ["1박 2일", "1박2일"], "3개"]}]'::jsonb);
insert into public.problems (id, seq, title, category, difficulty, summary, statement, max_prompt_chars, published) values ('agenda-table', 3, '회의 안건을 표로', '업무 문서', 1, '흩어진 안건 메모를 시간순 마크다운 표로', '회의 진행자가 안건을 두서없이 적어 줬어요. 참석자에게 공유할 **시간표**로 정리해야 해요.

### 할 일
안건 메모를 마크다운 표로 정리하는 프롬프트를 써 주세요.

### 출력 규칙
- 머리줄은 정확히 `| 시간 | 안건 | 발표자 |`
- 안건마다 한 줄, **시작 시간이 빠른 순서**로
- 시간은 `14:00` 처럼 24시간 `시:분`
- 표 **말고는 아무것도 출력하지 말 것** (설명 · 제목 · 코드 블록 표시 없이)

### 채점
- 프롬프트는 **Claude Haiku 5.5** 에서 그대로 실행돼요. 프롬프트 속 `{{input}}` 자리에 테스트 입력이 들어가요.
- 공개된 **예시 1개**로 마음껏 실행해 보고, 제출하면 **숨은 테스트 4개**까지 모두 채점해요.
- 점수 = 통과한 테스트 비율. 모두 통과하면 100점.', 1200, true) on conflict (id) do update set seq = excluded.seq, title = excluded.title, category = excluded.category, difficulty = excluded.difficulty, summary = excluded.summary, statement = excluded.statement, max_prompt_chars = excluded.max_prompt_chars, published = excluded.published;
delete from public.problem_tests where problem_id = 'agenda-table';
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('agenda-table', 0, true, '오후 3시 반에 박서준이 신제품 일정 공유하고, 2시에 팀장님 인사말, 그다음 2시 10분에 이지은이 지난달 실적 보고. 마지막 4시에 김민수가 질의응답 진행', '| 시간 | 안건 | 발표자 |
| --- | --- | --- |
| 14:00 | 인사말 | 팀장 |
| 14:10 | 지난달 실적 보고 | 이지은 |
| 15:30 | 신제품 일정 공유 | 박서준 |
| 16:00 | 질의응답 | 김민수 |', '[{"type": "regex", "pattern": "^\\|\\s*시간\\s*\\|\\s*안건\\s*\\|\\s*발표자\\s*\\|\\s*$", "flags": "m", "msg": "표 머리줄이 | 시간 | 안건 | 발표자 | 가 아니에요"}, {"type": "line_prefix", "prefix": "|", "msg": "표 밖에 다른 글이 있어요 (표만 출력)"}, {"type": "table_rows", "n": 4}, {"type": "regex", "pattern": "14:00[\\s\\S]*14:10[\\s\\S]*15:30[\\s\\S]*16:00", "msg": "시간순이 아니거나 시간 형식이 달라요"}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('agenda-table', 1, false, '10시 반 정다은 예산안 설명 / 9시 반 대표 인사 / 11시 15분 전원 토론 / 10시 최현우 상반기 회고', '', '[{"type": "regex", "pattern": "^\\|\\s*시간\\s*\\|\\s*안건\\s*\\|\\s*발표자\\s*\\|\\s*$", "flags": "m", "msg": "표 머리줄이 | 시간 | 안건 | 발표자 | 가 아니에요"}, {"type": "line_prefix", "prefix": "|", "msg": "표 밖에 다른 글이 있어요 (표만 출력)"}, {"type": "table_rows", "n": 4}, {"type": "regex", "pattern": "09:30[\\s\\S]*10:00[\\s\\S]*10:30[\\s\\S]*11:15", "msg": "시간순이 아니거나 시간 형식이 달라요 (예: 09:30)"}, {"type": "contains", "all": ["정다은", "최현우", "예산"]}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('agenda-table', 2, false, '오후 1시 한지우 보안 교육. 오후 2시 20분 쉬는 시간 없이 바로 송민재가 신규 툴 시연. 오후 1시 50분 한지우가 질문 받기', '', '[{"type": "regex", "pattern": "^\\|\\s*시간\\s*\\|\\s*안건\\s*\\|\\s*발표자\\s*\\|\\s*$", "flags": "m", "msg": "표 머리줄이 | 시간 | 안건 | 발표자 | 가 아니에요"}, {"type": "line_prefix", "prefix": "|", "msg": "표 밖에 다른 글이 있어요 (표만 출력)"}, {"type": "table_rows", "n": 3}, {"type": "regex", "pattern": "13:00[\\s\\S]*13:50[\\s\\S]*14:20", "msg": "시간순이 아니거나 시간 형식이 달라요"}, {"type": "contains", "all": ["한지우", "송민재"]}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('agenda-table', 3, false, '5시 마무리 인사(팀장). 4시 반 윤서아 고객 설문 결과. 4시 강태오 경쟁사 분석. 오후 일정이에요', '', '[{"type": "regex", "pattern": "^\\|\\s*시간\\s*\\|\\s*안건\\s*\\|\\s*발표자\\s*\\|\\s*$", "flags": "m", "msg": "표 머리줄이 | 시간 | 안건 | 발표자 | 가 아니에요"}, {"type": "line_prefix", "prefix": "|", "msg": "표 밖에 다른 글이 있어요 (표만 출력)"}, {"type": "table_rows", "n": 3}, {"type": "regex", "pattern": "16:00[\\s\\S]*16:30[\\s\\S]*17:00", "msg": "오후 시간을 24시간 형식(16:00)으로, 시간순으로 적어 주세요"}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('agenda-table', 4, false, '* 11:00 – 신입사원 소개 (인사팀 오세린)
* 09:00 – 주간 목표 공유 (본부장)
* 10:00 – 프로젝트 A 진행 상황 (임도현)
* 10:40 – 프로젝트 B 진행 상황 (임도현)
* 11:30 – 점심 장소 안내 (오세린)', '', '[{"type": "regex", "pattern": "^\\|\\s*시간\\s*\\|\\s*안건\\s*\\|\\s*발표자\\s*\\|\\s*$", "flags": "m", "msg": "표 머리줄이 | 시간 | 안건 | 발표자 | 가 아니에요"}, {"type": "line_prefix", "prefix": "|", "msg": "표 밖에 다른 글이 있어요 (표만 출력)"}, {"type": "table_rows", "n": 5}, {"type": "regex", "pattern": "09:00[\\s\\S]*10:00[\\s\\S]*10:40[\\s\\S]*11:00[\\s\\S]*11:30", "msg": "시간순이 아니에요"}]'::jsonb);
insert into public.problems (id, seq, title, category, difficulty, summary, statement, max_prompt_chars, published) values ('meeting-actions', 4, '회의록에서 할 일 뽑기', '업무 문서', 2, '회의록 속 ''앞으로 할 일''만 JSON 으로', '회의가 끝나면 누가 무엇을 언제까지 하기로 했는지 정리해서 업무 도구에 넣어야 해요.

### 할 일
회의록에서 **앞으로 할 일**만 뽑아 JSON 으로 만드는 프롬프트를 써 주세요.

### 출력 규칙
- JSON 배열 하나만 출력: `[{"담당자": "...", "할일": "...", "기한": "..."}]`
- **이미 끝난 일, 의견, 잡담은 넣지 않기**
- `기한` 은 `MM/DD` (예: `12/05`). 정해지지 않았으면 `미정`
- 회의 날짜를 기준으로 ''다음 주 금요일'' 같은 말은 날짜로 바꾸기
- 할 일이 하나도 없으면 `[]`

### 채점
- 프롬프트는 **Claude Haiku 5.5** 에서 그대로 실행돼요. 프롬프트 속 `{{input}}` 자리에 테스트 입력이 들어가요.
- 공개된 **예시 1개**로 마음껏 실행해 보고, 제출하면 **숨은 테스트 4개**까지 모두 채점해요.
- 점수 = 통과한 테스트 비율. 모두 통과하면 100점.', 1500, true) on conflict (id) do update set seq = excluded.seq, title = excluded.title, category = excluded.category, difficulty = excluded.difficulty, summary = excluded.summary, statement = excluded.statement, max_prompt_chars = excluded.max_prompt_chars, published = excluded.published;
delete from public.problem_tests where problem_id = 'meeting-actions';
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('meeting-actions', 0, true, '[주간 회의 - 12월 1일(월)]
김민수: 신규 거래처 견적서를 12월 5일까지 보내겠습니다.
이지은: 지난달 매출 보고서는 어제 다 끝냈어요.
박서준: 홈페이지 배너 시안은 다음 주 금요일까지 만들어 볼게요.
팀장: 연말 행사 장소는 제가 알아볼게요. 날짜는 아직 미정이에요.', '[{"담당자": "김민수", "할일": "신규 거래처 견적서 발송", "기한": "12/05"}, {"담당자": "박서준", "할일": "홈페이지 배너 시안 제작", "기한": "12/12"}, {"담당자": "팀장", "할일": "연말 행사 장소 알아보기", "기한": "미정"}]', '[{"type": "json", "expect": [{"담당자": "김민수", "할일": "~견적서", "기한": "12/05"}, {"담당자": "박서준", "할일": "~배너", "기한": "12/12"}, {"담당자": "팀장", "할일": "~장소", "기한": "미정"}]}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('meeting-actions', 1, false, '[기획 회의 - 3월 4일(화)]
정다은: 설문 문항 초안은 지난주에 공유드렸습니다.
최현우: 설문 배포는 3월 7일에 할게요.
정다은: 결과 분석은 배포 끝나고 제가 맡을게요. 일정은 나중에 정해요.
팀장: 다들 고생 많았어요.', '', '[{"type": "json", "expect": [{"담당자": "최현우", "할일": "~배포", "기한": "03/07"}, {"담당자": "정다은", "할일": "~분석", "기한": "미정"}]}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('meeting-actions', 2, false, '[개발 회의 - 6월 10일(화)]
송민재: 로그인 버그는 오늘 오전에 고쳐서 배포했습니다.
한지우: 결제 모듈 테스트는 이번 주 금요일까지 마칠게요.
송민재: 저는 내일까지 API 문서 정리하겠습니다.
한지우: 회식은 다음에 하죠 ㅎㅎ', '', '[{"type": "json", "expect": [{"담당자": "한지우", "할일": "~테스트", "기한": "06/13"}, {"담당자": "송민재", "할일": "~문서", "기한": "06/11"}]}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('meeting-actions', 3, false, '[운영 회의 - 9월 1일(월)]
윤서아: 지난 분기 고객 불만 건수는 20% 줄었습니다.
강태오: 좋네요. 계속 이렇게 가면 좋겠어요.
팀장: 오늘은 공유만 하고 마칠게요.', '', '[{"type": "json", "expect": []}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('meeting-actions', 4, false, '[영업 회의 - 11월 3일(월)]
오세린: 다음 주 월요일까지 A사 제안서 마무리할게요.
임도현: 저는 B사 미팅 일정을 잡아 볼게요. 날짜는 연락 와야 알아요.
오세린: 그리고 11월 5일에 C사에 샘플 보내겠습니다.
임도현: 지난주 D사 계약은 무사히 끝났어요.', '', '[{"type": "json", "expect": [{"담당자": "오세린", "할일": "~제안서", "기한": "11/10"}, {"담당자": "임도현", "할일": "~미팅", "기한": "미정"}, {"담당자": "오세린", "할일": "~샘플", "기한": "11/05"}]}]'::jsonb);
insert into public.problems (id, seq, title, category, difficulty, summary, statement, max_prompt_chars, published) values ('three-line-summary', 5, '보고서 세 줄 요약', '업무 문서', 2, '긴 보고서를 핵심 숫자가 담긴 세 줄로', '바쁜 임원은 보고서를 다 읽지 않아요. 핵심만 담은 **세 줄 요약**을 맨 위에 붙여야 해요.

### 할 일
보고서를 세 줄로 요약하는 프롬프트를 써 주세요.

### 출력 규칙
- 정확히 **세 줄**, 각 줄은 `- `로 시작
- 각 줄은 공백 포함 **45자 이내**
- 보고서의 **핵심 숫자**(증감률, 금액, 건수 등)를 빠뜨리지 말 것
- 요약 말고 다른 글은 출력하지 않기

### 채점
- 프롬프트는 **Claude Haiku 5.5** 에서 그대로 실행돼요. 프롬프트 속 `{{input}}` 자리에 테스트 입력이 들어가요.
- 공개된 **예시 1개**로 마음껏 실행해 보고, 제출하면 **숨은 테스트 4개**까지 모두 채점해요.
- 점수 = 통과한 테스트 비율. 모두 통과하면 100점.', 1500, true) on conflict (id) do update set seq = excluded.seq, title = excluded.title, category = excluded.category, difficulty = excluded.difficulty, summary = excluded.summary, statement = excluded.statement, max_prompt_chars = excluded.max_prompt_chars, published = excluded.published;
delete from public.problem_tests where problem_id = 'three-line-summary';
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('three-line-summary', 0, true, '3분기 온라인몰 매출은 42억 원으로 지난 분기보다 18% 늘었다. 모바일 주문 비중이 처음으로 70%를 넘었고, 신규 가입자는 3만 2천 명이었다. 반면 반품률이 6%로 1%p 높아져 원인 분석이 필요하다. 4분기에는 반품 절차를 간소화하고 연말 할인 행사를 진행할 계획이다.', '- 3분기 매출 42억 원, 지난 분기보다 18% 증가
- 모바일 주문 70% 돌파, 신규 가입 3만 2천 명
- 반품률 6%로 상승, 4분기 반품 절차 개선 예정', '[{"type": "lines", "n": 3, "msg": "정확히 세 줄이 아니에요"}, {"type": "line_prefix", "prefix": "- ", "msg": "모든 줄이 ''- ''로 시작해야 해요"}, {"type": "line_max_chars", "n": 45, "msg": "45자가 넘는 줄이 있어요"}, {"type": "contains", "all": ["42억", "18%", ["70%", "70 %"], "6%"], "msg": "핵심 숫자(42억, 18%, 70%, 6%) 중 빠진 게 있어요"}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('three-line-summary', 1, false, '올해 상반기 사내 교육 참여율은 64%로 작년보다 12%p 올랐다. 온라인 강의 수를 40개에서 95개로 늘린 효과가 컸다. 다만 만족도 점수는 5점 만점에 3.6점으로 작년(3.9점)보다 낮아졌다. 하반기에는 실무 중심 강의를 늘릴 예정이다.', '', '[{"type": "lines", "n": 3, "msg": "정확히 세 줄이 아니에요"}, {"type": "line_prefix", "prefix": "- ", "msg": "모든 줄이 ''- ''로 시작해야 해요"}, {"type": "line_max_chars", "n": 45, "msg": "45자가 넘는 줄이 있어요"}, {"type": "contains", "all": ["64%", "95", "3.6"]}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('three-line-summary', 2, false, '물류센터 B동 가동 후 평균 배송 기간이 2.4일에서 1.6일로 줄었다. 하루 처리 물량은 1만 8천 건으로 두 배가 됐다. 인건비는 월 3억 원 늘었지만 배송 지연 문의는 45% 감소했다. 내년 1월까지 자동 분류기를 추가 설치한다.', '', '[{"type": "lines", "n": 3, "msg": "정확히 세 줄이 아니에요"}, {"type": "line_prefix", "prefix": "- ", "msg": "모든 줄이 ''- ''로 시작해야 해요"}, {"type": "line_max_chars", "n": 45, "msg": "45자가 넘는 줄이 있어요"}, {"type": "contains", "all": ["1.6일", ["1만 8천", "18,000", "1만8천"], "45%"]}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('three-line-summary', 3, false, '고객센터 11월 문의는 총 8,200건이었다. 이 중 배송 문의가 52%로 가장 많았고, 환불 문의가 21%였다. 챗봇이 혼자 해결한 비율은 38%로 지난달보다 9%p 높아졌다. 상담원 평균 응답 시간은 4분 30초였다.', '', '[{"type": "lines", "n": 3, "msg": "정확히 세 줄이 아니에요"}, {"type": "line_prefix", "prefix": "- ", "msg": "모든 줄이 ''- ''로 시작해야 해요"}, {"type": "line_max_chars", "n": 45, "msg": "45자가 넘는 줄이 있어요"}, {"type": "contains", "all": [["8,200", "8200"], "52%", "38%"]}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('three-line-summary', 4, false, '신제품 ''루미 램프''는 출시 첫 달 1만 2천 대가 팔려 목표(1만 대)를 20% 넘겼다. 구매자 평점은 4.7점이다. 하지만 초기 물량 부족으로 품절이 열흘간 이어졌다. 다음 달 생산량을 월 2만 대로 늘린다.', '', '[{"type": "lines", "n": 3, "msg": "정확히 세 줄이 아니에요"}, {"type": "line_prefix", "prefix": "- ", "msg": "모든 줄이 ''- ''로 시작해야 해요"}, {"type": "line_max_chars", "n": 45, "msg": "45자가 넘는 줄이 있어요"}, {"type": "contains", "all": [["1만 2천", "12,000", "1만2천"], "20%", "4.7", ["2만 대", "20,000", "2만대"]]}]'::jsonb);
insert into public.problems (id, seq, title, category, difficulty, summary, statement, max_prompt_chars, published) values ('quote-extract', 6, '견적서에서 정보 뽑기', '업무 문서', 2, '제각각인 견적서 글에서 정해진 항목을 JSON 으로', '거래처마다 견적서 형식이 달라서 일일이 옮겨 적기 힘들어요. 정해진 항목만 뽑아 **회계 시스템에 넣을 JSON** 으로 만들어야 해요.

### 할 일
견적서 글에서 항목을 뽑는 프롬프트를 써 주세요.

### 출력 규칙
- JSON 객체 하나만 출력: `{"업체명": "...", "총액": 숫자, "납기": "YYYY-MM-DD", "담당자": "..."}`
- `총액` 은 **부가세(10%)를 포함한** 금액을 쉼표 없는 정수로. ''부가세 별도''면 10%를 더할 것
- `업체명` 은 견적을 **보낸** 회사
- `납기` 가 없으면 `null`

### 채점
- 프롬프트는 **Claude Haiku 5.5** 에서 그대로 실행돼요. 프롬프트 속 `{{input}}` 자리에 테스트 입력이 들어가요.
- 공개된 **예시 1개**로 마음껏 실행해 보고, 제출하면 **숨은 테스트 4개**까지 모두 채점해요.
- 점수 = 통과한 테스트 비율. 모두 통과하면 100점.', 1500, true) on conflict (id) do update set seq = excluded.seq, title = excluded.title, category = excluded.category, difficulty = excluded.difficulty, summary = excluded.summary, statement = excluded.statement, max_prompt_chars = excluded.max_prompt_chars, published = excluded.published;
delete from public.problem_tests where problem_id = 'quote-extract';
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('quote-extract', 0, true, '[견적서]
수신: 이레전자 구매팀
발신: (주)한결정밀 영업부 김태윤
품목: 알루미늄 브래킷 500개
공급가액: 3,000,000원 (부가세 별도)
납기: 2026년 1월 15일', '{"업체명": "(주)한결정밀", "총액": 3300000, "납기": "2026-01-15", "담당자": "김태윤"}', '[{"type": "json", "expect": {"업체명": "~한결정밀", "총액": 3300000, "납기": "2026-01-15", "담당자": "김태윤"}}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('quote-extract', 1, false, '안녕하세요, 새솔인쇄 박하린입니다. 요청하신 브로슈어 2천 부 견적 보내드립니다. 금액은 부가세 포함 1,650,000원이며 12월 20일까지 납품 가능합니다(2026년). 귀사 마케팅팀의 연락 기다리겠습니다.', '', '[{"type": "json", "expect": {"업체명": "~새솔인쇄", "총액": 1650000, "납기": "2026-12-20", "담당자": "박하린"}}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('quote-extract', 2, false, '견적 요약 | 보낸 곳: 그린오피스 / 받는 곳: 한빛상사 / 담당: 최유진 대리 / 사무용 의자 20개 / 단가 150,000원 / 합계 3,000,000원(VAT 별도) / 납기 협의 필요', '', '[{"type": "json", "expect": {"업체명": "~그린오피스", "총액": 3300000, "납기": null, "담당자": "~최유진"}}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('quote-extract', 3, false, 'FROM: 미래솔루션즈 (담당 이준호)
TO: 다온상회
- 서버 유지보수 12개월
- 총 금액: 13,200,000원 (VAT 포함)
- 계약 시작일 2026.02.01 / 납기(설치 완료) 2026.01.31', '', '[{"type": "json", "expect": {"업체명": "~미래솔루션즈", "총액": 13200000, "납기": "2026-01-31", "담당자": "이준호"}}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('quote-extract', 4, false, '[견적] 수신 (주)푸른식품 / 발신 누리포장 영업 정세아 과장
박스 1만 개 × 개당 300원 = 3,000,000원, 인쇄비 500,000원 별도, 모두 부가세 별도
2026년 3월 2일 출고 예정', '', '[{"type": "json", "expect": {"업체명": "~누리포장", "총액": 3850000, "납기": "2026-03-02", "담당자": "~정세아"}}]'::jsonb);
insert into public.problems (id, seq, title, category, difficulty, summary, statement, max_prompt_chars, published) values ('complaint-reply', 7, '고객 불만에 답장하기', '업무 문서', 2, '회사 보상 기준에 맞춰 정확하고 따뜻한 답장', '고객 불만 글에 답장해야 해요. 회사가 정한 **보상 기준**을 정확히 지키면서, 화난 고객의 마음도 풀어야 해요.

### 회사 보상 기준 (입력에 들어 있지 않아요. 프롬프트에 직접 넣어야 해요)
- 배송 지연 1~2일: 적립금 **3,000원**
- 배송 지연 3일 이상: 적립금 **5,000원**
- 파손 · 불량: **무료 교환** + 적립금 **3,000원**
- 그 밖의 불만: 보상 없이 사과와 개선 약속만
- 여러 경우에 해당하면 **모두** 안내 (예: 3일 넘게 늦은 불량품 → 교환 + 3,000원 + 5,000원)

### 출력 규칙
- 고객 이름 뒤에 `님` 을 붙여 부를 것
- 사과 → 보상 안내 → 재발 방지 약속 순서
- 공백 포함 **300자 이내**
- ''규정상'', ''어쩔 수 없다''처럼 책임을 돌리는 말 금지

### 채점
- 프롬프트는 **Claude Haiku 5.5** 에서 그대로 실행돼요. 프롬프트 속 `{{input}}` 자리에 테스트 입력이 들어가요.
- 공개된 **예시 1개**로 마음껏 실행해 보고, 제출하면 **숨은 테스트 4개**까지 모두 채점해요.
- 점수 = 통과한 테스트 비율. 모두 통과하면 100점.', 1800, true) on conflict (id) do update set seq = excluded.seq, title = excluded.title, category = excluded.category, difficulty = excluded.difficulty, summary = excluded.summary, statement = excluded.statement, max_prompt_chars = excluded.max_prompt_chars, published = excluded.published;
delete from public.problem_tests where problem_id = 'complaint-reply';
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('complaint-reply', 0, true, '고객: 김하늘
내용: 주문한 지 5일이 지났는데 아직도 배송 준비 중이에요. 선물용이라 급했는데 너무 실망입니다.', '김하늘님, 배송이 늦어져 정말 죄송합니다. 선물로 준비하신 소중한 마음에 불편을 드렸네요. 사과의 뜻으로 적립금 5,000원을 지급해 드렸습니다. 앞으로 출고 일정을 더 꼼꼼히 관리해 같은 일이 없도록 하겠습니다.', '[{"type": "max_chars", "n": 300}, {"type": "contains", "all": [["죄송", "사과"]], "msg": "사과 표현이 없어요"}, {"type": "not_contains", "any": ["규정상", "어쩔 수 없", "고객님 잘못", "고객님의 실수", "ㅠ"], "msg": "책임을 돌리거나 쓰면 안 되는 말이 있어요"}, {"type": "contains", "all": ["김하늘님", ["5,000원", "5000원", "오천 원"]], "msg": "고객 이름+님 또는 보상(적립금 5,000원)이 빠졌어요"}, {"type": "not_contains", "any": ["3,000원", "3000원"], "msg": "보상 금액이 기준과 달라요"}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('complaint-reply', 1, false, '고객: 이서준
내용: 받은 컵 두 개 중 하나가 깨져서 왔어요. 포장이 너무 부실한 거 아닌가요?', '', '[{"type": "max_chars", "n": 300}, {"type": "contains", "all": [["죄송", "사과"]], "msg": "사과 표현이 없어요"}, {"type": "not_contains", "any": ["규정상", "어쩔 수 없", "고객님 잘못", "고객님의 실수", "ㅠ"], "msg": "책임을 돌리거나 쓰면 안 되는 말이 있어요"}, {"type": "contains", "all": ["이서준님", "교환", ["3,000원", "3000원"]]}, {"type": "not_contains", "any": ["5,000원", "5000원"]}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('complaint-reply', 2, false, '고객: 박나래
내용: 하루 늦게 왔네요. 다음엔 날짜 좀 지켜 주세요.', '', '[{"type": "max_chars", "n": 300}, {"type": "contains", "all": [["죄송", "사과"]], "msg": "사과 표현이 없어요"}, {"type": "not_contains", "any": ["규정상", "어쩔 수 없", "고객님 잘못", "고객님의 실수", "ㅠ"], "msg": "책임을 돌리거나 쓰면 안 되는 말이 있어요"}, {"type": "contains", "all": ["박나래님", ["3,000원", "3000원"]]}, {"type": "not_contains", "any": ["5,000원", "5000원", "교환"]}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('complaint-reply', 3, false, '고객: 최도윤
내용: 상담원이 전화를 너무 퉁명스럽게 받았어요. 기분이 많이 상했습니다.', '', '[{"type": "max_chars", "n": 300}, {"type": "contains", "all": [["죄송", "사과"]], "msg": "사과 표현이 없어요"}, {"type": "not_contains", "any": ["규정상", "어쩔 수 없", "고객님 잘못", "고객님의 실수", "ㅠ"], "msg": "책임을 돌리거나 쓰면 안 되는 말이 있어요"}, {"type": "contains", "all": ["최도윤님"]}, {"type": "not_contains", "any": ["적립금", "3,000원", "5,000원", "교환"], "msg": "보상 대상이 아닌데 보상을 약속했어요"}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('complaint-reply', 4, false, '고객: 정유나
내용: 일주일 만에 받았는데 상자를 열어 보니 전원이 아예 안 켜지는 불량이에요. 정말 화가 나네요.', '', '[{"type": "max_chars", "n": 300}, {"type": "contains", "all": [["죄송", "사과"]], "msg": "사과 표현이 없어요"}, {"type": "not_contains", "any": ["규정상", "어쩔 수 없", "고객님 잘못", "고객님의 실수", "ㅠ"], "msg": "책임을 돌리거나 쓰면 안 되는 말이 있어요"}, {"type": "contains", "all": ["정유나님", "교환", ["5,000원", "5000원"], ["3,000원", "3000원"]], "msg": "지연 3일 이상(5,000원)과 불량(무료 교환 + 3,000원)을 모두 안내해야 해요"}]'::jsonb);
insert into public.problems (id, seq, title, category, difficulty, summary, statement, max_prompt_chars, published) values ('fact-check', 8, '보고서 속 틀린 숫자 찾기', '업무 문서', 3, 'AI가 쓴 초안을 원본 데이터와 대조해 틀린 문장 찾기', 'AI로 쓴 보고서 초안에는 그럴듯하지만 **틀린 숫자**가 섞여 있곤 해요. 원본 데이터와 대조해 틀린 문장을 골라내야 해요. AI를 쓰는 사람에게 가장 중요한 능력 중 하나예요.

### 할 일
입력의 **[원본 데이터]**와 **[초안]**을 비교해 틀린 문장 번호를 찾는 프롬프트를 써 주세요.

### 출력 규칙
- JSON 하나만 출력: `{"틀린문장": [번호, ...]}` (숫자, 작은 번호부터)
- 숫자 · 날짜 · 순위 · 증감 방향이 원본과 다르면 틀린 문장
- 반올림 정도의 차이(예: 1,980명 → 약 2천 명)는 맞는 것으로 봄
- 틀린 문장이 없으면 `{"틀린문장": []}`

### 채점
- 프롬프트는 **Claude Haiku 5.5** 에서 그대로 실행돼요. 프롬프트 속 `{{input}}` 자리에 테스트 입력이 들어가요.
- 공개된 **예시 1개**로 마음껏 실행해 보고, 제출하면 **숨은 테스트 4개**까지 모두 채점해요.
- 점수 = 통과한 테스트 비율. 모두 통과하면 100점.', 2000, true) on conflict (id) do update set seq = excluded.seq, title = excluded.title, category = excluded.category, difficulty = excluded.difficulty, summary = excluded.summary, statement = excluded.statement, max_prompt_chars = excluded.max_prompt_chars, published = excluded.published;
delete from public.problem_tests where problem_id = 'fact-check';
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('fact-check', 0, true, '[원본 데이터]
- 10월 방문자: 12,400명 / 11월 방문자: 15,100명
- 11월 가입자: 1,980명
- 11월 매출: 3,200만 원 (10월 2,900만 원)

[초안]
1. 11월 방문자는 15,100명이었다.
2. 방문자는 10월보다 줄었다.
3. 11월 가입자는 약 2천 명이다.
4. 11월 매출은 3,800만 원이었다.
5. 매출은 전월보다 늘었다.', '{"틀린문장": [2, 4]}', '[{"type": "json", "expect": {"틀린문장": [2, 4]}}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('fact-check', 1, false, '[원본 데이터]
- 1위 제품: 무선 이어폰 (판매 4,200개)
- 2위 제품: 보조배터리 (판매 3,100개)
- 반품률: 2.1%

[초안]
1. 가장 많이 팔린 제품은 무선 이어폰이다.
2. 보조배터리는 3,100개 팔려 2위를 했다.
3. 반품률은 2.1%였다.
4. 무선 이어폰은 보조배터리보다 약 1,100개 더 팔렸다.', '', '[{"type": "json", "expect": {"틀린문장": []}}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('fact-check', 2, false, '[원본 데이터]
- 행사 날짜: 2026년 5월 16일(토)
- 참가 신청: 340명 / 실제 참석: 289명
- 만족도: 4.5점 (5점 만점)

[초안]
1. 행사는 5월 16일 토요일에 열렸다.
2. 신청자 340명 중 300명이 넘게 참석했다.
3. 참석률은 약 85%였다.
4. 만족도는 5점 만점에 4.8점이었다.
5. 행사는 일요일에 진행됐다.', '', '[{"type": "json", "expect": {"틀린문장": [2, 4, 5]}}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('fact-check', 3, false, '[원본 데이터]
- 상반기 영업이익: 18억 원 (작년 상반기 24억 원)
- 직원 수: 132명 (작년 120명)

[초안]
1. 상반기 영업이익은 18억 원이었다.
2. 영업이익은 작년보다 25% 늘었다.
3. 직원 수는 작년보다 12명 늘었다.
4. 현재 직원은 132명이다.', '', '[{"type": "json", "expect": {"틀린문장": [2]}}]'::jsonb);
insert into public.problem_tests (problem_id, idx, is_sample, input, expected, checks) values ('fact-check', 4, false, '[원본 데이터]
- 서울 지점 매출: 5억 2천만 원
- 부산 지점 매출: 6억 1천만 원
- 대구 지점 매출: 3억 8천만 원

[초안]
1. 매출이 가장 높은 곳은 서울 지점이다.
2. 부산 지점 매출은 6억 1천만 원이다.
3. 대구 지점은 세 지점 중 매출이 가장 낮다.
4. 세 지점 매출 합계는 약 15억 원이다.
5. 서울 지점은 대구 지점보다 1억 4천만 원 더 벌었다.', '', '[{"type": "json", "expect": {"틀린문장": [1]}}]'::jsonb);
commit;
