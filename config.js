// Eleven Prompt 설정
// Supabase 대시보드 → Project Settings → API (또는 Data API) 에서 복사해 넣으세요.
//  - supabaseUrl : Project URL            (예: https://abcdefgh.supabase.co)
//  - supabaseKey : anon public 키 또는 publishable 키 (sb_publishable_... 로 시작)
// 이 두 값은 원래 공개되는 값이라 여기 적어도 괜찮아요. (데이터는 supabase/schema.sql 의 보안 규칙이 지켜요)
// 절대 넣으면 안 되는 것: service_role 키, secret 키 (sb_secret_...)
window.ELEVEN_CONFIG = {
  appName: 'Eleven Prompt',
  // AI 채점 하드 모드 (supabase/prompt.sql · grade 함수 · Anthropic API 키가 준비되면 true)
  aiProblems: false,
  supabaseUrl: 'https://xxdrpdsymuiobrlhwmis.supabase.co',
  supabaseKey: 'sb_publishable_AUHmjDGn0Y6Qehvzt1UoyQ_Pep8Dwzx'
};
