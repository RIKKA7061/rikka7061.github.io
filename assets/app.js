// Eleven Prompt : 프롬프트 조립 퍼즐 게임
// - 로그인 없이 '게스트'로 들어와 플레이어 이름만 정하면 시작 (Supabase 익명 로그인)
// - 블록 판정 · 별 · 랭킹은 서버 함수(run_stage)가 해서 조작 불가. 별 1개 = 100 PP, PP 로 티어
// - 하드 모드(AI 채점)는 config.js 의 aiProblems: true 일 때만
// 데이터베이스: supabase/schema.sql(프로필) → supabase/game.sql → supabase/stages.sql (하드 모드는 prompt.sql · problems.sql)
(() => {
  'use strict';

  const cfg = window.ELEVEN_CONFIG || {};
  const APP = cfg.appName || 'Eleven Prompt';
  const $app = document.getElementById('app');
  const finePointer = matchMedia('(pointer: fine)').matches;
  const wide = () => matchMedia('(min-width: 860px)').matches;
  const NOTE_URL = '/BibleNote/'; // 자동화 노트 (별도 저장소 RIKKA7061/BibleNote). 지금은 숨김: config.js showNote: true 로 다시 보이기
  const YT_URL = 'https://www.youtube.com/@eleven_official';
  const credit = () => `<a class="credit" href="${YT_URL}" target="_blank" rel="noopener">by 일레븐 <span>▶ YouTube</span></a>`;

  // ---------- 작은 도우미 ----------
  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const $ = (sel, root = document) => root.querySelector(sel);
  function linkify(text) {
    return esc(text).replace(/(https?:\/\/[^\s<]+[^\s<.,!?)'"])/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
  }
  function color(id) { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return `hsl(${h % 360} 55% 58%)`; }
  function avatar(p, cls = '') {
    const name = (p && p.name) || '?';
    const inner = p && p.avatar_url ? `<img src="${esc(p.avatar_url)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : esc([...name][0]);
    return `<span class="av ${cls}" style="--c:${color(p ? p.id : name)}" aria-hidden="true">${inner}</span>`;
  }
  const time = ts => new Date(ts).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
  function listTime(ts) {
    const d = new Date(ts), now = new Date();
    const day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const diff = (day(now) - day(d)) / 864e5;
    if (diff === 0) return time(ts);
    if (diff === 1) return '어제';
    if (d.getFullYear() === now.getFullYear()) return `${d.getMonth() + 1}월 ${d.getDate()}일`;
    return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`;
  }
  const dayLabel = ts => new Date(ts).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });
  const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
  let toastT;
  function toast(msg) {
    let t = $('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2400);
  }
  function errText(e) {
    const m = (e && (e.message || e.error_description)) || String(e);
    if (/Invalid login credentials/i.test(m)) return '이메일이나 비밀번호가 맞지 않아요';
    if (/already registered|already exists/i.test(m)) return '이미 가입된 이메일이에요. 로그인해 주세요';
    if (/Email not confirmed/i.test(m)) return '메일함에서 인증 링크를 먼저 눌러 주세요';
    if (/Password should be at least/i.test(m)) return '비밀번호는 6자 이상이어야 해요';
    if (/rate limit|too many/i.test(m)) return '잠시 후에 다시 해 주세요 (요청이 너무 많아요)';
    if (/duplicate key.*handle|profiles_handle_key/i.test(m)) return '이미 쓰는 아이디예요';
    if (/Failed to fetch|NetworkError|network/i.test(m)) return '인터넷 연결을 확인해 주세요';
    if (/JWT|not authenticated|로그인/i.test(m)) return '다시 로그인해 주세요';
    return m;
  }

  const ICON = {
    friends: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="4"/><path d="M2 21c0-3.9 3.1-7 7-7s7 3.1 7 7"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c2.4.8 4 3.2 4 6"/></svg>',
    chats: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
    addFriend: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10" cy="8" r="4"/><path d="M3 21c0-3.9 3.1-7 7-7 1.6 0 3 .5 4.2 1.4M19 14v6M16 17h6"/></svg>',
    compose: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z"/><path d="M12 8v8M8 12h8"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3.4 20.4 21 12 3.4 3.6l.1 6.5L15 12 3.5 13.9z"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    self: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16v12H8l-4 4z"/><path d="M8 9h8M8 12h5"/></svg>',
    unfriend: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10" cy="8" r="4"/><path d="M3 21c0-3.9 3.1-7 7-7 1.6 0 3 .5 4.2 1.4M16 17h6"/></svg>',
    game: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h4V6a2 2 0 1 1 4 0v2h4v4h-2a2 2 0 1 0 0 4h2v4H4v-4h2a2 2 0 1 0 0-4H4z"/></svg>',
    problems: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
    rank: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/></svg>',
    search: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>'
  };

  ICON.me = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8"/></svg>';

  // ---------- 상태 ----------
  let sb = null, me = null;
  const S = {
    tab: 'game', rankMode: 'game',
    stages: [], gprog: new Map(), gstats: new Map(), gboard: [], gboardLoaded: false, stage: null,
    problems: [], progress: new Map(), stats: new Map(), board: [], boardLoaded: false, prob: null, running: false,
    room: null, msgs: [],  // (하드 모드 코드와 같이 쓰는 빈 칸)
    visits: null           // { today, total }
  };
  // 방문자 번호: 브라우저마다 하나 (로그인과 상관없이 셈)
  function visitorId() {
    try { let v = localStorage.getItem('ep-visitor'); if (!v) { v = crypto.randomUUID(); localStorage.setItem('ep-visitor', v); } return v; }
    catch (_) { return crypto.randomUUID(); }
  }
  async function trackVisit() {
    const { data } = await sb.rpc('track_visit', { v: visitorId() });
    if (data) { S.visits = data; document.querySelectorAll('[data-visits]').forEach(el => { el.innerHTML = visitsHtml(); }); }
  }
  const visitsHtml = () => S.visits ? `👀 오늘 <b>${S.visits.today.toLocaleString()}</b>명 · 누적 <b>${S.visits.total.toLocaleString()}</b>명` : '';
  const footer = () => `<div class="foot"><span class="visits" data-visits>${visitsHtml()}</span>${credit()}</div>`;

  // =====================================================
  //  티어 (롤처럼): 아이언 ~ 다이아몬드는 IV → I, 마스터 · 그랜드마스터 · 챌린저는 단계 없음
  //  점수(PP) = 별 × 100. 챌린저는 그랜드마스터 점수 이상 + 랭킹 3위 안
  //  스테이지를 늘리면 아래 기준(min)을 다시 맞추면 된다
  // =====================================================
  const STAR_PTS = 100, DIV = 75;
  const TIERS = [
    { key: 'iron', name: '아이언', short: 'I', min: 0, color: '#7b8088' },
    { key: 'bronze', name: '브론즈', short: 'B', min: 300, color: '#b0713a' },
    { key: 'silver', name: '실버', short: 'S', min: 600, color: '#94a6b8' },
    { key: 'gold', name: '골드', short: 'G', min: 900, color: '#e0ab2e' },
    { key: 'platinum', name: '플래티넘', short: 'P', min: 1200, color: '#2fb5a3' },
    { key: 'diamond', name: '다이아몬드', short: 'D', min: 1500, color: '#5b8def' },
    { key: 'master', name: '마스터', short: 'M', min: 1800, color: '#a855f7', top: true },
    { key: 'grandmaster', name: '그랜드마스터', short: 'GM', min: 2100, color: '#e5484d', top: true },
    { key: 'challenger', name: '챌린저', short: 'C', min: 2100, color: '#f2b51d', top: true }
  ];
  const ROMAN = ['I', 'II', 'III', 'IV'];
  function tierOf(points, rank) {
    const base = TIERS.filter(t => t.key !== 'challenger');
    let i = base.length - 1; while (i > 0 && points < base[i].min) i--;
    let t = base[i];
    if (t.key === 'grandmaster' && rank >= 0 && rank < 3) t = TIERS[TIERS.length - 1];
    const res = { ...t, points, from: t.min, next: null, nextLabel: '' };
    if (!t.top) {
      const step = Math.min(3, Math.floor((points - t.min) / DIV));   // 0..3
      res.div = ROMAN[3 - step]; res.label = `${t.name} ${res.div}`;
      res.from = t.min + step * DIV;
      if (step < 3) { res.next = res.from + DIV; res.nextLabel = `${t.name} ${ROMAN[2 - step]}`; }
      else { const n = base[i + 1]; res.next = n.min; res.nextLabel = n.top ? n.name : `${n.name} IV`; }
    } else {
      res.label = t.name;
      if (t.key === 'master') { res.next = TIERS[7].min; res.nextLabel = TIERS[7].name; }
    }
    return res;
  }
  const tierBadge = (t, size = '') => `<span class="tier ${size} t-${t.key}" style="--tc:${t.color}" title="${esc(t.label)}" aria-label="${esc(t.label)}"><b>${t.short}</b>${t.div ? `<i>${t.div}</i>` : ''}</span>`;
  const tagOf = h => '#' + String(h || '').slice(-4).toUpperCase();

  // =====================================================
  //  시작: 게스트 → 이름 정하기
  // =====================================================
  async function boot() {
    if (!cfg.supabaseUrl || !cfg.supabaseKey) return renderFatal('config.js 에 Supabase 주소와 키를 넣어 주세요.');
    if (!window.supabase || !window.supabase.createClient) return renderFatal('서버 연결 도구를 불러오지 못했어요. 새로고침해 주세요.');
    sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true } });
    trackVisit();
    try {
      const { data } = await sb.auth.getSession();
      const user = data.session && data.session.user;
      if (!user) return renderWelcome();
      const { data: prof, error } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
      if (error) throw error;
      if (!prof) return renderWelcome();
      me = prof; startApp();
    } catch (e) { renderFatal(errText(e)); }
  }
  function renderFatal(msg) {
    $app.innerHTML = `<div class="center-page"><div class="card"><div class="brand"><img src="assets/logo.svg" alt=""><h1>${esc(APP)}</h1></div>
      <p class="msg-box bad">${esc(msg)}</p><button class="btn block" onclick="location.reload()">새로고침</button></div></div>`;
  }
  const genHandle = () => 'g' + Array.from(crypto.getRandomValues(new Uint8Array(9)), b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
  function renderWelcome() {
    $app.innerHTML = `<div class="center-page welcome"><form class="card" id="nameForm" novalidate>
      <div class="brand"><div class="hero-blocks" aria-hidden="true"><span class="blk c-input">📄 문서</span><span class="blk c-task">할 일</span><span class="blk c-format">형식</span></div>
        <h1>${esc(APP)}</h1><p>프롬프트 블록을 조립해 AI를 움직이는 퍼즐 게임</p></div>
      <p class="msg-box bad" id="nameErr" hidden></p>
      <div class="field"><label for="pname">플레이어 이름</label><input id="pname" maxlength="12" autocomplete="nickname" placeholder="랭킹에 보일 이름 (12자까지)"><span class="hint">가입 없이 바로 시작해요. 이름은 나중에 바꿀 수 있어요.</span></div>
      <button class="btn primary block big" type="submit">게임 시작 ▶</button>
      ${cfg.showNote ? `<a class="side-link" href="${NOTE_URL}" target="_blank" rel="noopener">📖 자동화 노트 바로가기 ↗</a>` : ''}
      ${footer()}
    </form></div>`;
    const f = $('#nameForm'), err = $('#nameErr'), input = $('#pname');
    f.onsubmit = async e => {
      e.preventDefault();
      const name = input.value.replace(/\s+/g, ' ').trim();
      const fail = m => { err.textContent = m; err.hidden = false; btn.disabled = false; btn.textContent = '게임 시작 ▶'; };
      const btn = f.querySelector('[type=submit]');
      if (!name) return fail('이름을 적어 주세요');
      btn.disabled = true; btn.textContent = '준비 중…';
      try {
        let { data: s } = await sb.auth.getSession();
        let user = s.session && s.session.user;
        if (!user) {
          const { data, error } = await sb.auth.signInAnonymously();
          if (error) throw error;
          user = data.user;
        }
        let prof = null, lastErr = null;
        for (let i = 0; i < 3 && !prof; i++) { // 아이디(태그용)가 겹치면 다시
          const { data, error } = await sb.from('profiles').insert({ id: user.id, handle: genHandle(), name }).select().single();
          if (!error) prof = data; else lastErr = error;
          if (error && /profiles_pkey/.test(error.message)) { const r = await sb.from('profiles').select('*').eq('id', user.id).single(); prof = r.data; }
        }
        if (!prof) throw lastErr;
        me = prof; startApp();
        toast(`환영해요, ${name}님! 첫 스테이지부터 도전해 보세요`);
      } catch (e2) {
        const m = errText(e2);
        fail(/anonymous/i.test(m) ? '지금은 게스트로 들어갈 수 없어요 (운영자: Supabase 에서 익명 로그인을 켜 주세요)' : m);
      }
    };
    setTimeout(() => input.focus(), 30);
  }

  // =====================================================
  //  메인 화면: 게임 · (하드 모드) · 랭킹 · 내 정보
  // =====================================================
  function startApp() {
    const tabs = [['game', ICON.game, '게임']].concat(cfg.aiProblems ? [['problems', ICON.problems, '하드 모드']] : [], [['rank', ICON.rank, '랭킹'], ['me', ICON.me, '내 정보']]);
    $app.innerHTML = `<div class="shell">
      <nav class="tabbar" style="--tabs:${tabs.length}" aria-label="메뉴">
        <div class="logo"><img src="assets/logo.svg" alt="${esc(APP)}"></div>
        ${tabs.map(([k, ic, l]) => `<button type="button" data-tab="${k}">${ic}<span>${l}</span></button>`).join('')}
      </nav>
      <section class="side"><div class="top" id="top"></div><div class="list" id="list"></div></section>
      <section class="room" id="room"></section>
    </div>`;
    renderRoomEmpty();
    route();
    Promise.all([loadGame(), loadGameBoard(), cfg.aiProblems ? loadProblems() : null]).then(() => { renderSide(); });
  }

  // ---------- 주소(#)로 화면 고르기 ----------
  function route() {
    const h = location.hash;
    const sm = h.match(/^#\/s\/([a-z0-9-]{2,40})$/);
    if (sm) { if (!S.stage || S.stage.id !== sm[1]) openStage(sm[1]); return; }
    const pm = cfg.aiProblems && h.match(/^#\/p\/([a-z0-9-]{2,40})$/);
    if (pm) { if (!S.prob || S.prob.id !== pm[1]) openProblem(pm[1]); return; }
    const tab = (h.match(/^#\/(game|problems|rank|me)$/) || [])[1];
    if ((S.prob || S.stage) && !wide()) closeRoom(true);
    if (tab && (tab !== 'problems' || cfg.aiProblems)) S.tab = tab;
    renderSide();
  }
  addEventListener('hashchange', () => { if (me) route(); });
  let navigated = false; // 앱 안에서 화면을 옮긴 적이 있는지 (뒤로가기 처리용)
  const go = hash => { navigated = true; if (location.hash !== hash) location.hash = hash; else route(); };

  function renderSide() {
    if (!me || !$('#list')) return;
    document.querySelectorAll('.tabbar [data-tab]').forEach(b => { if (b.dataset.tab === S.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    const top = $('#top'), list = $('#list');
    if (S.tab === 'game') return renderGameMap(top, list);
    if (S.tab === 'problems') return renderProblemList(top, list);
    if (S.tab === 'rank') return S.rankMode === 'hard' && cfg.aiProblems ? renderRank(top, list) : renderGameRank(top, list);
    renderMe(top, list);
  }

  function renderMe(top, list) {
    top.innerHTML = '<h2>내 정보</h2>';
    list.innerHTML = `<div class="me-head"><span class="me-name">${esc(me.name)}<small class="tag">${tagOf(me.handle)}</small></span><button class="btn sm" data-act="rename">이름 바꾸기</button></div>
      ${tierCard()}${gameStatCard()}
      <div class="sec">티어 안내 · 별 1개 = 100 PP</div>
      <div class="tier-ladder">${TIERS.map(t => `<div>${tierBadge({ ...t, label: t.name }, 'sm')}<span>${t.name}</span><small>${t.key === 'challenger' ? '랭킹 3위 안' : t.min.toLocaleString() + ' PP~'}</small></div>`).join('')}</div>
      ${cfg.showNote ? `<div class="sec">다른 서비스</div>
      <a class="row" href="${NOTE_URL}" target="_blank" rel="noopener"><span class="av sm" style="--c:#4b7bd6">📖</span><span class="txt"><span class="nm">자동화 노트 ↗</span><span class="sub">구절·용어를 쓰면 뜻이 자동으로 들어가는 노트</span></span></a>` : ''}
      <div class="sec">게스트 계정</div>
      <p class="guest-note">게스트 기록은 <b>이 브라우저</b>에 묶여 있어요. 브라우저 데이터를 지우거나 기기를 바꾸면 기록을 다시 볼 수 없어요.</p>
      <button class="row" data-act="restart"><span class="av sm" style="--c:#8a8299">↺</span><span class="txt"><span class="nm">새 게스트로 처음부터</span><span class="sub">지금 기록은 랭킹에 남고, 새 이름으로 다시 시작해요</span></span></button>
      ${footer()}`;
  }
  function rename() {
    sheet(`${head('이름 바꾸기')}<form id="renameForm" novalidate><div class="field"><label for="newName">플레이어 이름</label><input id="newName" maxlength="12" value="${esc(me.name)}"></div>
      <p class="msg-box bad" id="rnErr" hidden></p><button class="btn primary block" type="submit">저장</button></form>`, w => {
      w.querySelector('#renameForm').onsubmit = async e => {
        e.preventDefault();
        const name = w.querySelector('#newName').value.replace(/\s+/g, ' ').trim(), err = w.querySelector('#rnErr');
        if (!name) { err.textContent = '이름을 적어 주세요'; err.hidden = false; return; }
        const { data, error } = await sb.from('profiles').update({ name }).eq('id', me.id).select().single();
        if (error) { err.textContent = errText(error); err.hidden = false; return; }
        me = data; S.gboardLoaded = false; closeSheet(); toast('이름을 바꿨어요'); loadGameBoard().then(renderSide); renderSide();
      };
    });
  }

  // ---------- 오른쪽 칸 (스테이지 · 하드 모드 문제) ----------
  function renderRoomEmpty() {
    const r = $('#room'); if (!r) return;
    r.classList.remove('open', 'pane-problem', 'pane-stage');
    r.innerHTML = `<div class="room-empty"><div><img src="assets/logo.svg" alt=""><p>왼쪽에서 스테이지를 골라 보세요</p></div></div>`;
  }
  function closeRoom(fromRoute) {
    S.prob = null; S.stage = null;
    renderRoomEmpty();
    if (!fromRoute && /^#\/(p|s)\//.test(location.hash)) {
      if (navigated) history.back(); else history.replaceState(null, '', '#/' + S.tab);
    }
    renderSide();
  }

  // ---------- 아래에서 올라오는 창 ----------
  function sheet(html, onReady) {
    closeSheet();
    const w = document.createElement('div');
    w.className = 'sheet-wrap';
    w.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
    w.addEventListener('click', e => { if (e.target === w || e.target.closest('[data-act="close-sheet"]')) closeSheet(); });
    document.body.appendChild(w);
    onReady && onReady(w);
    const f = w.querySelector('input, button.btn'); f && setTimeout(() => f.focus(), 40);
  }
  function closeSheet() { const w = $('.sheet-wrap'); if (w) w.remove(); }
  addEventListener('keydown', e => { if (e.key === 'Escape') { if ($('.sheet-wrap')) closeSheet(); else if ((S.prob || S.stage) && !wide()) closeRoom(); } });
  const head = title => `<div class="sheet-head"><h3>${esc(title)}</h3><button class="icon-btn" data-act="close-sheet" aria-label="닫기">${ICON.close}</button></div>`;
  // =====================================================
  //  게임: 프롬프트 조립 퍼즐 (AI API 없이, 결과는 서버가 미리 써 둔 것)
  // =====================================================
  const CATS = { role: '역할', task: '할 일', format: '출력 형식', rule: '조건', data: '자료', input: '문서' };
  const CAT_ORDER = ['input', 'task', 'role', 'format', 'rule', 'data'];
  async function loadGame() {
    const [st, pg, ss] = await Promise.all([sb.rpc('game_stage_list'), sb.rpc('my_game_progress'), sb.rpc('game_stage_stats')]);
    if (st.error) { toast(errText(st.error) + ' (supabase/game.sql 을 실행했는지 확인해 주세요)'); return; }
    S.stages = st.data || []; S.gameLoaded = true;
    S.gprog = new Map((pg.data || []).map(r => [r.stage_id, r]));
    S.gstats = new Map((ss.data || []).map(r => [r.stage_id, r]));
  }
  async function loadGameBoard() {
    const { data, error } = await sb.rpc('game_leaderboard', { lim: 100 });
    S.gboardLoaded = true;
    if (error) { toast(errText(error)); return; }
    S.gboard = data || [];
  }
  const stars = n => '★'.repeat(n) + '☆'.repeat(3 - n);
  function unlocked(st) {
    const prev = S.stages.filter(x => x.world === st.world && x.seq < st.seq).pop();
    return !prev || ((S.gprog.get(prev.id) || {}).stars || 0) > 0;
  }
  function gameTotals() {
    let st = 0, cleared = 0;
    S.gprog.forEach(r => { st += r.stars; if (r.stars > 0) cleared++; });
    return { stars: st, cleared, max: S.stages.length * 3, count: S.stages.length };
  }
  function myRank() { return S.gboard.findIndex(r => r.user_id === me.id); }
  function gameStatCard() {
    if (!S.gameLoaded) return '';
    const t = gameTotals(), rank = myRank();
    return `<div class="stat-card"><div><b>★ ${t.stars}</b><span>별 / ${t.max}</span></div><div><b>${t.cleared}</b><span>깬 스테이지 / ${t.count}</span></div><div><b>${rank >= 0 ? rank + 1 + '위' : '-'}</b><span>랭킹</span></div></div>`;
  }
  // 내 티어 카드 (점수 · 다음 단계까지)
  function tierCard() {
    if (!S.gameLoaded) return '<div class="tier-card loading"><span class="dim">기록을 불러오는 중…</span></div>';
    const t = gameTotals(), tier = tierOf(t.stars * STAR_PTS, myRank());
    const pct = tier.next ? Math.round((tier.points - tier.from) / (tier.next - tier.from) * 100) : 100;
    return `<div class="tier-card" style="--tc:${tier.color}">${tierBadge(tier, 'xl')}
      <div class="tc-txt"><span class="tc-name">${esc(tier.label)}</span><b>${tier.points.toLocaleString()} PP</b>
      <div class="tc-bar"><i style="width:${pct}%"></i></div>
      <small>${tier.next ? `${esc(tier.nextLabel)}까지 ${(tier.next - tier.points).toLocaleString()} PP` : tier.key === 'challenger' ? '최고 티어예요! 👑' : '랭킹 3위 안에 들면 챌린저'}</small></div></div>`;
  }

  function renderGameMap(top, list) {
    const t = gameTotals();
    top.innerHTML = `<h2>프롬프트 퍼즐</h2>${!S.gameLoaded ? '' : tierBadge(tierOf(t.stars * STAR_PTS, myRank()), 'sm')}<span class="chip">★ ${t.stars} / ${t.max}</span>`;
    if (!S.stages.length) { list.innerHTML = '<div class="empty"><b>🧩</b>스테이지를 불러오는 중이에요…</div>'; return; }
    const worlds = [...new Map(S.stages.map(s => [s.world, s.world_name])).entries()];
    const firstOpen = S.stages.find(s => unlocked(s) && !((S.gprog.get(s.id) || {}).stars > 0));
    list.innerHTML = `<div class="howto"><b>🧩 이렇게 해요</b> 신입 <b>김인턴</b>이 되어 회사 일을 AI에게 시켜 보세요. 상사의 부탁을 듣고 <b>블록</b>으로 프롬프트를 조립한 뒤 <b>▶ 실행</b>! 모르면 <b>선배에게 물어보세요</b>.
        <span>★ 성공 · ★ 블록 수 기준 이하 · ★ 3번 안에 성공</span></div>` +
      worlds.map(([w, name]) => `<div class="world"><div class="world-head"><span>WORLD ${w}</span><b>🏘 ${esc(name)}</b></div><div class="path">` +
        S.stages.filter(s => s.world === w).map((s, i) => {
          const g = S.gprog.get(s.id), open = unlocked(s), st = g ? g.stars : 0, cur = firstOpen && firstOpen.id === s.id;
          return `<button class="node${open ? '' : ' lock'}${st ? ' done' : ''}${cur ? ' cur' : ''}${S.stage && S.stage.id === s.id ? ' on' : ''}" style="--x:${[0, 1, 2, 1][i % 4]}" data-act="${open ? 'stage' : 'locked'}" data-id="${s.id}">
            <span class="dot">${open ? `${w}-${s.seq}` : '🔒'}</span>
            <span class="ninfo"><b>${esc(s.title)}</b><span class="nst">${st ? stars(st) : cur ? '▶ 도전!' : open ? '도전 가능' : '잠김'}</span></span></button>`;
        }).join('') + '</div></div>').join('') + footer();
  }

  function renderGameRank(top, list) {
    top.innerHTML = `<h2>랭킹</h2><button class="icon-btn" data-act="refresh-grank" aria-label="새로고침" title="새로고침">↻</button>`;
    const seg = cfg.aiProblems ? `<div class="seg mini"><button aria-selected="true" data-act="rank-mode" data-id="game">게임</button><button aria-selected="false" data-act="rank-mode" data-id="hard">하드 모드</button></div>` : '';
    if (!S.gboardLoaded) { list.innerHTML = seg + '<div class="empty">랭킹을 불러오는 중…</div>'; loadGameBoard().then(() => { if (S.tab === 'rank') renderSide(); }); return; }
    if (!S.gboard.length) { list.innerHTML = seg + tierCard() + '<div class="empty"><b>🏆</b>아직 랭킹이 없어요.<br>첫 스테이지를 깨고 1위에 올라 보세요!</div>'; return; }
    const medal = i => ['🥇', '🥈', '🥉'][i] || `<span class="rnum">${i + 1}</span>`;
    list.innerHTML = seg + tierCard() + '<div class="sec">점수(PP) 순 · 같으면 적은 블록으로 깬 사람이 위 · 별 1개 = 100 PP</div>' + S.gboard.map((r, i) => {
      const tier = tierOf(r.stars * STAR_PTS, i);
      return `<div class="row rank-row${r.user_id === me.id ? ' on' : ''}"><span class="medal">${medal(i)}</span>${tierBadge(tier)}
        <span class="txt"><span class="nm">${esc(r.name)}<small class="tag">${tagOf(r.handle)}</small>${r.user_id === me.id ? ' <small>(나)</small>' : ''}</span><span class="sub">${esc(tier.label)} · ${r.cleared}스테이지 · 블록 ${r.blocks}개</span></span>
        <span class="meta"><b class="pts">${(r.stars * STAR_PTS).toLocaleString()}</b><span>PP</span></span></div>`;
    }).join('');
  }

  // ----- 스테이지 화면 -----
  const blocksKey = id => 'eg-blocks-' + (me ? me.id : '') + '-' + id;
  const inlineMd = t => esc(t).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');
  function openStage(id) {
    const st = S.stages.find(x => x.id === id);
    if (!st) { if (!S.stages.length) { loadGame().then(() => { if (S.stages.some(x => x.id === id)) openStage(id); else toast('없는 스테이지예요'); }); } else toast('없는 스테이지예요'); return; }
    if (!unlocked(st)) { toast('앞 스테이지를 먼저 깨 주세요 🔒'); history.replaceState(null, '', '#/game'); return; }
    S.room = null; S.msgs = []; S.prob = null;
    let saved = []; try { saved = JSON.parse(localStorage.getItem(blocksKey(id)) || '[]'); } catch (_) {}
    const ids = st.palette.map(b => b.id);
    let asked = 0; try { asked = +localStorage.getItem(hintsKey(id)) || 0; } catch (_) {}
    S.stage = { id, data: st, blocks: saved.filter(b => ids.includes(b)), asked: Math.min(asked, (st.hints || []).length) };
    const g = S.gprog.get(id);
    const r = $('#room');
    r.classList.remove('pane-problem'); r.classList.add('open', 'pane-stage');
    const pal = CAT_ORDER.filter(c => st.palette.some(b => b.cat === c)).map(c =>
      `<div class="pgroup"><span class="pcat c-${c}">${CATS[c]}</span>${st.palette.filter(b => b.cat === c).map(b => blockHtml(b, false)).join('')}</div>`).join('');
    r.innerHTML = `<div class="room-top"><button class="icon-btn back" data-act="close-room" aria-label="뒤로">${ICON.back}</button>
        <div class="ptitle"><b>${st.world}-${st.seq} ${esc(st.title)}</b><small>${g && g.stars ? `<span class="stars">${stars(g.stars)}</span> 최고 기록 · 블록 ${g.best_blocks}개` : '기준 블록 ' + st.par + '개'}</small></div></div>
      <div class="sv" id="sv">
        <section class="story" id="story">${storyHtml(st)}</section>
        <details class="doc"><summary>📄 ${esc(st.doc_title)} 보기 <small>(AI에게 넘겨줄 문서)</small></summary><pre>${esc(st.doc)}</pre></details>
        <div class="bench">
          <section class="palette"><h4>블록 <small>눌러서 넣거나 끌어다 놓기</small></h4><div id="pal">${pal}</div></section>
          <section class="scriptbox"><h4>내 프롬프트 <span class="cnt" id="bcount"></span></h4>
            <div class="script" id="script"></div>
            <details class="preview"><summary>완성된 프롬프트 글로 보기</summary><pre id="ptxt"></pre></details>
          </section>
        </div>
      </div>
      <div class="runbar"><button class="btn" data-act="g-clear">비우기</button><button class="btn primary" data-act="g-run" id="gRun">▶ 실행</button></div>`;
    if (location.hash !== '#/s/' + id) { history.pushState(null, '', '#/s/' + id); navigated = true; }
    if (S.tab !== 'game' && !wide()) S.tab = 'game';
    renderSide();
    renderScript();
  }
  // ----- 이야기: 상사가 일을 맡기고, 모르면 선배에게 묻는다 -----
  const hintsKey = id => 'eg-hints-' + (me ? me.id : '') + '-' + id;
  const SENIOR = '박 선배';
  const faceOf = who => who === '나' ? '🙋' : who === SENIOR ? '🧑‍💼' : /부장|본부장|팀장|과장|파트장/.test(who) ? '👔' : '🧑‍💻';
  const bubble = (who, text, cls = '') => `<div class="say ${who === '나' ? 'me' : ''} ${cls}"><span class="face" aria-hidden="true">${faceOf(who)}</span>
    <div class="say-body"><span class="who">${esc(who === '나' ? (me ? me.name : '나') : who)}</span><p>${inlineMd(text)}</p></div></div>`;
  function storyHtml(st) {
    const hints = st.hints || [], asked = S.stage ? S.stage.asked : 0;
    let html = (st.story || []).map(l => bubble(l.who, l.text)).join('');
    html += `<div class="mission"><span>📌 할 일</span>${inlineMd(st.brief)}</div>`;
    for (let i = 0; i < asked; i++) {
      html += bubble('나', i === 0 ? '이거 잘 모르겠습니다. 알려 주시면 정말 감사하겠습니다.' : '죄송한데… 하나만 더 여쭤봐도 될까요?', 'ask');
      html += bubble(SENIOR, (i === 0 ? '처음이니까 알려 드릴게요. ' : i === hints.length - 1 ? '이게 마지막 힌트예요! ' : '그럼요. ') + hints[i], 'hint');
    }
    if (hints.length) html += asked < hints.length
      ? `<button class="ask-btn" data-act="g-hint">🙋 ${SENIOR}에게 물어보기 <small>힌트 ${asked}/${hints.length}</small></button>`
      : `<p class="ask-done">💡 힌트를 모두 들었어요. 이제 블록을 조립해 보세요!</p>`;
    return html;
  }
  function askHint() {
    const st = S.stage && S.stage.data; if (!st || S.stage.asked >= (st.hints || []).length) return;
    S.stage.asked++;
    try { localStorage.setItem(hintsKey(st.id), S.stage.asked); } catch (_) {}
    const box = $('#story'); box.innerHTML = storyHtml(st);
    const all = box.querySelectorAll('.say.hint'), last = all[all.length - 1]; if (last) last.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function blockHtml(b, inScript) {
    return `<div class="blk c-${b.cat}" data-bid="${esc(b.id)}" ${inScript ? '' : 'role="button" tabindex="0"'} aria-label="${esc(CATS[b.cat] + ': ' + b.text)}">
      <span class="bt">${esc(b.text)}</span>${inScript ? `<button class="bx" data-act="g-remove" data-id="${esc(b.id)}" aria-label="빼기">✕</button>` : ''}</div>`;
  }
  function setBlocks(list) {
    if (!S.stage) return;
    S.stage.blocks = list;
    try { localStorage.setItem(blocksKey(S.stage.id), JSON.stringify(list)); } catch (_) {}
    renderScript();
  }
  function renderScript() {
    const st = S.stage && S.stage.data; if (!st) return;
    const byId = Object.fromEntries(st.palette.map(b => [b.id, b]));
    const used = new Set(S.stage.blocks);
    $('#script').innerHTML = `<div class="hat">🤖 AI에게 시키기</div>` +
      (S.stage.blocks.length ? S.stage.blocks.map(id => blockHtml(byId[id], true)).join('') : '<div class="drop-hint">블록을 눌러서 넣거나<br>여기로 끌어오세요</div>') + '<div class="cap"></div>';
    document.querySelectorAll('#pal .blk').forEach(el => el.classList.toggle('used', used.has(el.dataset.bid)));
    const n = S.stage.blocks.length;
    $('#bcount').innerHTML = `${n}개 · 기준 ${st.par}개${n > st.par ? ' <b class="over">초과</b>' : ''}`;
    $('#ptxt').textContent = S.stage.blocks.map(id => byId[id].cat === 'input' ? `[${st.doc_title}]\n${st.doc}` : byId[id].text).join('\n') || '(아직 비어 있어요)';
    $('#gRun').disabled = !n;
  }

  // ----- 블록 끌어다 놓기 (마우스 · 터치 둘 다). 움직이지 않고 누르면 '넣기' -----
  let drag = null;
  document.addEventListener('pointerdown', e => {
    const el = e.target.closest('.pane-stage .blk');
    if (!el || e.target.closest('.bx') || !S.stage || e.button > 0) return;
    const from = el.closest('#script') ? 'script' : 'pal';
    if (from === 'pal' && el.classList.contains('used')) return;
    drag = { el, bid: el.dataset.bid, from, x: e.clientX, y: e.clientY, started: false, id: e.pointerId };
    el.setPointerCapture && el.setPointerCapture(e.pointerId);
  });
  document.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.started) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      drag.started = true;
      const r = drag.el.getBoundingClientRect();
      drag.ghost = drag.el.cloneNode(true); drag.ghost.classList.add('ghost'); drag.ghost.style.width = r.width + 'px';
      drag.dx = e.clientX - r.left; drag.dy = e.clientY - r.top;
      document.body.appendChild(drag.ghost);
      if (drag.from === 'script') drag.el.classList.add('dragging');
      drag.ph = document.createElement('div'); drag.ph.className = 'ph';
    }
    e.preventDefault();
    // 화면 위아래 끝으로 끌면 저절로 스크롤 (휴대폰에서 아래 '내 프롬프트'까지 끌고 갈 수 있게)
    const sv = $('#sv');
    if (sv) { const vr = sv.getBoundingClientRect(); if (e.clientY > vr.bottom - 70) sv.scrollTop += 14; else if (e.clientY < vr.top + 50) sv.scrollTop -= 14; }
    drag.ghost.style.transform = `translate(${e.clientX - drag.dx}px, ${e.clientY - drag.dy}px) rotate(-2deg)`;
    const sc = $('#script'), rect = sc.getBoundingClientRect();
    const inside = e.clientX > rect.left - 30 && e.clientX < rect.right + 30 && e.clientY > rect.top - 30 && e.clientY < rect.bottom + 40;
    if (inside) {
      const items = [...sc.querySelectorAll('.blk:not(.dragging)')];
      const idx = items.filter(it => { const b = it.getBoundingClientRect(); return b.top + b.height / 2 < e.clientY; }).length;
      drag.idx = idx;
      const ref = items[idx] || sc.querySelector('.drop-hint') || sc.querySelector('.cap');
      if (drag.ph.nextSibling !== ref) sc.insertBefore(drag.ph, ref);
    } else { drag.idx = null; drag.ph.remove(); }
  }, { passive: false });
  function endDrag(e, cancel) {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    const d = drag; drag = null;
    if (!d.started) { if (!cancel && d.from === 'pal') setBlocks(S.stage.blocks.concat(d.bid)); return; }
    d.ghost.remove(); d.ph.remove(); d.el.classList.remove('dragging');
    if (cancel) return renderScript();
    const list = S.stage.blocks.filter(b => b !== d.bid);
    if (d.idx !== null && d.idx !== undefined) { list.splice(Math.min(d.idx, list.length), 0, d.bid); setBlocks(list); }
    else if (d.from === 'script') setBlocks(list); // 밖으로 끌어내면 빼기
    else renderScript();
  }
  document.addEventListener('pointerup', e => endDrag(e, false));
  document.addEventListener('pointercancel', e => endDrag(e, true));
  document.addEventListener('keydown', e => { // 키보드로도: 블록에서 엔터 → 넣기
    const el = e.target.closest && e.target.closest('#pal .blk');
    if (el && (e.key === 'Enter' || e.key === ' ') && !el.classList.contains('used')) { e.preventDefault(); setBlocks(S.stage.blocks.concat(el.dataset.bid)); }
  });

  // ----- 실행 → 결과 -----
  let gRunning = false;
  async function runStage() {
    if (!S.stage || gRunning) return;
    if (!S.stage.blocks.length) return toast('블록을 먼저 넣어 주세요');
    gRunning = true; const btn = $('#gRun'); btn.disabled = true; btn.textContent = 'AI가 생각하는 중…';
    const st = S.stage.data;
    try {
      const { data, error } = await sb.rpc('run_stage', { stage: st.id, blocks: S.stage.blocks });
      if (error) return toast(errText(error));
      const prev = S.gprog.get(st.id);
      const before = tierOf(gameTotals().stars * STAR_PTS, -1);
      if (data.success) {
        S.gprog.set(st.id, { stage_id: st.id, stars: Math.max(data.stars, prev ? prev.stars : 0), best_blocks: Math.min(data.blocks, prev && prev.best_blocks ? prev.best_blocks : 99), attempts: data.tries });
        S.gboardLoaded = false;
        sb.rpc('game_stage_stats').then(({ data: ss }) => { if (ss) S.gstats = new Map(ss.map(r => [r.stage_id, r])); });
        renderSide();
      }
      const after = tierOf(gameTotals().stars * STAR_PTS, -1);
      data.promo = after.points > before.points && after.label !== before.label ? { before, after } : null;
      data.gain = after.points - before.points;
      showOutcome(data, st);
    } finally { gRunning = false; if (btn.isConnected) { btn.textContent = '▶ 실행'; btn.disabled = !S.stage || !S.stage.blocks.length; } }
  }
  function showOutcome(d, st) {
    sheet(`<div class="outcome ${d.success ? 'win' : 'lose'}">
        <div class="ai-head"><span class="ai-face">🤖</span><b>AI의 대답</b></div>
        <pre class="ai-out" id="aiOut"></pre>
        <div class="verdict" id="verdict" hidden>
          ${d.success ? `<div class="big-stars">${[1, 2, 3].map(i => `<span class="${i <= d.stars ? 'on' : ''}" style="--i:${i}">★</span>`).join('')}</div>
            <h3>클리어!</h3>
            ${d.gain > 0 ? `<p class="gain">+${d.gain} PP</p>` : ''}
            ${d.promo ? `<div class="promo">${tierBadge(d.promo.after, 'lg')}<div><small>🎉 승급!</small><b>${esc(d.promo.before.label)} → ${esc(d.promo.after.label)}</b></div></div>` : ''}
            <ul class="star-why"><li class="on">★ 성공</li><li class="${d.blocks <= d.par ? 'on' : ''}">★ 블록 ${d.blocks}개 (기준 ${d.par}개 이하)</li><li class="${d.tries <= 3 ? 'on' : ''}">★ ${d.tries}번째 시도 (3번 안에)</li></ul>`
          : '<h3>앗, 아쉬워요!</h3>'}
          <p class="gwhy">${d.success ? '' : '💡 '}${esc(d.why || '')}</p>
          <div class="actions">${d.success
            ? `<button class="btn" data-act="g-retry">다시 해 보기</button>${d.next_stage ? `<button class="btn primary" data-act="g-next" data-id="${esc(d.next_stage)}">다음 스테이지 →</button>` : '<button class="btn primary" data-act="close-sheet">월드 클리어! 🎉</button>'}`
            : '<button class="btn primary" data-act="g-retry">블록 고치기</button>'}</div>
        </div></div>`, w => {
      const out = w.querySelector('#aiOut'), text = d.output || '';
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      let i = 0; const step = Math.max(1, Math.ceil(text.length / 70));
      const done = () => { out.textContent = text; const v = w.querySelector('#verdict'); if (v) v.hidden = false; };
      if (reduce) return done();
      const t = setInterval(() => { i += step; out.textContent = text.slice(0, i); if (i >= text.length || !out.isConnected) { clearInterval(t); done(); } }, 16);
      out.addEventListener('click', () => { i = text.length; });
    });
  }

  // =====================================================
  //  문제 (AI 활용 능력 시험) — 하드 모드, config.js 의 aiProblems: true 일 때만
  // =====================================================
  const LEVEL = ['', '입문', '보통', '어려움'];
  async function loadProblems() {
    const [pr, pg, st] = await Promise.all([
      sb.from('problems').select('id,seq,title,category,difficulty,summary,max_prompt_chars').order('seq'),
      sb.rpc('my_progress'), sb.rpc('problem_stats')
    ]);
    if (pr.error) { toast(errText(pr.error) + ' (supabase/prompt.sql 을 실행했는지 확인해 주세요)'); return; }
    S.problems = pr.data || [];
    S.progress = new Map((pg.data || []).map(r => [r.problem_id, r]));
    S.stats = new Map((st.data || []).map(r => [r.problem_id, r]));
  }
  async function loadBoard() {
    const { data, error } = await sb.rpc('leaderboard', { lim: 100 });
    S.boardLoaded = true; // 실패해도 다시 부르며 맴돌지 않게
    if (error) { toast(errText(error)); return; }
    S.board = data || [];
  }
  function myTotals() {
    let solved = 0, total = 0;
    S.progress.forEach(r => { total += r.best_score; if (r.solved) solved++; });
    return { solved, total, count: S.problems.length };
  }
  function statCard() {
    const t = myTotals();
    const rank = S.board.findIndex(r => r.user_id === me.id);
    return `<div class="stat-card"><div><b>${t.solved}</b><span>푼 문제 / ${t.count}</span></div><div><b>${t.total}</b><span>총점</span></div><div><b>${rank >= 0 ? rank + 1 + '위' : '-'}</b><span>랭킹</span></div></div>`;
  }

  function renderProblemList(top, list) {
    const t = myTotals();
    top.innerHTML = `<h2>문제</h2><span class="chip">${t.solved}/${t.count} 해결 · ${t.total}점</span>`;
    if (!S.problems.length) { list.innerHTML = '<div class="empty"><b>📝</b>문제를 불러오는 중이에요…</div>'; return; }
    const cats = [...new Set(S.problems.map(p => p.category))];
    list.innerHTML = `<div class="intro">프롬프트를 써서 <b>AI(Claude Haiku 5.5)</b>가 업무를 정확히 해내게 만들어 보세요. 숨은 테스트를 모두 통과하면 100점!</div>` +
      cats.map(c => `<div class="sec">${esc(c)}</div>` + S.problems.filter(p => p.category === c).map(p => {
        const g = S.progress.get(p.id), st = S.stats.get(p.id);
        const badge = g ? (g.solved ? '<span class="score ok">✓ 100</span>' : `<span class="score">${g.best_score}</span>`) : '';
        return `<button class="row prow${S.prob && S.prob.id === p.id ? ' on' : ''}" data-act="problem" data-id="${p.id}">
          <span class="pnum lv${p.difficulty}">${p.seq}</span>
          <span class="txt"><span class="nm">${esc(p.title)}</span><span class="sub">${esc(p.summary)}</span>
            <span class="pmeta"><span class="lvl lv${p.difficulty}">${LEVEL[p.difficulty]}</span>${st ? `해결 ${st.solvers}명 · 도전 ${st.challengers}명` : '아직 아무도 안 풀었어요'}</span></span>
          <span class="meta">${badge}</span></button>`;
      }).join('')).join('');
  }

  function renderRank(top, list) {
    top.innerHTML = '<h2>랭킹</h2><button class="icon-btn" data-act="refresh-rank" aria-label="새로고침" title="새로고침">↻</button>';
    const seg = `<div class="seg mini"><button aria-selected="false" data-act="rank-mode" data-id="game">게임</button><button aria-selected="true" data-act="rank-mode" data-id="hard">하드 모드</button></div>`;
    list.innerHTML = seg;
    if (!S.boardLoaded) { list.innerHTML = '<div class="empty">랭킹을 불러오는 중…</div>'; loadBoard().then(() => { if (S.tab === 'rank') renderSide(); }); return; }
    if (!S.board.length) { list.innerHTML = statCard() + '<div class="empty"><b>🏆</b>아직 랭킹이 없어요.<br>첫 번째로 문제를 풀어 1위에 올라 보세요!</div>'; return; }
    const medal = i => ['🥇', '🥈', '🥉'][i] || `<span class="rnum">${i + 1}</span>`;
    list.innerHTML = seg + statCard() + '<div class="sec">총점 순위 · 문제별 최고 점수의 합</div>' + S.board.map((r, i) => `
      <button class="row${r.user_id === me.id ? ' on' : ''}" data-act="profile" data-id="${r.user_id}"><span class="medal">${medal(i)}</span>${avatar({ id: r.user_id, name: r.name, avatar_url: r.avatar_url })}
        <span class="txt"><span class="nm">${esc(r.name)}${r.user_id === me.id ? ' <small>(나)</small>' : ''}</span><span class="sub">@${esc(r.handle)} · 해결 ${r.solved}문제</span></span>
        <span class="meta"><b class="pts">${r.total_score}</b><span>점</span></span></button>`).join('');
  }

  // 문제 본문용 간단한 마크다운 (먼저 모두 esc 해서 안전하게)
  function md(text) {
    const inline = t => esc(t).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');
    let html = '', inList = false;
    for (const raw of String(text || '').split('\n')) {
      const line = raw.trimEnd(); let m;
      if ((m = line.match(/^\s*[-*] (.*)$/))) { if (!inList) { html += '<ul>'; inList = true; } html += `<li>${inline(m[1])}</li>`; continue; }
      if (inList) { html += '</ul>'; inList = false; }
      if ((m = line.match(/^(#{1,3}) (.*)$/))) html += `<h4>${inline(m[2])}</h4>`;
      else if (line.trim()) html += `<p>${inline(line)}</p>`;
    }
    return html + (inList ? '</ul>' : '');
  }

  const draftKey = id => 'ep-draft-' + (me ? me.id : '') + '-' + id;
  async function openProblem(id) {
    S.room = null; S.msgs = []; S.stage = null;
    S.prob = { id, data: null, sample: null, subs: [] };
    const r = $('#room');
    r.classList.add('open', 'pane-problem');
    r.innerHTML = `<div class="room-top"><button class="icon-btn back" data-act="close-room" aria-label="뒤로">${ICON.back}</button><div class="ptitle"><b>불러오는 중…</b></div></div><div class="pv" id="pv"></div>`;
    if (location.hash !== '#/p/' + id) { history.pushState(null, '', '#/p/' + id); navigated = true; }
    if (S.tab !== 'problems' && !wide()) S.tab = 'problems';
    renderSide();
    const [pr, ts, subs] = await Promise.all([
      sb.from('problems').select('*').eq('id', id).maybeSingle(),
      sb.from('problem_tests').select('idx,input,expected').eq('problem_id', id).eq('is_sample', true).order('idx').limit(1),
      sb.from('submissions').select('id,kind,score,passed,total,created_at,prompt').eq('problem_id', id).eq('user_id', me.id).order('id', { ascending: false }).limit(20)
    ]);
    if (!S.prob || S.prob.id !== id) return;
    if (pr.error || !pr.data) { toast(pr.error ? errText(pr.error) : '없는 문제예요'); return closeRoom(); }
    const p = S.prob.data = pr.data, sample = S.prob.sample = (ts.data || [])[0];
    S.prob.subs = subs.data || [];
    const g = S.progress.get(id);
    r.querySelector('.ptitle').innerHTML = `<b>${p.seq}. ${esc(p.title)}</b><small><span class="lvl lv${p.difficulty}">${LEVEL[p.difficulty]}</span> ${esc(p.category)}${g ? ` · 내 최고 ${g.best_score}점` : ''}</small>`;
    let draft = ''; try { draft = localStorage.getItem(draftKey(id)) || ''; } catch (_) {}
    if (!draft && S.prob.subs[0]) draft = S.prob.subs[0].prompt;
    $('#pv').innerHTML = `
      <article class="statement">${md(p.statement)}</article>
      ${sample ? `<section class="ex"><h4>예시 입력 <small>({{input}} 자리에 들어가요)</small></h4><pre>${esc(sample.input)}</pre>
        ${sample.expected ? `<h4>이렇게 나오면 좋아요</h4><pre class="good">${esc(sample.expected)}</pre>` : ''}</section>` : ''}
      <section class="editor">
        <div class="ed-head"><label for="ptext">내 프롬프트</label><span class="cnt" id="pcnt"></span></div>
        <textarea id="ptext" spellcheck="false" placeholder="예) 너는 ○○ 담당자야. 아래 글을 읽고 …&#10;&#10;[입력]&#10;{{input}}">${esc(draft)}</textarea>
        <div class="ed-tools"><button class="btn sm" data-act="insert-input">{{input}} 넣기</button><button class="btn sm" data-act="reset-draft">지우기</button><span class="hint">프롬프트는 이 기기에 자동 저장돼요</span></div>
        <div class="ed-actions"><button class="btn" data-act="run" id="runBtn">▶ 예시 실행</button><button class="btn primary" data-act="submit" id="subBtn">제출하고 채점</button></div>
        <p class="usage" id="usage"></p>
      </section>
      <section id="result" aria-live="polite"></section>
      <section class="hist"><h4>내 제출 기록</h4><div id="hist"></div></section>`;
    const ta = $('#ptext'), cnt = $('#pcnt');
    const upd = () => {
      const n = [...ta.value].length; cnt.textContent = `${n} / ${p.max_prompt_chars}자`; cnt.classList.toggle('over', n > p.max_prompt_chars);
      try { localStorage.setItem(draftKey(id), ta.value); } catch (_) {}
      ta.style.height = 'auto'; ta.style.height = Math.max(160, Math.min(ta.scrollHeight, 520)) + 'px';
    };
    ta.addEventListener('input', upd); upd();
    renderHistory(); showUsage();
  }

  function insertInput() {
    const ta = $('#ptext'); if (!ta) return;
    ta.setRangeText('{{input}}', ta.selectionStart, ta.selectionEnd, 'end'); ta.focus(); ta.dispatchEvent(new Event('input'));
  }
  async function showUsage() {
    const { data } = await sb.rpc('my_usage_today');
    const u = (data || [])[0]; const el = $('#usage');
    if (u && el) el.textContent = `오늘 예시 실행 ${u.runs}번 · 제출 ${u.submits}번 했어요`;
  }
  function renderHistory() {
    const el = $('#hist'); if (!el || !S.prob) return;
    const subs = S.prob.subs;
    el.innerHTML = subs.length ? subs.map(s => `<div class="hrow"><span class="htag ${s.kind}">${s.kind === 'submit' ? '제출' : '실행'}</span>
      <b class="${s.score === 100 ? 'ok' : ''}">${s.kind === 'submit' ? s.score + '점' : (s.passed === s.total ? '통과' : '실패')}</b><span class="dim">${s.passed}/${s.total} · ${listTime(s.created_at)}</span>
      <button class="btn sm" data-act="load-sub" data-id="${s.id}">불러오기</button></div>`).join('') : '<p class="dim">아직 기록이 없어요</p>';
  }
  function loadSubmission(id) {
    const s = S.prob && S.prob.subs.find(x => String(x.id) === String(id)); const ta = $('#ptext');
    if (!s || !ta) return;
    if (ta.value && ta.value !== s.prompt && !confirm('지금 쓴 프롬프트 대신 이 기록의 프롬프트를 불러올까요?')) return;
    ta.value = s.prompt; ta.dispatchEvent(new Event('input')); ta.focus(); toast('프롬프트를 불러왔어요');
  }

  async function runPrompt(mode) {
    if (!S.prob || !S.prob.data || S.running) return;
    const p = S.prob.data, ta = $('#ptext'), prompt = ta.value;
    if (!prompt.trim()) { toast('프롬프트를 먼저 적어 주세요'); return ta.focus(); }
    if ([...prompt].length > p.max_prompt_chars) return toast(`프롬프트는 ${p.max_prompt_chars}자까지예요`);
    if (!prompt.includes('{{input}}') && !confirm('프롬프트에 {{input}} 자리가 없어요. 입력을 맨 끝에 붙여서 실행할까요?')) return;
    if (mode === 'submit' && !confirm('제출하면 숨은 테스트까지 채점하고 기록이 남아요. 제출할까요?')) return;
    S.running = true;
    const res = $('#result'), btns = [$('#runBtn'), $('#subBtn')];
    btns.forEach(b => b.disabled = true);
    res.innerHTML = `<div class="running"><span class="dots"><i></i><i></i><i></i></span>${mode === 'submit' ? '숨은 테스트까지 AI가 실행하고 채점하는 중…' : 'AI가 예시를 실행하는 중…'}</div>`;
    res.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    try {
      const { data, error } = await sb.functions.invoke('grade', { body: { problem_id: p.id, prompt, mode } });
      if (error) {
        let msg = errText(error);
        try { const j = await error.context.json(); if (j && j.error) msg = j.error; } catch (_) {}
        if (/Failed to send|fetch/i.test(msg)) msg = '채점 서버에 연결하지 못했어요 (Edge Function grade 를 배포했는지 확인해 주세요)';
        res.innerHTML = `<div class="msg-box bad">${esc(msg)}</div>`;
        return;
      }
      renderResult(data);
      S.prob.subs.unshift({ id: data.submission_id, kind: data.kind, score: data.score, passed: data.passed, total: data.total, created_at: data.created_at, prompt });
      renderHistory(); showUsage();
      if (data.kind === 'submit') {
        const prev = S.progress.get(p.id);
        if (!prev || data.score > prev.best_score) S.progress.set(p.id, { problem_id: p.id, best_score: data.score, solved: data.score === 100, submits: (prev ? prev.submits : 0) + 1 });
        sb.rpc('problem_stats').then(({ data: st }) => { if (st) S.stats = new Map(st.map(r => [r.problem_id, r])); renderSide(); });
        S.boardLoaded = false; renderSide();
        if (data.score === 100) toast('🎉 만점! 모든 테스트를 통과했어요');
      }
    } finally {
      S.running = false; btns.forEach(b => { if (b) b.disabled = false; });
    }
  }

  function renderResult(d) {
    const res = $('#result'); if (!res) return;
    const head = d.kind === 'submit'
      ? `<div class="score-big${d.score === 100 ? ' ok' : ''}"><b>${d.score}</b><span>점</span><small>${d.passed} / ${d.total} 테스트 통과</small></div>`
      : `<div class="score-big run${d.passed === d.total ? ' ok' : ''}"><b>${d.passed === d.total ? '통과' : '실패'}</b><small>예시 테스트 결과예요 · 제출하면 숨은 테스트까지 채점해요</small></div>`;
    res.innerHTML = head + d.results.map(r => `
      <div class="tcase ${r.pass ? 'pass' : 'fail'}">
        <div class="tc-head"><span>${r.pass ? '✅' : '❌'}</span><b>${r.sample ? '예시 테스트' : '숨은 테스트 ' + r.idx}</b></div>
        ${r.reasons && r.reasons.length ? `<ul class="why">${r.reasons.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
        ${r.sample && r.output !== undefined ? `<details${r.pass ? '' : ' open'}><summary>AI 출력 보기</summary><pre>${esc(r.output)}</pre></details>` : ''}
      </div>`).join('') + `<p class="dim tok">사용한 토큰: 입력 ${d.tokens.input.toLocaleString()} · 출력 ${d.tokens.output.toLocaleString()}${typeof d.left === 'number' ? ` · 오늘 남은 ${d.kind === 'submit' ? '제출' : '실행'} ${Math.max(0, d.left)}번` : ''}</p>`;
  }


  // ---------- 버튼 누르기 (한 곳에서 처리) ----------
  document.addEventListener('click', async e => {
    const tab = e.target.closest('.tabbar [data-tab]');
    if (tab) { if ((S.prob || S.stage) && !wide()) closeRoom(true); go('#/' + tab.dataset.tab); return; }
    const a = e.target.closest('[data-act]'); if (!a || !me) return;
    const id = a.dataset.id;
    switch (a.dataset.act) {
      case 'stage': go('#/s/' + id); break;
      case 'locked': toast('앞 스테이지를 먼저 깨 주세요 🔒'); break;
      case 'g-run': runStage(); break;
      case 'g-hint': askHint(); break;
      case 'g-clear': setBlocks([]); break;
      case 'g-retry': closeSheet(); break;
      case 'g-next': closeSheet(); history.replaceState(null, '', '#/s/' + id); openStage(id); break; // 뒤로가기는 지도로
      case 'g-remove': setBlocks(S.stage.blocks.filter(b => b !== id)); break;
      case 'close-room': closeRoom(); break;
      case 'rank-mode': S.rankMode = id; renderSide(); break;
      case 'refresh-grank': S.gboardLoaded = false; renderSide(); break;
      case 'rename': rename(); break;
      case 'restart':
        if (!confirm('새 게스트로 처음부터 시작할까요? 지금 계정으로는 다시 돌아올 수 없어요.')) break;
        await sb.auth.signOut(); me = null; location.hash = '';
        Object.assign(S, { tab: 'game', gprog: new Map(), gameLoaded: false, gboard: [], gboardLoaded: false, stage: null, prob: null });
        renderWelcome(); break;
      // 하드 모드
      case 'problem': go('#/p/' + id); break;
      case 'run': runPrompt('run'); break;
      case 'submit': runPrompt('submit'); break;
      case 'insert-input': insertInput(); break;
      case 'load-sub': loadSubmission(id); break;
      case 'refresh-rank': S.boardLoaded = false; renderSide(); break;
      case 'reset-draft': { const t = $('#ptext'); if (t && (!t.value || confirm('지금 쓴 프롬프트를 지울까요?'))) { t.value = ''; t.dispatchEvent(new Event('input')); } break; }
    }
  });

  boot();
})();
