// Eleven 메모 (노션처럼 쓰는 메모장)
// - 메모장 창: ElevenNotes.openNotepad({ title, onSave })
// - 메모 모음(워크스페이스): ElevenNotes.openWorkspace(pageId)
// - 터미널용: ElevenNotes.list(), ElevenNotes.get(id), ElevenNotes.trash(id), ElevenNotes.render(text)
// 저장 위치: 이 브라우저의 localStorage (서버로 보내지 않음). 다른 기기와는 백업 파일(.json)로 옮긴다.
(function () {
  'use strict';

  const KEY = 'eleven-notes-v1';
  const DRAFT_KEY = 'eleven-notes-draft';
  const ICONS = ['📄', '📝', '📒', '📌', '💡', '⭐', '✅', '🗂️', '🧠', '🔥', '🎮', '🎨', '🎵', '📖', '💼', '🏠', '🌙', '☂️', '🐰', '🍫', '🛒', '✈️', '❤️', '🧪'];

  // ---------- 저장소 ----------
  let db = { v: 1, pages: [] };
  let storageOk = true;
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { const d = JSON.parse(raw); if (d && Array.isArray(d.pages)) db = d; }
      else db.pages.push(welcomePage());
    } catch (e) { storageOk = false; if (!db.pages.length) db.pages.push(welcomePage()); }
  }
  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(db)); storageOk = true; }
    catch (e) { storageOk = false; toast('저장하지 못했어요 (브라우저 저장 공간이 막혀 있어요)'); }
  }
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  function welcomePage() {
    const now = Date.now();
    return {
      id: uid(), title: '메모 사용법', icon: '💡', tags: ['도움말'], parent: null, fav: true, trashed: false, created: now, updated: now,
      body: [
        '# 환영해요!',
        '터미널에서 **memo** 를 치면 메모장이 열리고, **notes** 를 치면 여기로 와요.',
        '',
        '## 이렇게 쓸 수 있어요',
        '- [x] 본문을 누르면 바로 고칠 수 있어요 (자동 저장)',
        '- [ ] 체크박스는 눌러서 체크해요',
        '- 왼쪽 목록의 **+** 로 하위 페이지를 만들어요',
        '- ⭐ 즐겨찾기, 🏷 태그, 🔍 검색, 🗑 휴지통도 있어요',
        '',
        '## 꾸미기 문법',
        '> `# 제목` `## 소제목` `- 목록` `1. 번호` `- [ ] 할 일` `> 인용` `---` 구분선',
        '> `**굵게**` `*기울임*` `~~취소선~~` `` `코드` `` `[링크](https://eleven.me.kr)`',
        '',
        '---',
        '메모는 **이 브라우저에만** 저장돼요. 다른 기기로 옮길 때는 오른쪽 위 ⚙ 메뉴의 *백업 내보내기* 를 써요.'
      ].join('\n')
    };
  }
  load();

  const alive = () => db.pages.filter(p => !p.trashed);
  const byId = id => db.pages.find(p => p.id === id);
  const children = id => alive().filter(p => p.parent === id).sort((a, b) => a.created - b.created);
  function pathOf(p) { const out = []; let cur = p; let guard = 0; while (cur && guard++ < 50) { out.unshift(cur); cur = cur.parent ? byId(cur.parent) : null; } return out; }
  function descendants(id) { const out = []; const walk = pid => db.pages.filter(p => p.parent === pid).forEach(c => { out.push(c); walk(c.id); }); walk(id); return out; }

  function createPage(fields) {
    const now = Date.now();
    const p = Object.assign({ id: uid(), title: '', icon: '📄', body: '', tags: [], parent: null, fav: false, trashed: false, created: now, updated: now }, fields);
    db.pages.push(p); persist(); return p;
  }
  function update(p, fields) { Object.assign(p, fields, { updated: Date.now() }); persist(); }
  function trashPage(id) { const p = byId(id); if (!p) return; [p, ...descendants(id)].forEach(x => x.trashed = true); p.updated = Date.now(); persist(); }
  function restorePage(id) { const p = byId(id); if (!p) return; p.trashed = false; if (p.parent && (!byId(p.parent) || byId(p.parent).trashed)) p.parent = null; descendants(id).forEach(x => x.trashed = false); persist(); }
  function destroyPage(id) { const ids = new Set([id, ...descendants(id).map(x => x.id)]); db.pages = db.pages.filter(p => !ids.has(p.id)); persist(); }

  // ---------- 글자 처리 ----------
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const title = p => p.title.trim() || '제목 없음';
  const fmt = t => new Date(t).toLocaleString('ko-KR', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  function ago(t) {
    const s = (Date.now() - t) / 1000;
    if (s < 60) return '방금'; if (s < 3600) return Math.floor(s / 60) + '분 전'; if (s < 86400) return Math.floor(s / 3600) + '시간 전';
    if (s < 86400 * 7) return Math.floor(s / 86400) + '일 전'; return new Date(t).toLocaleDateString('ko-KR');
  }
  function inline(s) {
    // s 는 이미 esc() 된 글자
    const codes = [];
    s = s.replace(/`([^`]+)`/g, (m, c) => { codes.push(c); return '\u0000' + (codes.length - 1) + '\u0000'; });
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
         .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
         .replace(/~~([^~]+)~~/g, '<del>$1</del>')
         .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
         .replace(/(^|[\s(])(https?:\/\/[^\s<]+)/g, '$1<a href="$2" target="_blank" rel="noopener noreferrer">$2</a>');
    return s.replace(/\u0000(\d+)\u0000/g, (m, i) => '<code>' + codes[i] + '</code>');
  }
  // 간단한 마크다운 → HTML (먼저 모두 esc 해서 안전하게)
  function render(text) {
    const lines = String(text || '').split('\n');
    let html = '', list = null, inCode = false, code = [];
    const close = () => { if (list) { html += '</' + list + '>'; list = null; } };
    lines.forEach((raw, n) => {
      if (/^```/.test(raw)) {
        if (inCode) { html += '<pre><code>' + esc(code.join('\n')) + '</code></pre>'; code = []; inCode = false; }
        else { close(); inCode = true; }
        return;
      }
      if (inCode) { code.push(raw); return; }
      const line = esc(raw);
      let m;
      if ((m = raw.match(/^\s*[-*] \[( |x|X)\] (.*)$/))) {
        if (list !== 'ul class="todo"') { close(); html += '<ul class="todo">'; list = 'ul class="todo"'; }
        const on = m[1] !== ' ';
        html += '<li class="' + (on ? 'done' : '') + '"><label><input type="checkbox" data-line="' + n + '"' + (on ? ' checked' : '') + '> <span>' + inline(esc(m[2])) + '</span></label></li>';
        return;
      }
      if ((m = raw.match(/^\s*[-*] (.*)$/))) { if (list !== 'ul') { close(); html += '<ul>'; list = 'ul'; } html += '<li>' + inline(esc(m[1])) + '</li>'; return; }
      if ((m = raw.match(/^\s*\d+[.)] (.*)$/))) { if (list !== 'ol') { close(); html += '<ol>'; list = 'ol'; } html += '<li>' + inline(esc(m[1])) + '</li>'; return; }
      close();
      if ((m = raw.match(/^(#{1,3}) (.*)$/))) { const l = m[1].length; html += '<h' + (l + 1) + '>' + inline(esc(m[2])) + '</h' + (l + 1) + '>'; return; }
      if (/^\s*(---|\*\*\*)\s*$/.test(raw)) { html += '<hr>'; return; }
      if ((m = raw.match(/^> ?(.*)$/))) { html += '<blockquote>' + inline(esc(m[1])) + '</blockquote>'; return; }
      if (!raw.trim()) { html += '<div class="gap"></div>'; return; }
      html += '<p>' + inline(line) + '</p>';
    });
    if (inCode) html += '<pre><code>' + esc(code.join('\n')) + '</code></pre>';
    close();
    return html;
  }
  const parseTags = s => [...new Set(String(s).split(/[,#]/).map(t => t.trim()).filter(Boolean))].slice(0, 12);

  // ---------- 공용 요소 ----------
  function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
  let toastBox;
  function toast(msg) {
    if (!toastBox) { toastBox = el('<div class="nt-toast" role="status" aria-live="polite"></div>'); document.body.appendChild(toastBox); }
    toastBox.textContent = msg; toastBox.classList.add('on');
    clearTimeout(toast.t); toast.t = setTimeout(() => toastBox.classList.remove('on'), 2200);
  }
  // 메모 창 안의 클릭이 배경 효과(파티클)로 새지 않게
  function shield(node) { ['pointerdown', 'pointermove'].forEach(ev => node.addEventListener(ev, e => e.stopPropagation())); }
  function download(name, text, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function parentOptions(selected, excludeId) {
    const ex = excludeId ? new Set([excludeId, ...descendants(excludeId).map(x => x.id)]) : new Set();
    let out = '<option value="">(맨 위)</option>';
    const walk = (pid, depth) => children(pid).forEach(p => {
      if (ex.has(p.id)) return;
      out += '<option value="' + p.id + '"' + (p.id === selected ? ' selected' : '') + '>' + '　'.repeat(depth) + esc(p.icon + ' ' + title(p)) + '</option>';
      walk(p.id, depth + 1);
    });
    walk(null, 0);
    return out;
  }

  // =========================================================
  //  메모장 창 (터미널에서 memo)
  // =========================================================
  let pad = null;
  function openNotepad(opts) {
    opts = opts || {};
    if (pad) pad.remove();
    let draft = null;
    try { draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); } catch (e) {}
    const useDraft = draft && (draft.title || draft.body) && !opts.title;
    pad = el(`
      <div class="nt-overlay nt-pad-wrap" role="dialog" aria-modal="true" aria-label="메모장">
        <div class="nt-win nt-pad">
          <div class="nt-titlebar"><span class="nt-dots"><i></i><i></i><i></i></span><b>📝 메모장</b><span class="nt-sp"></span><button class="nt-x" data-a="close" aria-label="닫기">✕</button></div>
          <div class="nt-pad-body">
            <input class="nt-pad-title" placeholder="제목 없음" maxlength="120" aria-label="제목">
            <textarea class="nt-pad-text" placeholder="여기에 적어 보세요…&#10;&#10;- [ ] 할 일&#10;**굵게**, # 제목 도 써져요" aria-label="내용"></textarea>
            <div class="nt-pad-meta">
              <label>🏷 <input class="nt-pad-tags" placeholder="태그 (쉼표로 구분)" aria-label="태그"></label>
              <label>📂 <select class="nt-pad-parent" aria-label="넣을 위치">${parentOptions(opts.parent || '')}</select></label>
            </div>
          </div>
          <div class="nt-pad-foot">
            <span class="nt-count">0자</span><span class="nt-sp"></span>
            <button class="nt-btn" data-a="close">취소 <kbd>Esc</kbd></button>
            <button class="nt-btn primary" data-a="save">저장 <kbd>Ctrl+S</kbd></button>
          </div>
        </div>
      </div>`);
    shield(pad);
    document.body.appendChild(pad);
    const $t = pad.querySelector('.nt-pad-title'), $b = pad.querySelector('.nt-pad-text'), $g = pad.querySelector('.nt-pad-tags'), $p = pad.querySelector('.nt-pad-parent'), $c = pad.querySelector('.nt-count');
    if (useDraft) { $t.value = draft.title || ''; $b.value = draft.body || ''; $g.value = draft.tags || ''; toast('쓰던 메모를 불러왔어요'); }
    if (opts.title) $t.value = opts.title;
    const count = () => { $c.textContent = $b.value.length.toLocaleString() + '자'; };
    const keepDraft = () => { try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ title: $t.value, body: $b.value, tags: $g.value })); } catch (e) {} count(); };
    [$t, $b, $g].forEach(i => i.addEventListener('input', keepDraft));
    count();
    function close(saved) {
      if (!saved && ($t.value.trim() || $b.value.trim())) toast('쓰던 내용은 임시 저장해 뒀어요. 다시 memo 를 치면 이어서 쓸 수 있어요');
      pad.remove(); pad = null; opts.onClose && opts.onClose(saved);
    }
    function save() {
      if (!$t.value.trim() && !$b.value.trim()) { toast('비어 있는 메모는 저장하지 않아요'); $b.focus(); return; }
      const firstLine = $b.value.trim().split('\n')[0].replace(/^#+\s*/, '').slice(0, 40);
      const p = createPage({ title: $t.value.trim() || firstLine, body: $b.value, tags: parseTags($g.value), parent: $p.value || null, icon: '📝' });
      try { localStorage.removeItem(DRAFT_KEY); } catch (e) {}
      close(true);
      opts.onSave && opts.onSave(p);
    }
    pad.addEventListener('click', e => {
      const a = e.target.closest('[data-a]'); if (a) { a.dataset.a === 'save' ? save() : close(false); return; }
      if (e.target === pad) close(false);
    });
    pad.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); }
      else if (e.key === 'Escape') { e.preventDefault(); close(false); }
    });
    setTimeout(() => (opts.title || useDraft ? $b : $t).focus(), 30);
  }

  // =========================================================
  //  메모 모음 (노션처럼): 왼쪽 목록 + 오른쪽 페이지
  // =========================================================
  let ws = null;
  const view = { mode: 'home', id: null, tag: null, query: '', open: new Set(), editing: false };

  function openWorkspace(id, opts) {
    opts = opts || {};
    if (!ws) buildWorkspace(opts.onClose);
    if (id && byId(id)) { view.mode = 'page'; view.id = id; pathOf(byId(id)).forEach(p => view.open.add(p.id)); }
    else if (!id) { view.mode = view.mode === 'page' && byId(view.id) && !byId(view.id).trashed ? 'page' : 'home'; }
    view.editing = false;
    renderAll();
    ws.classList.add('on');
    document.documentElement.classList.add('nt-lock');
  }
  function closeWorkspace() {
    if (!ws) return;
    commitEdit();
    ws.classList.remove('on', 'side-open');
    document.documentElement.classList.remove('nt-lock');
    ws._onClose && ws._onClose();
  }

  function buildWorkspace(onClose) {
    ws = el(`
      <div class="nt-overlay nt-ws" role="dialog" aria-modal="true" aria-label="메모 모음">
        <div class="nt-win nt-ws-win">
          <div class="nt-titlebar">
            <button class="nt-icon-btn nt-menu-btn" data-a="side" aria-label="목록 열기">☰</button>
            <span class="nt-dots"><i></i><i></i><i></i></span><b>📒 notes</b>
            <span class="nt-sp"></span>
            <div class="nt-more">
              <button class="nt-icon-btn" data-a="more" aria-label="더보기 (백업)" title="백업 · 내보내기" aria-haspopup="true">⚙</button>
              <div class="nt-more-menu" hidden>
                <button data-a="export">💾 백업 내보내기 (.json)</button>
                <button data-a="import">📥 백업 가져오기</button>
                <button data-a="export-md">📄 이 페이지를 .md 로 저장</button>
              </div>
            </div>
            <button class="nt-x" data-a="close" aria-label="닫기">✕</button>
          </div>
          <div class="nt-ws-body">
            <aside class="nt-side" aria-label="페이지 목록">
              <div class="nt-search"><span>🔍</span><input type="search" placeholder="검색" aria-label="메모 검색"></div>
              <button class="nt-new" data-a="new">＋ 새 페이지</button>
              <nav class="nt-nav"></nav>
            </aside>
            <main class="nt-main"></main>
          </div>
        </div>
        <input type="file" accept="application/json,.json" class="nt-file" hidden>
      </div>`);
    ws._onClose = onClose;
    shield(ws);
    document.body.appendChild(ws);

    ws.querySelector('.nt-search input').addEventListener('input', e => { view.query = e.target.value.trim(); if (view.query) { view.mode = 'search'; } else if (view.mode === 'search') view.mode = 'home'; renderMain(); renderSide(); });
    ws.querySelector('.nt-file').addEventListener('change', importFile);
    ws.addEventListener('click', onClick);
    ws.addEventListener('change', onChange);
    ws.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (!ws.querySelector('.nt-more-menu').hidden) { ws.querySelector('.nt-more-menu').hidden = true; return; }
        if (view.editing) { commitEdit(); showDoc(); return; }
        if (ws.querySelector('.nt-emoji')) { ws.querySelector('.nt-emoji').remove(); return; }
        closeWorkspace();
      }
    });
  }

  function go(mode, id) {
    commitEdit();
    view.mode = mode; view.id = id || null; view.editing = false;
    if (mode !== 'search') { view.query = ''; const s = ws.querySelector('.nt-search input'); if (s) s.value = ''; }
    if (id && byId(id)) pathOf(byId(id)).forEach(p => view.open.add(p.id));
    ws.classList.remove('side-open');
    renderAll();
    ws.querySelector('.nt-main').scrollTop = 0;
  }
  function renderAll() { renderSide(); renderMain(); }

  // ----- 왼쪽 목록 -----
  function renderSide() {
    const nav = ws.querySelector('.nt-nav');
    const favs = alive().filter(p => p.fav).sort((a, b) => b.updated - a.updated);
    const tags = {}; alive().forEach(p => p.tags.forEach(t => tags[t] = (tags[t] || 0) + 1));
    const trashN = db.pages.filter(p => p.trashed && !(p.parent && byId(p.parent) && byId(p.parent).trashed)).length;
    const item = (p, depth) => {
      const kids = children(p.id), open = view.open.has(p.id);
      return `<div class="nt-item${view.mode === 'page' && view.id === p.id ? ' on' : ''}" style="--d:${depth}">
        <button class="nt-tog${kids.length ? '' : ' empty'}" data-a="toggle" data-id="${p.id}" aria-label="${open ? '접기' : '펼치기'}">${kids.length ? (open ? '▾' : '▸') : '•'}</button>
        <button class="nt-link" data-a="page" data-id="${p.id}"><span class="nt-ic">${esc(p.icon)}</span><span class="nt-tt">${esc(title(p))}</span></button>
        <button class="nt-add" data-a="child" data-id="${p.id}" aria-label="하위 페이지 추가" title="하위 페이지 추가">＋</button>
      </div>` + (open ? kids.map(k => item(k, depth + 1)).join('') : '');
    };
    nav.innerHTML =
      `<button class="nt-item nt-flat${view.mode === 'home' ? ' on' : ''}" data-a="home"><span class="nt-ic">🏠</span><span class="nt-tt">홈</span></button>` +
      (favs.length ? `<div class="nt-sec">⭐ 즐겨찾기</div>` + favs.map(p => `<button class="nt-item nt-flat${view.mode === 'page' && view.id === p.id ? ' on' : ''}" data-a="page" data-id="${p.id}"><span class="nt-ic">${esc(p.icon)}</span><span class="nt-tt">${esc(title(p))}</span></button>`).join('') : '') +
      `<div class="nt-sec">📄 페이지</div>` + (children(null).map(p => item(p, 0)).join('') || '<p class="nt-empty-s">아직 페이지가 없어요</p>') +
      (Object.keys(tags).length ? `<div class="nt-sec">🏷 태그</div><div class="nt-tags">` + Object.keys(tags).sort().map(t => `<button class="nt-chip${view.mode === 'tag' && view.tag === t ? ' on' : ''}" data-a="tag" data-tag="${esc(t)}">#${esc(t)} <small>${tags[t]}</small></button>`).join('') + '</div>' : '') +
      `<div class="nt-sec-gap"></div><button class="nt-item nt-flat${view.mode === 'trash' ? ' on' : ''}" data-a="trash"><span class="nt-ic">🗑</span><span class="nt-tt">휴지통</span>${trashN ? `<small class="nt-badge">${trashN}</small>` : ''}</button>` +
      (storageOk ? '' : '<p class="nt-warn">⚠ 이 브라우저에서는 저장이 안 돼요 (사생활 보호 모드?)</p>');
  }

  // ----- 오른쪽 화면 -----
  function card(p) {
    const preview = p.body.replace(/[#>*`~\[\]-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 70);
    return `<button class="nt-card" data-a="page" data-id="${p.id}"><span class="nt-card-ic">${esc(p.icon)}</span><b>${esc(title(p))}</b><span class="nt-card-pv">${esc(preview) || '<i>빈 페이지</i>'}</span><small>${ago(p.updated)}${p.tags.length ? ' · #' + p.tags.map(esc).join(' #') : ''}</small></button>`;
  }
  function renderMain() {
    const main = ws.querySelector('.nt-main');
    const pages = alive();
    if (view.mode === 'page') {
      const p = byId(view.id);
      if (!p || p.trashed) { view.mode = 'home'; return renderMain(); }
      return renderPage(main, p);
    }
    if (view.mode === 'search') {
      const q = view.query.toLowerCase();
      const hits = pages.filter(p => (p.title + '\n' + p.body + '\n' + p.tags.join(' ')).toLowerCase().includes(q)).sort((a, b) => b.updated - a.updated);
      main.innerHTML = `<div class="nt-page nt-list"><h1 class="nt-h">🔍 “${esc(view.query)}” 검색 결과 <small>${hits.length}개</small></h1><div class="nt-cards">${hits.map(card).join('') || '<p class="nt-empty">찾는 메모가 없어요</p>'}</div></div>`;
      return;
    }
    if (view.mode === 'tag') {
      const hits = pages.filter(p => p.tags.includes(view.tag)).sort((a, b) => b.updated - a.updated);
      main.innerHTML = `<div class="nt-page nt-list"><h1 class="nt-h">🏷 #${esc(view.tag)} <small>${hits.length}개</small></h1><div class="nt-cards">${hits.map(card).join('')}</div></div>`;
      return;
    }
    if (view.mode === 'trash') {
      const t = db.pages.filter(p => p.trashed && !(p.parent && byId(p.parent) && byId(p.parent).trashed)).sort((a, b) => b.updated - a.updated);
      main.innerHTML = `<div class="nt-page nt-list"><h1 class="nt-h">🗑 휴지통 <small>${t.length}개</small></h1>
        <p class="nt-sub">되살리거나 완전히 지울 수 있어요. 하위 페이지도 같이 움직여요.</p>
        ${t.length ? `<div class="nt-trash">${t.map(p => `<div class="nt-trash-row"><span>${esc(p.icon)} ${esc(title(p))}</span><small>${ago(p.updated)}</small><button class="nt-btn" data-a="restore" data-id="${p.id}">되살리기</button><button class="nt-btn danger" data-a="destroy" data-id="${p.id}">완전히 삭제</button></div>`).join('')}</div>
        <button class="nt-btn danger" data-a="empty-trash">휴지통 비우기</button>` : '<p class="nt-empty">휴지통이 비어 있어요</p>'}</div>`;
      return;
    }
    // 홈
    const recent = pages.slice().sort((a, b) => b.updated - a.updated).slice(0, 9);
    const hour = new Date().getHours();
    const hi = hour < 6 ? '늦은 밤이에요 🌙' : hour < 12 ? '좋은 아침이에요 ☀️' : hour < 18 ? '좋은 오후예요 ☂️' : '좋은 저녁이에요 🌙';
    main.innerHTML = `<div class="nt-page nt-list">
      <p class="nt-eyebrow">▶ notes</p><h1 class="nt-h">${hi}</h1>
      <p class="nt-sub">페이지 ${pages.length}개 · 할 일 ${countTodos(pages)}</p>
      <div class="nt-quick"><button class="nt-btn primary" data-a="new">＋ 새 페이지</button><button class="nt-btn" data-a="new-todo">✅ 할 일 목록</button><button class="nt-btn" data-a="new-diary">🌙 오늘 일기</button></div>
      <h2 class="nt-h2">최근에 고친 페이지</h2>
      <div class="nt-cards">${recent.map(card).join('') || '<p class="nt-empty">아직 메모가 없어요. ＋ 새 페이지로 시작해 보세요</p>'}</div></div>`;
  }
  function countTodos(pages) {
    let all = 0, done = 0;
    pages.forEach(p => p.body.split('\n').forEach(l => { const m = l.match(/^\s*[-*] \[( |x|X)\]/); if (m) { all++; if (m[1] !== ' ') done++; } }));
    return all ? `${done}/${all} 완료` : '없음';
  }

  function renderPage(main, p) {
    const crumbs = pathOf(p).map((x, i, arr) => i === arr.length - 1 ? `<span>${esc(x.icon)} ${esc(title(x))}</span>` : `<button data-a="page" data-id="${x.id}">${esc(x.icon)} ${esc(title(x))}</button>`).join('<i>/</i>');
    const kids = children(p.id);
    main.innerHTML = `<div class="nt-page">
      <div class="nt-crumbs">${crumbs}</div>
      <div class="nt-tools">
        <button class="nt-icon-btn${p.fav ? ' on' : ''}" data-a="fav" title="즐겨찾기" aria-pressed="${p.fav}">${p.fav ? '★' : '☆'}</button>
        <button class="nt-icon-btn" data-a="child" data-id="${p.id}" title="하위 페이지 추가">＋</button>
        <button class="nt-icon-btn" data-a="move" title="위치 옮기기">📂</button>
        <button class="nt-icon-btn" data-a="del" title="휴지통으로">🗑</button>
      </div>
      <button class="nt-big-ic" data-a="icon" aria-label="아이콘 바꾸기">${esc(p.icon)}</button>
      <input class="nt-title" value="${esc(p.title)}" placeholder="제목 없음" maxlength="120" aria-label="제목">
      <div class="nt-props">
        <div class="nt-prop"><span>🏷 태그</span><div class="nt-tagbox">${p.tags.map(t => `<span class="nt-chip">#${esc(t)}<button data-a="untag" data-tag="${esc(t)}" aria-label="${esc(t)} 태그 빼기">×</button></span>`).join('')}<input class="nt-tag-in" placeholder="${p.tags.length ? '+' : '태그 추가 (엔터)'}" aria-label="태그 추가"></div></div>
        <div class="nt-prop"><span>🕐 수정</span><em>${fmt(p.updated)}</em></div>
        <div class="nt-prop"><span>✨ 만듦</span><em>${fmt(p.created)}</em></div>
        <div class="nt-move" hidden><span>📂 위치</span><select class="nt-parent-sel" aria-label="상위 페이지">${parentOptions(p.parent || '', p.id)}</select></div>
      </div>
      <div class="nt-doc${p.body.trim() ? '' : ' empty'}" data-a="edit" tabindex="0" role="textbox" aria-label="본문 (누르면 편집)">${p.body.trim() ? render(p.body) : '<p class="nt-ph">여기를 눌러 내용을 적어 보세요…</p>'}</div>
      <div class="nt-editor" hidden><textarea class="nt-text" aria-label="본문 편집"></textarea><div class="nt-editor-bar"><span>자동 저장돼요 · <kbd>Esc</kbd> 로 마치기</span><button class="nt-btn primary" data-a="done">완료</button></div></div>
      <div class="nt-children"><div class="nt-h2">하위 페이지 <button class="nt-mini" data-a="child" data-id="${p.id}">＋ 추가</button></div>${kids.length ? `<div class="nt-cards">${kids.map(card).join('')}</div>` : ''}</div>
    </div>`;
    const $title = main.querySelector('.nt-title');
    let tt;
    $title.addEventListener('input', () => { clearTimeout(tt); tt = setTimeout(() => { update(p, { title: $title.value }); renderSide(); }, 250); });
    $title.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); startEdit(); } });
    const $tag = main.querySelector('.nt-tag-in');
    $tag.addEventListener('keydown', e => {
      if ((e.key === 'Enter' || e.key === ',') && $tag.value.trim()) {
        e.preventDefault(); update(p, { tags: parseTags(p.tags.join(',') + ',' + $tag.value) }); renderAll(); ws.querySelector('.nt-tag-in').focus();
      } else if (e.key === 'Backspace' && !$tag.value && p.tags.length) { update(p, { tags: p.tags.slice(0, -1) }); renderAll(); ws.querySelector('.nt-tag-in').focus(); }
    });
    main.querySelector('.nt-doc').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); startEdit(); } });
    if (view.editing) startEdit();
  }

  // ----- 본문 편집 (누르면 바로 고치고, 자동 저장) -----
  let saveT;
  function startEdit() {
    const p = byId(view.id); if (!p) return;
    const main = ws.querySelector('.nt-main');
    const doc = main.querySelector('.nt-doc'), ed = main.querySelector('.nt-editor'), ta = main.querySelector('.nt-text');
    view.editing = true;
    doc.hidden = true; ed.hidden = false;
    if (ta.value !== p.body) ta.value = p.body;
    const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.max(ta.scrollHeight, 220) + 'px'; };
    grow();
    ta.oninput = () => { grow(); clearTimeout(saveT); saveT = setTimeout(() => update(p, { body: ta.value }), 400); };
    ta.onkeydown = e => {
      // 목록을 쓰다가 엔터를 치면 다음 줄에도 "- " 이어 붙이기
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        const before = ta.value.slice(0, ta.selectionStart), line = before.split('\n').pop();
        const m = line.match(/^(\s*)([-*] \[[ xX]\] |[-*] |(\d+)[.)] )(.*)$/);
        if (m) {
          e.preventDefault();
          if (!m[4].trim()) { // 빈 항목에서 엔터 → 목록 끝내기
            const start = ta.selectionStart - line.length;
            ta.setRangeText('', start, ta.selectionStart, 'end');
          } else {
            const next = m[3] ? (parseInt(m[3], 10) + 1) + m[2].slice(m[3].length) : m[2].replace(/\[[xX]\]/, '[ ]');
            ta.setRangeText('\n' + m[1] + next, ta.selectionStart, ta.selectionEnd, 'end');
          }
          ta.oninput();
        }
      } else if (e.key === 'Tab') {
        e.preventDefault(); ta.setRangeText('  ', ta.selectionStart, ta.selectionEnd, 'end'); ta.oninput();
      }
    };
    ta.focus();
  }
  // 편집을 마치고 보기 화면으로 (제목·태그 칸의 커서는 그대로 둔다)
  function showDoc() {
    const p = byId(view.id), main = ws.querySelector('.nt-main');
    const doc = main.querySelector('.nt-doc'), ed = main.querySelector('.nt-editor');
    if (!p || !doc) return;
    doc.classList.toggle('empty', !p.body.trim());
    doc.innerHTML = p.body.trim() ? render(p.body) : '<p class="nt-ph">여기를 눌러 내용을 적어 보세요…</p>';
    doc.hidden = false; ed.hidden = true;
    const em = main.querySelectorAll('.nt-prop em'); if (em[0]) em[0].textContent = fmt(p.updated);
  }
  function commitEdit() {
    if (!ws || !view.editing) return;
    const ta = ws.querySelector('.nt-text'), p = byId(view.id);
    clearTimeout(saveT);
    if (ta && p && ta.value !== p.body) update(p, { body: ta.value });
    view.editing = false;
  }

  // ----- 버튼 처리 -----
  function onClick(e) {
    const menu = ws.querySelector('.nt-more-menu');
    if (!e.target.closest('.nt-more')) menu.hidden = true;
    const pick = e.target.closest('[data-emoji]');
    if (pick) { const p = byId(view.id); update(p, { icon: pick.dataset.emoji }); renderAll(); return; }
    if (!e.target.closest('.nt-emoji') && !e.target.closest('[data-a="icon"]')) { const em = ws.querySelector('.nt-emoji'); if (em) em.remove(); }
    if (e.target.closest('.nt-doc label')) return; // 체크박스는 change 이벤트에서 처리
    if (e.target.closest('.nt-doc a')) return; // 링크는 그대로 열기
    const a = e.target.closest('[data-a]');
    if (!a) {
      if (view.editing && !e.target.closest('.nt-editor')) { commitEdit(); showDoc(); }
      return;
    }
    const id = a.dataset.id, p = byId(view.id);
    switch (a.dataset.a) {
      case 'close': closeWorkspace(); break;
      case 'side': ws.classList.toggle('side-open'); break;
      case 'more': menu.hidden = !menu.hidden; break;
      case 'home': go('home'); break;
      case 'trash': go('trash'); break;
      case 'tag': view.tag = a.dataset.tag; go('tag'); break;
      case 'page': go('page', id); break;
      case 'toggle': if (view.open.has(id)) view.open.delete(id); else view.open.add(id); renderSide(); break;
      case 'new': { const np = createPage({}); go('page', np.id); setTimeout(() => ws.querySelector('.nt-title').focus(), 20); break; }
      case 'new-todo': { const np = createPage({ title: '할 일 목록', icon: '✅', body: '- [ ] ' }); go('page', np.id); startEdit(); break; }
      case 'new-diary': {
        const d = new Date(), t = `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()} 일기`;
        const np = createPage({ title: t, icon: '🌙', tags: ['일기'], body: '## 오늘 있었던 일\n- \n\n## 느낀 점\n' }); go('page', np.id); startEdit(); break;
      }
      case 'child': { const parent = id || view.id; view.open.add(parent); const np = createPage({ parent }); go('page', np.id); setTimeout(() => ws.querySelector('.nt-title').focus(), 20); toast('하위 페이지를 만들었어요'); break; }
      case 'fav': update(p, { fav: !p.fav }); renderAll(); break;
      case 'del': {
        const n = descendants(p.id).filter(x => !x.trashed).length;
        if (n && !confirm(`하위 페이지 ${n}개도 함께 휴지통으로 옮길까요?`)) break;
        trashPage(p.id); toast('휴지통으로 옮겼어요'); go(p.parent && byId(p.parent) && !byId(p.parent).trashed ? 'page' : 'home', p.parent); break;
      }
      case 'move': { const mv = ws.querySelector('.nt-move'); mv.hidden = !mv.hidden; if (!mv.hidden) mv.querySelector('select').focus(); break; }
      case 'icon': {
        const old = ws.querySelector('.nt-emoji'); if (old) { old.remove(); break; }
        const pop = el(`<div class="nt-emoji" role="listbox" aria-label="아이콘 고르기">${ICONS.map(i => `<button data-emoji="${i}">${i}</button>`).join('')}</div>`);
        a.after(pop); break;
      }
      case 'untag': update(p, { tags: p.tags.filter(t => t !== a.dataset.tag) }); renderAll(); break;
      case 'edit': startEdit(); break;
      case 'done': commitEdit(); showDoc(); break;
      case 'restore': restorePage(id); toast('되살렸어요'); renderAll(); break;
      case 'destroy': if (confirm('완전히 삭제하면 되돌릴 수 없어요. 지울까요?')) { destroyPage(id); renderAll(); } break;
      case 'empty-trash': if (confirm('휴지통의 페이지를 모두 완전히 삭제할까요?')) { db.pages.filter(x => x.trashed).forEach(x => destroyPage(x.id)); renderAll(); } break;
      case 'export': menu.hidden = true; download(`eleven-notes-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(db, null, 2), 'application/json'); toast('백업 파일을 내려받았어요'); break;
      case 'import': menu.hidden = true; ws.querySelector('.nt-file').click(); break;
      case 'export-md': {
        menu.hidden = true;
        if (view.mode !== 'page' || !p) { toast('페이지를 연 다음에 저장할 수 있어요'); break; }
        download((title(p).replace(/[\\/:*?"<>|]/g, '_') || 'note') + '.md', `# ${p.icon} ${title(p)}\n\n${p.tags.length ? '태그: ' + p.tags.map(t => '#' + t).join(' ') + '\n\n' : ''}${p.body}\n`, 'text/markdown');
        break;
      }
    }
  }
  function onChange(e) {
    // 보기 화면에서 체크박스를 누르면 원문의 [ ] / [x] 를 바꾼다
    if (e.target.matches('.nt-doc input[type=checkbox]')) {
      const p = byId(view.id), n = +e.target.dataset.line, lines = p.body.split('\n');
      lines[n] = lines[n].replace(/\[( |x|X)\]/, e.target.checked ? '[x]' : '[ ]');
      update(p, { body: lines.join('\n') });
      e.target.closest('li').classList.toggle('done', e.target.checked);
      return;
    }
    if (e.target.matches('.nt-parent-sel')) {
      const p = byId(view.id); update(p, { parent: e.target.value || null }); toast('위치를 옮겼어요'); renderAll();
    }
  }
  function importFile(e) {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const d = JSON.parse(r.result);
        if (!d || !Array.isArray(d.pages)) throw new Error('형식이 달라요');
        let added = 0, changed = 0;
        d.pages.forEach(x => {
          if (!x || typeof x.id !== 'string') return;
          const clean = { id: x.id, title: String(x.title || ''), icon: String(x.icon || '📄').slice(0, 8), body: String(x.body || ''), tags: Array.isArray(x.tags) ? x.tags.map(String).slice(0, 12) : [], parent: x.parent ? String(x.parent) : null, fav: !!x.fav, trashed: !!x.trashed, created: +x.created || Date.now(), updated: +x.updated || Date.now() };
          const cur = byId(clean.id);
          if (!cur) { db.pages.push(clean); added++; } else if (clean.updated > cur.updated) { Object.assign(cur, clean); changed++; }
        });
        persist(); renderAll(); toast(`가져왔어요: 새 페이지 ${added}개, 바뀐 페이지 ${changed}개`);
      } catch (err) { toast('백업 파일을 읽지 못했어요'); }
    };
    r.readAsText(f);
  }

  // 다른 탭에서 메모를 바꾸면 여기도 맞추기
  addEventListener('storage', e => { if (e.key === KEY) { load(); if (ws && ws.classList.contains('on') && !view.editing) renderAll(); } });

  // ---------- 밖에서 쓰는 기능 ----------
  window.ElevenNotes = {
    openNotepad, openWorkspace, render, esc,
    list: () => alive().sort((a, b) => b.updated - a.updated),
    get: byId,
    trash: id => trashPage(id),
    title,
    isOpen: () => !!(pad || (ws && ws.classList.contains('on'))),
    ago
  };
})();
