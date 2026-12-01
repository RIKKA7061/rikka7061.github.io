// Eleven Talk : 프로필 + 1:1 메시지
// 서버는 Supabase (로그인 · 데이터베이스 · 실시간 · 사진 저장). 설정은 config.js, 데이터베이스는 supabase/schema.sql
(() => {
  'use strict';

  const cfg = window.ELEVEN_CONFIG || {};
  const APP = cfg.appName || 'Eleven Talk';
  const $app = document.getElementById('app');
  const finePointer = matchMedia('(pointer: fine)').matches;
  const wide = () => matchMedia('(min-width: 860px)').matches;
  const PAGE = 50; // 한 번에 불러올 메시지 수
  const NOTE_URL = '/BibleNote/'; // 자동화 노트 (별도 저장소 RIKKA7061/BibleNote)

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
    search: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>'
  };

  // ---------- 상태 ----------
  let sb = null, me = null, channel = null;
  const S = {
    tab: 'friends', filter: '',
    friends: [], friendIds: new Set(),
    rooms: [], profiles: new Map(),
    room: null,          // { id, other, self }
    msgs: [], hasMore: false, otherRead: null, myRead: null, loadingOlder: false
  };
  const cache = p => { if (p && p.id) S.profiles.set(p.id, Object.assign(S.profiles.get(p.id) || {}, p)); return p; };

  // =====================================================
  //  시작
  // =====================================================
  async function boot() {
    if (!cfg.supabaseUrl || !cfg.supabaseKey) return renderSetup();
    if (!window.supabase || !window.supabase.createClient) return renderFatal('서버 연결 도구를 불러오지 못했어요. 새로고침해 주세요.');
    sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    sb.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') { cleanup(); renderAuth('login'); }
      else if (event === 'SIGNED_IN' && session && !me && !$('.onboard')) setTimeout(() => afterLogin(session), 0);
    });
    try {
      const { data, error } = await sb.auth.getSession();
      if (error) throw error;
      if (data.session) await afterLogin(data.session); else renderAuth('login');
    } catch (e) { renderFatal(errText(e)); }
  }

  // 로그인 직후에는 '로그인됨' 신호와 버튼 처리가 함께 와서 두 번 불릴 수 있다 → 한 번만 처리
  let loginTask = null;
  function afterLogin(session) {
    if (me) return Promise.resolve();
    if (!loginTask) loginTask = doAfterLogin(session).finally(() => { loginTask = null; });
    return loginTask;
  }
  async function doAfterLogin(session) {
    if (me) return;
    if ($('.onboard')) return;
    const { data, error } = await sb.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
    if (error) return renderFatal(errText(error) + ' (supabase/schema.sql 을 실행했는지 확인해 주세요)');
    if (!data) return renderOnboarding(session.user);
    me = cache(data);
    startApp();
  }

  function cleanup() {
    if (channel && sb) sb.removeChannel(channel);
    channel = null; me = null;
    Object.assign(S, { tab: 'friends', filter: '', friends: [], friendIds: new Set(), rooms: [], profiles: new Map(), room: null, msgs: [] });
    document.title = APP;
  }

  // ---------- 설정 안 됨 ----------
  function renderSetup() {
    $app.innerHTML = `<div class="center-page"><div class="card setup">
      <div class="brand"><img src="assets/logo.svg" alt=""><h1>${esc(APP)}</h1><p>서버 연결만 하면 바로 쓸 수 있어요</p></div>
      <ol>
        <li><a href="https://supabase.com/dashboard" target="_blank" rel="noopener">Supabase</a> 에서 무료 프로젝트를 만들어요.</li>
        <li>SQL Editor 에 저장소의 <code>supabase/schema.sql</code> 을 붙여 넣고 <b>Run</b>.</li>
        <li>Project Settings → API 에서 <b>Project URL</b> 과 <b>anon(publishable) 키</b>를 복사해 <code>config.js</code> 에 넣어요.</li>
      </ol>
      <p class="msg-box">자세한 순서는 저장소의 README.md 에 있어요.</p>
    </div></div>`;
  }
  function renderFatal(msg) {
    $app.innerHTML = `<div class="center-page"><div class="card"><div class="brand"><img src="assets/logo.svg" alt=""><h1>${esc(APP)}</h1></div>
      <p class="msg-box bad">${esc(msg)}</p><button class="btn block" onclick="location.reload()">새로고침</button></div></div>`;
  }

  // ---------- 로그인 · 가입 ----------
  function renderAuth(mode, notice) {
    const signup = mode === 'signup';
    $app.innerHTML = `<div class="center-page"><form class="card" id="authForm" novalidate>
      <div class="brand"><img src="assets/logo.svg" alt=""><h1>${esc(APP)}</h1><p>친구와 가볍게 대화해요</p></div>
      <div class="seg" role="tablist">
        <button type="button" role="tab" aria-selected="${!signup}" data-mode="login">로그인</button>
        <button type="button" role="tab" aria-selected="${signup}" data-mode="signup">회원가입</button>
      </div>
      ${notice ? `<p class="msg-box">${esc(notice)}</p>` : ''}
      <p class="msg-box bad" id="authErr" hidden></p>
      <div class="field"><label for="email">이메일</label><input id="email" type="email" autocomplete="email" required placeholder="you@example.com"></div>
      <div class="field"><label for="pw">비밀번호</label><input id="pw" type="password" autocomplete="${signup ? 'new-password' : 'current-password'}" required minlength="6" placeholder="6자 이상"></div>
      ${signup ? '<div class="field"><label for="pw2">비밀번호 확인</label><input id="pw2" type="password" autocomplete="new-password" required minlength="6"></div>' : ''}
      <button class="btn primary block" type="submit">${signup ? '가입하기' : '로그인'}</button>
      <a class="side-link" href="${NOTE_URL}" target="_blank" rel="noopener">📖 자동화 노트 바로가기 ↗</a>
    </form></div>`;
    const form = $('#authForm'), err = $('#authErr');
    form.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => renderAuth(b.dataset.mode));
    form.onsubmit = async e => {
      e.preventDefault();
      const email = $('#email').value.trim(), pw = $('#pw').value;
      const fail = m => { err.textContent = m; err.hidden = false; };
      if (!/^\S+@\S+\.\S+$/.test(email)) return fail('이메일을 확인해 주세요');
      if (pw.length < 6) return fail('비밀번호는 6자 이상이어야 해요');
      if (signup && pw !== $('#pw2').value) return fail('비밀번호 확인이 달라요');
      const btn = form.querySelector('[type=submit]'); btn.disabled = true; err.hidden = true;
      try {
        if (signup) {
          const { data, error } = await sb.auth.signUp({ email, password: pw, options: { emailRedirectTo: location.origin + location.pathname } });
          if (error) throw error;
          if (data.session) await afterLogin(data.session);
          else renderAuth('login', `${email} 로 인증 메일을 보냈어요. 메일의 링크를 누른 다음 로그인해 주세요.`);
        } else {
          const { data, error } = await sb.auth.signInWithPassword({ email, password: pw });
          if (error) throw error;
          await afterLogin(data.session);
        }
      } catch (e2) { fail(errText(e2)); btn.disabled = false; }
    };
    setTimeout(() => $('#email') && $('#email').focus(), 30);
  }

  // ---------- 처음 프로필 만들기 ----------
  function renderOnboarding(user) {
    $app.innerHTML = `<div class="center-page"><form class="card onboard" id="obForm" novalidate>
      <div class="brand"><img src="assets/logo.svg" alt=""><h1>프로필 만들기</h1><p>친구가 나를 찾을 때 쓰는 아이디와 이름이에요</p></div>
      <p class="msg-box bad" id="obErr" hidden></p>
      <div class="field"><label for="handle">아이디</label>
        <div class="prefix"><span>@</span><input id="handle" autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="20" placeholder="영문 소문자·숫자·_ 3~20자"></div>
        <span class="hint" id="handleHint"></span></div>
      <div class="field"><label for="name">이름</label><input id="name" maxlength="20" placeholder="대화에 보일 이름"></div>
      <div class="field"><label for="status">상태 메시지 <span style="font-weight:400">(선택)</span></label><input id="status" maxlength="60" placeholder="예: 오늘도 화이팅"></div>
      <button class="btn primary block" type="submit">시작하기</button>
      <button class="btn block" type="button" id="obOut" style="margin-top:8px">다른 계정으로 로그인</button>
    </form></div>`;
    const h = $('#handle'), hint = $('#handleHint');
    let t, okHandle = false;
    h.oninput = () => {
      h.value = h.value.toLowerCase().replace(/[^a-z0-9_]/g, '');
      okHandle = false; clearTimeout(t);
      if (h.value.length < 3) { hint.textContent = '3자 이상 적어 주세요'; hint.className = 'hint'; return; }
      hint.textContent = '확인 중…'; hint.className = 'hint';
      t = setTimeout(async () => {
        const v = h.value;
        const { data, error } = await sb.rpc('handle_available', { h: v });
        if (v !== h.value) return;
        if (error) { hint.textContent = errText(error); hint.className = 'hint bad'; return; }
        okHandle = !!data;
        hint.textContent = data ? '쓸 수 있는 아이디예요' : '이미 쓰는 아이디예요';
        hint.className = 'hint ' + (data ? 'ok' : 'bad');
      }, 350);
    };
    $('#obOut').onclick = () => sb.auth.signOut();
    $('#obForm').onsubmit = async e => {
      e.preventDefault();
      const err = $('#obErr'), name = $('#name').value.trim(), status = $('#status').value.trim();
      const fail = m => { err.textContent = m; err.hidden = false; };
      if (!/^[a-z0-9_]{3,20}$/.test(h.value)) return fail('아이디는 영문 소문자·숫자·_ 3~20자예요');
      if (!name) return fail('이름을 적어 주세요');
      const btn = e.target.querySelector('[type=submit]'); btn.disabled = true;
      const { data, error } = await sb.from('profiles').insert({ id: user.id, handle: h.value, name, status }).select().single();
      if (error) { btn.disabled = false; return fail(errText(error)); }
      me = cache(data);
      toast(`환영해요, ${name}님!`);
      startApp();
    };
    setTimeout(() => h.focus(), 30);
  }

  // =====================================================
  //  메인 화면
  // =====================================================
  function startApp() {
    $app.innerHTML = `<div class="shell">
      <nav class="tabbar" aria-label="메뉴">
        <div class="logo"><img src="assets/logo.svg" alt="${esc(APP)}"></div>
        <button type="button" data-tab="friends">${ICON.friends}<span>친구</span></button>
        <button type="button" data-tab="chats">${ICON.chats}<span>채팅</span><span class="badge" id="tabBadge" hidden></span></button>
        <button type="button" data-tab="more">${ICON.more}<span>더보기</span></button>
      </nav>
      <section class="side"><div class="top" id="top"></div><div class="list" id="list"></div></section>
      <section class="room" id="room"></section>
    </div>`;
    renderRoomEmpty();
    route();
    Promise.all([loadFriends(), loadRooms()]).then(() => renderSide());
    subscribe();
  }

  // ---------- 주소(#)로 화면 고르기: 휴대폰 뒤로가기도 자연스럽게 ----------
  function route() {
    const h = location.hash;
    const m = h.match(/^#\/room\/([0-9a-f-]{36})$/);
    if (m) { if (!S.room || S.room.id !== m[1]) openRoom(m[1]); return; }
    const tab = (h.match(/^#\/(friends|chats|more)$/) || [])[1];
    if (S.room && !wide()) closeRoom(true);
    if (tab) S.tab = tab;
    renderSide();
  }
  addEventListener('hashchange', () => { if (me) route(); });
  let navigated = false; // 앱 안에서 화면을 옮긴 적이 있는지 (뒤로가기 처리용)
  const go = hash => { navigated = true; if (location.hash !== hash) location.hash = hash; else route(); };

  // ---------- 불러오기 ----------
  async function loadFriends() {
    const { data, error } = await sb.from('friends').select('friend_id').eq('user_id', me.id);
    if (error) { toast(errText(error)); return; }
    const ids = data.map(r => r.friend_id);
    S.friendIds = new Set(ids);
    if (!ids.length) { S.friends = []; return; }
    const { data: ps, error: e2 } = await sb.from('profiles').select('*').in('id', ids);
    if (e2) { toast(errText(e2)); return; }
    S.friends = ps.map(cache).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  }
  async function loadRooms() {
    const { data, error } = await sb.rpc('my_rooms');
    if (error) { toast(errText(error)); return; }
    S.rooms = data || [];
    S.rooms.forEach(r => { if (!S.profiles.has(r.other_id)) cache({ id: r.other_id, name: r.other_name, avatar_url: r.other_avatar }); });
    updateBadges();
  }
  async function ensureProfiles(ids) {
    const miss = [...new Set(ids)].filter(id => id && !(S.profiles.get(id) || {}).handle);
    if (!miss.length) return;
    const { data } = await sb.from('profiles').select('*').in('id', miss);
    (data || []).forEach(cache);
  }

  // ---------- 왼쪽(휴대폰은 전체) 목록 ----------
  function renderSide() {
    if (!me || !$('#list')) return;
    document.querySelectorAll('.tabbar [data-tab]').forEach(b => { if (b.dataset.tab === S.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    const top = $('#top'), list = $('#list');
    const q = S.filter.toLowerCase();
    if (S.tab === 'friends') {
      top.innerHTML = `<h2>친구</h2><button class="icon-btn" data-act="add-friend" aria-label="친구 추가" title="친구 추가">${ICON.addFriend}</button>`;
      const fs = S.friends.filter(f => !q || f.name.toLowerCase().includes(q) || f.handle.includes(q));
      list.innerHTML = `<label class="search">${ICON.search}<input id="filter" placeholder="이름·아이디 검색" value="${esc(S.filter)}" aria-label="친구 검색"></label>
        <button class="row me-row" data-act="profile" data-id="${me.id}">${avatar(me, 'lg')}<span class="txt"><span class="nm">${esc(me.name)}</span><span class="sub">${esc(me.status || '상태 메시지를 적어 보세요')}</span></span></button>
        <div class="sec">친구 ${S.friends.length}</div>
        ${fs.map(f => `<button class="row" data-act="profile" data-id="${f.id}">${avatar(f)}<span class="txt"><span class="nm">${esc(f.name)}</span>${f.status ? `<span class="sub">${esc(f.status)}</span>` : ''}</span></button>`).join('')
        || (S.friends.length ? '<p class="empty">찾는 친구가 없어요</p>' : `<div class="empty"><b>👋</b>아직 친구가 없어요.<br>오른쪽 위 버튼으로 아이디를 찾아 추가해 보세요.<br><br><button class="btn primary" data-act="add-friend">친구 추가</button></div>`)}`;
      const f = $('#filter');
      f.oninput = () => { S.filter = f.value; const pos = f.selectionStart; renderSide(); const nf = $('#filter'); nf.focus(); nf.setSelectionRange(pos, pos); };
    } else if (S.tab === 'chats') {
      top.innerHTML = `<h2>채팅</h2><button class="icon-btn" data-act="new-chat" aria-label="새 채팅" title="새 채팅">${ICON.compose}</button>`;
      list.innerHTML = S.rooms.length ? S.rooms.map(r => {
        const p = S.profiles.get(r.other_id) || { id: r.other_id, name: r.other_name, avatar_url: r.other_avatar };
        const self = r.other_id === me.id;
        return `<button class="row${S.room && S.room.id === r.room_id ? ' on' : ''}" data-act="room" data-id="${r.room_id}">${avatar(p)}
          <span class="txt"><span class="nm">${esc(self ? '나와의 채팅' : p.name)}</span><span class="sub">${esc(r.last_body)}</span></span>
          <span class="meta"><span>${listTime(r.last_at)}</span>${r.unread ? `<span class="badge">${r.unread > 99 ? '99+' : r.unread}</span>` : ''}</span></button>`;
      }).join('') : `<div class="empty"><b>💬</b>아직 대화가 없어요.<br>친구 프로필에서 1:1 채팅을 시작해 보세요.<br><br><button class="btn primary" data-act="new-chat">새 채팅</button></div>`;
    } else {
      top.innerHTML = '<h2>더보기</h2>';
      list.innerHTML = `<button class="row me-row" data-act="profile" data-id="${me.id}">${avatar(me, 'lg')}<span class="txt"><span class="nm">${esc(me.name)}</span><span class="sub">@${esc(me.handle)}</span></span></button>
        <div class="sec">내 계정</div>
        <button class="row" data-act="edit-profile"><span class="av sm" style="--c:var(--accent)">${ICON.edit}</span><span class="txt"><span class="nm">프로필 편집</span><span class="sub">사진 · 이름 · 상태 메시지</span></span></button>
        <button class="row" data-act="self-chat"><span class="av sm" style="--c:#2f9e6a">${ICON.self}</span><span class="txt"><span class="nm">나와의 채팅</span><span class="sub">메모처럼 나에게 보내기</span></span></button>
        <button class="row" data-act="copy-id"><span class="av sm" style="--c:#e0973a">@</span><span class="txt"><span class="nm">내 아이디 복사</span><span class="sub">@${esc(me.handle)} · 친구에게 알려 주세요</span></span></button>
        <div class="sec">다른 서비스</div>
        <a class="row" href="${NOTE_URL}" target="_blank" rel="noopener"><span class="av sm" style="--c:#4b7bd6">📖</span><span class="txt"><span class="nm">자동화 노트 ↗</span><span class="sub">구절·용어를 쓰면 뜻이 자동으로 들어가는 노트</span></span></a>
        <div class="sec">앱</div>
        <button class="row" data-act="logout"><span class="av sm" style="--c:#8a8299">↩</span><span class="txt"><span class="nm">로그아웃</span></span></button>
        <p class="empty" style="padding:24px;font-size:.82rem">${esc(APP)} · 프로필과 1:1 메시지</p>`;
    }
  }

  function updateBadges() {
    const n = S.rooms.reduce((a, r) => a + (r.unread || 0), 0);
    const b = $('#tabBadge');
    if (b) { b.hidden = !n; b.textContent = n > 99 ? '99+' : n; }
    document.title = n ? `(${n}) ${APP}` : APP;
  }

  // =====================================================
  //  채팅방
  // =====================================================
  function renderRoomEmpty() {
    const r = $('#room'); if (!r) return;
    r.classList.remove('open');
    r.innerHTML = `<div class="room-empty"><div><img src="assets/logo.svg" alt=""><p>대화를 고르거나 새로 시작해 보세요</p></div></div>`;
  }

  async function openRoom(id) {
    S.room = { id, other: null, self: false };
    S.msgs = []; S.hasMore = false; S.otherRead = null; S.myRead = null;
    const r = $('#room');
    r.classList.add('open');
    r.innerHTML = `<div class="room-top">
        <button class="icon-btn back" data-act="close-room" aria-label="뒤로">${ICON.back}</button>
        <button class="who" data-act="room-profile" id="roomWho"><span class="av sm"></span><span><b>불러오는 중…</b></span></button>
      </div>
      <div class="feed" id="feed" role="log" aria-label="메시지"></div>
      <form class="composer" id="composer">
        <label class="sr-only" for="text">메시지</label>
        <textarea id="text" rows="1" maxlength="2000" placeholder="메시지 보내기" enterkeyhint="${finePointer ? 'send' : 'enter'}"></textarea>
        <button class="send" type="submit" aria-label="보내기" disabled>${ICON.send}</button>
      </form>`;
    if (location.hash !== '#/room/' + id) { history.pushState(null, '', '#/room/' + id); navigated = true; }
    renderSide();
    setupComposer();

    // 누가 있는 방인지
    const { data: mem, error } = await sb.from('room_members').select('user_id,last_read_at').eq('room_id', id);
    if (!S.room || S.room.id !== id) return;
    if (error || !mem || !mem.length) { toast(error ? errText(error) : '들어갈 수 없는 대화방이에요'); return closeRoom(); }
    const mine = mem.find(m => m.user_id === me.id), other = mem.find(m => m.user_id !== me.id);
    S.myRead = mine ? mine.last_read_at : null;
    S.otherRead = other ? other.last_read_at : null;
    S.room.self = !other;
    await ensureProfiles(mem.map(m => m.user_id));
    S.room.other = S.profiles.get(other ? other.user_id : me.id);
    const p = S.room.other || { id: '?', name: '?' };
    $('#roomWho').innerHTML = `${avatar(p, 'sm')}<span style="min-width:0"><b>${esc(S.room.self ? '나와의 채팅' : p.name)}</b><small>${esc(S.room.self ? '나에게 남기는 메모' : (p.status || '@' + (p.handle || '')))}</small></span>`;

    await loadMessages();
    if (finePointer && $('#text')) $('#text').focus();
  }

  function closeRoom(fromRoute) {
    S.room = null; S.msgs = [];
    renderRoomEmpty();
    if (!fromRoute && /^#\/room\//.test(location.hash)) {
      // 앱 안에서 들어온 방이면 뒤로가기, 주소로 바로 들어온 방이면 목록 주소로 바꾸기
      if (navigated) history.back(); else history.replaceState(null, '', '#/' + S.tab);
    }
    renderSide();
  }

  async function loadMessages(older) {
    if (!S.room) return;
    const id = S.room.id;
    let q = sb.from('messages').select('*').eq('room_id', id).order('id', { ascending: false }).limit(PAGE);
    const oldest = S.msgs.find(m => typeof m.id === 'number');
    if (older && oldest) q = q.lt('id', oldest.id);
    const feed = $('#feed');
    const prevH = feed ? feed.scrollHeight : 0, prevTop = feed ? feed.scrollTop : 0;
    const { data, error } = await q;
    if (!S.room || S.room.id !== id) return;
    if (error) { toast(errText(error)); return; }
    const rows = data.slice().reverse();
    S.hasMore = data.length === PAGE;
    S.msgs = older ? rows.concat(S.msgs) : rows.concat(S.msgs.filter(m => m.pending));
    renderFeed(older ? 'keep' : 'bottom', prevH, prevTop);
    if (!older) markRead();
  }

  function renderFeed(scroll = 'auto', prevH = 0, prevTop = 0) {
    const feed = $('#feed'); if (!feed || !S.room) return;
    const nearBottom = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 120;
    let html = S.hasMore ? '<button class="more" data-act="older">이전 메시지 보기</button>' : '';
    if (!S.msgs.length) html += `<div class="room-empty" style="min-height:60%"><p>${S.room.self ? '나에게 메모를 남겨 보세요 📝' : '첫 메시지를 보내 보세요 👋'}</p></div>`;
    S.msgs.forEach((m, i) => {
      const prev = S.msgs[i - 1], next = S.msgs[i + 1];
      const mine = m.sender_id === me.id;
      if (!prev || !sameDay(prev.created_at, m.created_at)) html += `<div class="day"><span>${dayLabel(m.created_at)}</span></div>`;
      const minute = x => new Date(x.created_at).toISOString().slice(0, 16);
      const first = !prev || prev.sender_id !== m.sender_id || !sameDay(prev.created_at, m.created_at) || minute(prev) !== minute(m);
      const last = !next || next.sender_id !== m.sender_id || minute(next) !== minute(m);
      const p = S.profiles.get(m.sender_id) || { id: m.sender_id, name: '?' };
      const unread = mine && !S.room.self && !m.pending && (!S.otherRead || new Date(S.otherRead) < new Date(m.created_at));
      const stamp = m.failed ? `<button class="retry" data-act="retry" data-id="${esc(m.id)}">다시 보내기</button>`
        : `<span class="stamp">${unread ? '<span class="unread" title="아직 안 읽음">1</span>' : ''}${last && !m.pending ? `<span>${time(m.created_at)}</span>` : ''}</span>`;
      html += `<div class="msg${mine ? ' mine' : ''}${first ? ' first' : ''}${m.pending ? ' pending' : ''}${m.failed ? ' failed' : ''}">
        ${mine ? '' : `<span data-act="profile" data-id="${esc(m.sender_id)}">${avatar(p, 'sm')}</span>`}
        <div class="col">${mine ? '' : `<span class="name">${esc(p.name)}</span>`}<div class="line"><div class="bubble">${linkify(m.body)}</div>${stamp}</div></div></div>`;
    });
    feed.innerHTML = html;
    if (scroll === 'bottom' || (scroll === 'auto' && nearBottom)) feed.scrollTop = feed.scrollHeight;
    else if (scroll === 'keep') feed.scrollTop = feed.scrollHeight - prevH + prevTop;
  }

  function setupComposer() {
    const form = $('#composer'), ta = $('#text'), btn = form.querySelector('.send');
    const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 140) + 'px'; btn.disabled = !ta.value.trim(); };
    ta.addEventListener('input', grow);
    ta.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && finePointer) { e.preventDefault(); form.requestSubmit(); }
    });
    form.addEventListener('submit', e => { e.preventDefault(); const v = ta.value; if (!v.trim()) return; ta.value = ''; grow(); send(v); ta.focus(); });
    $('#feed').addEventListener('scroll', e => { if (e.target.scrollTop < 40 && S.hasMore && !S.loadingOlder) older(); }, { passive: true });
  }
  async function older() { S.loadingOlder = true; await loadMessages(true); S.loadingOlder = false; }

  let tmpN = 0;
  async function send(text, retryOf) {
    if (!S.room) return;
    const body = text.replace(/\s+$/, '').slice(0, 2000);
    const tmp = retryOf || { id: 'tmp-' + (++tmpN), room_id: S.room.id, sender_id: me.id, body, created_at: new Date().toISOString(), pending: true };
    tmp.pending = true; tmp.failed = false;
    if (!retryOf) S.msgs.push(tmp);
    renderFeed('bottom');
    const roomId = S.room.id;
    const { data, error } = await sb.from('messages').insert({ room_id: roomId, body }).select().single();
    if (error) { tmp.pending = false; tmp.failed = true; renderFeed(); toast(errText(error)); return; }
    if (!S.room || S.room.id !== roomId) { loadRooms().then(renderSide); return; }
    const i = S.msgs.indexOf(tmp);
    if (S.msgs.some(m => m.id === data.id)) { if (i >= 0) S.msgs.splice(i, 1); }
    else if (i >= 0) S.msgs[i] = data; else S.msgs.push(data);
    S.myRead = data.created_at;
    renderFeed('bottom');
    bumpRoom(data);
  }

  // 채팅 목록에서 이 방을 맨 위로 + 마지막 메시지 갱신
  function bumpRoom(m, countUnread) {
    const r = S.rooms.find(x => x.room_id === m.room_id);
    if (!r) { loadRooms().then(renderSide); return; }
    r.last_body = m.body; r.last_at = m.created_at; r.last_sender = m.sender_id;
    if (countUnread) r.unread = (r.unread || 0) + 1;
    S.rooms.sort((a, b) => new Date(b.last_at) - new Date(a.last_at));
    updateBadges();
    if (S.tab === 'chats') renderSide();
  }

  async function markRead() {
    if (!S.room || document.hidden) return;
    const real = S.msgs.filter(m => !m.pending && !m.failed);
    if (!real.length) return;
    const latest = real[real.length - 1].created_at;
    const r = S.rooms.find(x => x.room_id === S.room.id);
    if (r && r.unread) { r.unread = 0; updateBadges(); if (S.tab === 'chats') renderSide(); }
    if (S.myRead && new Date(S.myRead) >= new Date(latest)) return;
    S.myRead = latest;
    await sb.from('room_members').update({ last_read_at: latest }).eq('room_id', S.room.id).eq('user_id', me.id);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) markRead(); });

  // ---------- 실시간: 새 메시지 · 상대가 읽음 ----------
  function subscribe() {
    if (channel) sb.removeChannel(channel);
    channel = sb.channel('talk-' + me.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, payload => onMessage(payload.new))
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'room_members' }, payload => onMember(payload.new))
      .subscribe(status => {
        // 연결이 끊겼다 다시 붙으면 놓친 메시지를 다시 불러온다
        if (status === 'SUBSCRIBED' && subscribe.ready) { loadRooms().then(renderSide); if (S.room) loadMessages(); }
        if (status === 'SUBSCRIBED') subscribe.ready = true;
      });
  }
  async function onMessage(m) {
    if (!m || !me) return;
    const mine = m.sender_id === me.id;
    if (!S.profiles.has(m.sender_id)) await ensureProfiles([m.sender_id]);
    const here = S.room && S.room.id === m.room_id;
    if (here) {
      if (!S.msgs.some(x => x.id === m.id)) {
        const tmp = mine && S.msgs.find(x => x.pending && x.body === m.body);
        if (tmp) S.msgs[S.msgs.indexOf(tmp)] = m; else S.msgs.push(m);
        renderFeed(mine ? 'bottom' : 'auto');
      }
      if (!mine) markRead();
    }
    bumpRoom(m, !mine && !(here && !document.hidden));
    if (!mine && !(here && !document.hidden)) {
      const p = S.profiles.get(m.sender_id);
      toast(`${p ? p.name : '새 메시지'}: ${m.body.slice(0, 40)}`);
    }
  }
  function onMember(row) {
    if (!row || !me) return;
    if (S.room && row.room_id === S.room.id && row.user_id !== me.id) { S.otherRead = row.last_read_at; renderFeed(); }
    if (row.user_id === me.id) {
      const r = S.rooms.find(x => x.room_id === row.room_id);
      if (r && r.unread && !(S.room && S.room.id === row.room_id)) { loadRooms().then(renderSide); }
    }
  }

  // =====================================================
  //  창: 프로필 · 프로필 편집 · 친구 추가 · 새 채팅
  // =====================================================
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
  addEventListener('keydown', e => { if (e.key === 'Escape') { if ($('.sheet-wrap')) closeSheet(); else if (S.room && !wide()) closeRoom(); } });
  const head = title => `<div class="sheet-head"><h3>${esc(title)}</h3><button class="icon-btn" data-act="close-sheet" aria-label="닫기">${ICON.close}</button></div>`;

  async function showProfile(id) {
    await ensureProfiles([id]);
    const p = S.profiles.get(id); if (!p) return toast('프로필을 찾지 못했어요');
    const isMe = id === me.id, isFriend = S.friendIds.has(id);
    sheet(`${head('')}<div class="profile-view">${avatar(p, 'xl')}<h3>${esc(p.name)}</h3><p class="status">${esc(p.status || '')}</p><p class="handle">@${esc(p.handle || '')}</p></div>
      <div class="actions">
        ${isMe ? `<button class="btn" data-act="self-chat">${ICON.self}나와의 채팅</button><button class="btn" data-act="edit-profile">${ICON.edit}프로필 편집</button>`
        : `<button class="btn primary" data-act="dm" data-id="${p.id}">${ICON.chats}1:1 채팅</button>
           ${isFriend ? `<button class="btn" data-act="unfriend" data-id="${p.id}">${ICON.unfriend}친구 삭제</button>` : `<button class="btn" data-act="befriend" data-id="${p.id}">${ICON.addFriend}친구 추가</button>`}`}
      </div>`);
  }

  function editProfile() {
    let file = null, removePhoto = false;
    sheet(`${head('프로필 편집')}<form id="editForm" novalidate>
      <div class="avatar-edit"><label for="photo" title="사진 바꾸기"><span id="avPrev">${avatar(me, 'xl')}</span><span>📷</span></label>
        <input id="photo" type="file" accept="image/*" hidden>
        ${me.avatar_url ? '<button type="button" class="btn" id="rmPhoto" style="padding:6px 12px;font-size:.82rem">기본 사진으로</button>' : ''}</div>
      <div class="field"><label for="eName">이름</label><input id="eName" maxlength="20" value="${esc(me.name)}"></div>
      <div class="field"><label for="eStatus">상태 메시지</label><input id="eStatus" maxlength="60" value="${esc(me.status || '')}" placeholder="예: 오늘도 화이팅"></div>
      <p class="msg-box bad" id="eErr" hidden></p>
      <button class="btn primary block" type="submit">저장</button></form>`, w => {
      w.querySelector('#photo').onchange = async e => {
        const f = e.target.files[0]; if (!f) return;
        if (!/^image\//.test(f.type)) return toast('사진 파일을 골라 주세요');
        try { file = await shrink(f, 384); removePhoto = false; w.querySelector('#avPrev').innerHTML = `<span class="av xl"><img src="${URL.createObjectURL(file)}" alt=""></span>`; }
        catch (_) { toast('사진을 읽지 못했어요'); }
      };
      const rm = w.querySelector('#rmPhoto');
      if (rm) rm.onclick = () => { removePhoto = true; file = null; w.querySelector('#avPrev').innerHTML = avatar({ ...me, avatar_url: null }, 'xl'); };
      w.querySelector('#editForm').onsubmit = async e => {
        e.preventDefault();
        const err = w.querySelector('#eErr'), name = w.querySelector('#eName').value.trim(), status = w.querySelector('#eStatus').value.trim();
        if (!name) { err.textContent = '이름을 적어 주세요'; err.hidden = false; return; }
        const btn = e.target.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = '저장 중…';
        try {
          const fields = { name, status };
          if (file) {
            const path = `${me.id}/avatar-${Date.now()}.jpg`;
            const up = await sb.storage.from('avatars').upload(path, file, { contentType: 'image/jpeg', upsert: true });
            if (up.error) throw up.error;
            fields.avatar_url = sb.storage.from('avatars').getPublicUrl(path).data.publicUrl;
          } else if (removePhoto) fields.avatar_url = null;
          const { data, error } = await sb.from('profiles').update(fields).eq('id', me.id).select().single();
          if (error) throw error;
          me = cache(data);
          closeSheet(); toast('프로필을 저장했어요'); renderSide();
        } catch (e2) { err.textContent = errText(e2); err.hidden = false; btn.disabled = false; btn.textContent = '저장'; }
      };
    });
  }
  // 사진을 정사각형으로 잘라 작게 줄이기 (올리는 용량 절약)
  async function shrink(f, size) {
    const bmp = await createImageBitmap(f);
    const s = Math.min(bmp.width, bmp.height);
    const c = document.createElement('canvas'); c.width = c.height = Math.min(size, s);
    c.getContext('2d').drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, c.width, c.height);
    return await new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('사진 변환 실패')), 'image/jpeg', .86));
  }

  function addFriend() {
    sheet(`${head('친구 추가')}<form id="findForm" novalidate>
      <div class="field"><label for="findId">친구 아이디</label><div class="prefix"><span>@</span><input id="findId" autocapitalize="off" spellcheck="false" maxlength="20" placeholder="아이디 입력"></div>
      <span class="hint">내 아이디: @${esc(me.handle)}</span></div>
      <div id="found"></div>
      <button class="btn primary block" type="submit">찾기</button></form>`, w => {
      w.querySelector('#findForm').onsubmit = async e => {
        e.preventDefault();
        const h = w.querySelector('#findId').value.trim().toLowerCase().replace(/^@/, '');
        const box = w.querySelector('#found');
        if (!h) return;
        const { data, error } = await sb.from('profiles').select('*').eq('handle', h).maybeSingle();
        if (error) { box.innerHTML = `<p class="msg-box bad">${esc(errText(error))}</p>`; return; }
        if (!data) { box.innerHTML = '<p class="msg-box bad">그 아이디를 쓰는 사람이 없어요</p>'; return; }
        cache(data);
        const isMe = data.id === me.id, isF = S.friendIds.has(data.id);
        box.innerHTML = `<div class="found">${avatar(data)}<div class="txt" style="flex:1;min-width:0"><b>${esc(data.name)}</b><div style="color:var(--muted);font-size:.85rem">@${esc(data.handle)}</div></div>
          ${isMe ? '<span style="color:var(--muted)">나예요</span>' : isF ? '<span style="color:var(--muted)">이미 친구</span>' : `<button type="button" class="btn primary" data-act="befriend" data-id="${data.id}">추가</button>`}</div>`;
      };
    });
  }

  function newChat() {
    if (!S.friends.length) { toast('먼저 친구를 추가해 주세요'); return addFriend(); }
    sheet(`${head('새 채팅')}<div>${S.friends.map(f => `<button class="row" data-act="dm" data-id="${f.id}">${avatar(f)}<span class="txt"><span class="nm">${esc(f.name)}</span><span class="sub">@${esc(f.handle)}</span></span></button>`).join('')}</div>`);
  }

  async function startDm(id) {
    const { data, error } = await sb.rpc('start_dm', { other: id });
    if (error) return toast(errText(error));
    closeSheet();
    if (!wide()) S.tab = 'chats';
    go('#/room/' + data);
  }

  // ---------- 버튼 누르기 (한 곳에서 처리) ----------
  document.addEventListener('click', async e => {
    const tab = e.target.closest('.tabbar [data-tab]');
    if (tab) { S.filter = ''; if (S.room && !wide()) closeRoom(true); go('#/' + tab.dataset.tab); return; }
    const a = e.target.closest('[data-act]'); if (!a || !me) return;
    const id = a.dataset.id;
    switch (a.dataset.act) {
      case 'profile': showProfile(id); break;
      case 'room': go('#/room/' + id); break;
      case 'close-room': closeRoom(); break;
      case 'room-profile': if (S.room && S.room.other) showProfile(S.room.other.id); break;
      case 'older': older(); break;
      case 'retry': { const m = S.msgs.find(x => String(x.id) === id); if (m) send(m.body, m); break; }
      case 'add-friend': addFriend(); break;
      case 'new-chat': newChat(); break;
      case 'edit-profile': editProfile(); break;
      case 'self-chat': startDm(me.id); break;
      case 'dm': startDm(id); break;
      case 'befriend': {
        const { error } = await sb.from('friends').insert({ user_id: me.id, friend_id: id });
        if (error && !/duplicate/i.test(error.message)) return toast(errText(error));
        await loadFriends(); renderSide(); toast('친구로 추가했어요');
        if ($('.sheet-wrap')) showProfile(id);
        break;
      }
      case 'unfriend': {
        if (!confirm('친구 목록에서 지울까요? (대화는 남아 있어요)')) break;
        const { error } = await sb.from('friends').delete().eq('user_id', me.id).eq('friend_id', id);
        if (error) return toast(errText(error));
        await loadFriends(); renderSide(); closeSheet(); toast('친구 목록에서 지웠어요');
        break;
      }
      case 'copy-id':
        try { await navigator.clipboard.writeText('@' + me.handle); toast('아이디를 복사했어요'); } catch (_) { toast('@' + me.handle); }
        break;
      case 'logout': if (confirm('로그아웃할까요?')) { await sb.auth.signOut(); history.replaceState(null, '', location.pathname); } break;
    }
  });

  boot();
})();
