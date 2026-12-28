// 사이니지 관리자 화면
(() => {
  const S = window.Signage;
  // 화면 아래에 보일 제작자·문의처 (비워 두면 표시 안 함). 예: '제작 ○○초 ○○○ · 문의 abc@korea.kr'
  // 체험 모드(/?demo=1): 비밀번호 없이 예시 자료로 써 보기. 서버에는 아무것도 저장하지 않음
  const DEMO = new URLSearchParams(location.search).get('demo') === '1';
  // 파일 주소: 체험용 예시 파일(/demo/…)이나 체험 중 올린 파일(blob:)은 그대로, 나머지는 서버 파일
  const mediaSrc = (k) => (/^(\/|blob:|data:|https?:)/.test(k || '') ? k : '/media/' + k);
  const remember = (k, v) => { if (!DEMO) try { localStorage.setItem(k, v); } catch {} };

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  const IC = {
    download: '<path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 16v3a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 19v-3"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 19v-3"/>',
    image: '<rect x="3" y="4.5" width="18" height="15" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-9 9"/>',
    video: '<rect x="2.5" y="5.5" width="13.5" height="13" rx="2"/><path d="M16 10l5.5-3v10L16 14"/>',
    grip: '<circle cx="9" cy="6" r="1.2"/><circle cx="15" cy="6" r="1.2"/><circle cx="9" cy="12" r="1.2"/><circle cx="15" cy="12" r="1.2"/><circle cx="9" cy="18" r="1.2"/><circle cx="15" cy="18" r="1.2"/>',
    more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
    down: '<path d="M6 9l6 6 6-6"/>', up: '<path d="M18 15l-6-6-6 6"/>',
    ytplay: '<rect x="2.5" y="5.5" width="19" height="13" rx="3.5"/><path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor"/>',
    left: '<path d="M15 6l-6 6 6 6"/>', right: '<path d="M9 6l6 6-6 6"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M5.5 7l1 12.5A1.5 1.5 0 0 0 8 21h8a1.5 1.5 0 0 0 1.5-1.5l1-12.5M9 7V4.5h6V7"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    cal: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    text: '<path d="M4 6h16M4 12h16M4 18h10"/>',
    pencil: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    badge: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 15l3-4 3 3 2-2 3 3"/>',
    play: '<path d="M7 4.5v15l12-7.5z"/>',
    tv: '<rect x="2.5" y="4" width="19" height="12.5" rx="1.5"/><path d="M8 20.5h8M12 16.5v4"/>',
    frame: '<rect x="3" y="3" width="18" height="18" rx="2"/><rect x="7" y="7" width="10" height="10" rx="1"/>',
    sound: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', box: '<path d="M3 7.5L12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5l9 4.5 9-4.5M12 12v9"/>',
    history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7.5V12l3 2"/>',
  };
  const ic = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${IC[n] || ''}</svg>`;

  /* ================= 서버 통신 ================= */
  let token = localStorage.getItem('sg-admin-token') || '';
  async function api(path, opt = {}) {
    if (DEMO) return demoApi(path, opt);
    const headers = { ...(opt.headers || {}) };
    if (token) headers.authorization = 'Bearer ' + token;
    let body = opt.body;
    if (body && typeof body === 'object' && !(body instanceof Blob)) { body = JSON.stringify(body); headers['content-type'] = 'application/json'; }
    const r = await fetch(path, { method: opt.method || 'GET', headers, body, cache: 'no-store' });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && j.code === 'AUTH') { showLogin('로그인 시간이 지났어요. 다시 들어와 주세요.'); throw new Error('AUTH'); }
    if (!r.ok) { const e = new Error(j.error || `오류 (${r.status})`); e.status = r.status; e.code = j.code; throw e; }
    return j;
  }

  /* ---------- 체험 모드: 서버 대신 이 창 안에서만 답함 ---------- */
  let demoRev = 1;
  async function demoApi(path, opt = {}) {
    const m = opt.method || 'GET';
    await new Promise((r) => setTimeout(r, 150));
    if (path.startsWith('/api/yt')) return (await fetch(path)).json();
    if (path === '/api/state' && m === 'GET') {
      const r = await fetch('/demo/state.json', { cache: 'no-store' });
      return { state: await r.json(), rev: demoRev, appVersion: S.APP_VERSION };
    }
    if (path === '/api/state' && m === 'PUT') return { rev: ++demoRev, backupAt: null };
    if (path.startsWith('/api/status')) {
      if (m === 'DELETE') return { ok: true };
      const ago = (min) => new Date(Date.now() - min * 60e3).toISOString();
      const ua = 'Mozilla/5.0 (Linux; Android 12; Google TV) AppleWebKit/537.36 Chrome/120 Safari/537.36';
      return { now: new Date().toISOString(), devices: [
        { deviceId: 'demo-tv-a', code: 'DEMO01', at: ago(3), ua, app: S.APP_VERSION, slide: '늘봄 수강 신청 안내', sleeping: false },
        { deviceId: 'demo-tv-b', code: 'DEMO01', at: ago(12), ua, app: S.APP_VERSION, slide: '학예 발표회', sleeping: false },
        { deviceId: 'demo-tv-c', code: 'DEMO02', at: ago(95), ua, app: S.APP_VERSION, slide: '12월 학교 일정', sleeping: false },
      ] };
    }
    if (path === '/api/storage') {
      const total = state ? state.library.slides.reduce((a, x) => a + (x.size || 0), 0) : 0;
      return { total, count: state ? state.library.slides.length * 2 + 1 : 0, unused: [] };
    }
    if (path === '/api/storage/cleanup') return { removed: 0, freed: 0 };
    if (path === '/api/backups') return { backups: [] };
    throw new Error('체험 모드에서는 쓸 수 없는 기능이에요.');
  }

  /* ================= 상태 ================= */
  let state = null, rev = 0, curId = localStorage.getItem('sg-cur') || null, tab = 'slides';
  const cur = () => state.channels.find((c) => c.id === curId) || state.channels[0];

  /* ---------- 자료 구조 ----------
     세트와 슬라이드는 모든 화면이 함께 쓰는 '보관함'(state.library)에 하나만 있음.
     화면(채널)은 onSets(이 화면에 켤 세트 id 목록)만 가짐 → 화면을 새로 만들어도 기존 세트에서 골라 켜기만 하면 됨.
     코드 편의를 위해 ch.sets / ch.slides 는 보관함을 가리키도록 연결(저장할 때는 빠짐). */
  function attachLib(ch) {
    delete ch.sets; delete ch.slides;
    Object.defineProperty(ch, 'sets', { get: () => state.library.sets, set: (v) => (state.library.sets = v), enumerable: false, configurable: true });
    Object.defineProperty(ch, 'slides', { get: () => state.library.slides, set: (v) => (state.library.slides = v), enumerable: false, configurable: true });
  }
  function normalize() {
    if (!state.channels?.length) state.channels = [{ id: uid(), code: newCode(), name: '기본 화면', settings: {} }];
    if (!state.library) {
      // 예전 자료(화면마다 세트·슬라이드를 따로 가짐) → 보관함 하나로 합침
      const lib = { sets: [], slides: [] };
      for (const ch of state.channels) {
        const old = Array.isArray(ch.sets) && ch.sets.length ? ch.sets : [{ id: 'set-' + uid(), name: '기본', on: true }];
        const names = new Set(lib.sets.map((x) => x.name));
        for (const x of old) lib.sets.push({ id: x.id, name: names.has(x.name) ? `${x.name} (${ch.name})` : x.name });
        ch.onSets = old.filter((x) => x.on !== false).map((x) => x.id);
        for (const sl of ch.slides || []) { if (!old.some((x) => x.id === sl.setId)) sl.setId = old[0].id; lib.slides.push(sl); }
      }
      state.library = lib;
    }
    const lib = state.library;
    lib.sets = Array.isArray(lib.sets) ? lib.sets : [];
    lib.slides = Array.isArray(lib.slides) ? lib.slides : [];
    if (!lib.sets.length) lib.sets.push({ id: 'set-' + uid(), name: '기본' });
    lib.sets.forEach((x) => delete x.on);
    for (const sl of lib.slides) {
      sl.schedule = sl.schedule || {};
      if (sl.enabled === undefined) sl.enabled = true;
      if (!lib.sets.some((x) => x.id === sl.setId)) sl.setId = lib.sets[0].id;
    }
    for (const ch of state.channels) {
      ch.settings = S.settingsOf(ch);
      ch.onSets = Array.isArray(ch.onSets) ? ch.onSets.filter((id) => lib.sets.some((x) => x.id === id)) : [lib.sets[0].id];
      attachLib(ch);
    }
    sortBySets(state.channels[0]);
    if (!state.channels.some((c) => c.id === curId)) curId = state.channels[0].id;
  }
  // 이 화면에서 세트가 켜져 있나
  const isOn = (ch, x) => ch.onSets.includes(x.id);
  function setOn(ch, x, on) { ch.onSets = ch.onSets.filter((id) => id !== x.id); if (on) ch.onSets.push(x.id); }
  const setOnly = (ch, id) => (ch.onSets = [id]);
  // TV·미리보기·재생 계산용: 예전 모양(세트마다 on)으로 펼친 화면
  const viewOf = (ch) => Object.assign(clone(ch), { sets: ch.sets.map((x) => ({ id: x.id, name: x.name, schedule: x.schedule, on: isOn(ch, x) })), slides: ch.slides });

  function sortBySets(ch) {
    const order = new Map(ch.sets.map((x, i) => [x.id, i]));
    ch.slides = ch.slides.map((s, i) => ({ s, i })).sort((a, b) => (order.get(a.s.setId) - order.get(b.s.setId)) || a.i - b.i).map((x) => x.s);
  }
  const setById = (ch, id) => ch.sets.find((x) => x.id === id);
  // 세트 색 (‘바인더 색인’ 디자인에서 세트를 색으로 구분할 때 씀)
  const SET_COLORS = ['#2f6fdb', '#1f9d6b', '#e8710a', '#8e44c9', '#d6336c', '#0e9aa7', '#7a5c2e', '#4d5bd6'];
  const setColor = (ch, id) => SET_COLORS[Math.max(0, ch.sets.findIndex((x) => x.id === id)) % SET_COLORS.length];
  const slidesIn = (ch, id) => ch.slides.filter((s) => s.setId === id);
  const onSetNames = (ch) => ch.sets.filter((x) => isOn(ch, x)).map((x) => x.name);

  function newCode() {
    const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let c;
    do { c = Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => abc[n % abc.length]).join(''); }
    while (state?.channels?.some((x) => x.code === c));
    return c;
  }

  /* ================= 저장 ================= */
  let pendingSince = 0;
  let saveTimer = null, saving = false, seq = 0, savedSeq = 0, lastSavedAt = null, saveFailed = false;
  function changed(opts = {}) {
    seq++;
    clearTimeout(saveTimer);
    // KV는 같은 칸을 1초에 한 번만 쓸 수 있고 하루 쓰기 1,000번 한도가 있어 2.5초씩 묶어서 저장.
    // 쉬지 않고 계속 고치더라도 10초가 지나면 한 번은 저장함
    if (!pendingSince) pendingSince = Date.now();
    const wait = Math.max(0, Math.min(2500, pendingSince + 10000 - Date.now()));
    saveTimer = setTimeout(save, wait);
    setSaveState();
    if (opts.render) renderPanel();
    if (opts.header) renderHeader();
    pushPreview();
  }
  async function save() {
    if (saving) return;
    if (seq === savedSeq) return;
    saving = true; saveFailed = false; setSaveState();
    const mySeq = seq;
    pendingSince = 0;
    try {
      const r = await api('/api/state', { method: 'PUT', body: { state, rev } });
      rev = r.rev; state.rev = r.rev; state.backupAt = r.backupAt; savedSeq = mySeq; lastSavedAt = new Date();
      cacheState();
    } catch (e) {
      if (e.code === 'CONFLICT') showConflict();
      else if (e.message !== 'AUTH') saveFailed = true;
    } finally {
      saving = false; setSaveState();
      if (!saveFailed && seq !== savedSeq && !$('#banner').dataset.conflict) save();
    }
  }
  function setSaveState() {
    const el = $('#saveState');
    if (!el) return;
    el.className = 'save-state';
    if (saveFailed) { el.classList.add('bad'); el.innerHTML = `${ic('warn')} 저장 못 함 <button class="btn small" id="retrySave">다시 시도</button>`; $('#retrySave').onclick = save; }
    else if (saving || seq !== savedSeq) el.textContent = '저장 중…';
    else if (DEMO) el.textContent = '체험 중 · 저장 안 됨';
    else if (lastSavedAt) { el.classList.add('ok'); el.innerHTML = `${ic('check')} 저장됨 ${S.hm(lastSavedAt)}`; }
    else el.textContent = '';
  }
  function showConflict() {
    const b = $('#banner');
    b.dataset.conflict = '1';
    b.hidden = false;
    b.innerHTML = `${ic('warn')} <span><b>다른 PC나 다른 창에서 먼저 바뀌었어요.</b> 방금 고친 내용은 아직 저장되지 않았어요.</span>
      <button class="btn small" id="cfLoad">최신 내용 불러오기</button><button class="btn small" id="cfMine">내 내용으로 덮어쓰기</button>`;
    $('#cfLoad').onclick = async () => { clearBanner(); await loadState(); renderAll(); toast('최신 내용을 불러왔어요.'); };
    $('#cfMine').onclick = async () => {
      const r = await api('/api/state'); rev = Math.max(rev, r.rev || 0); clearBanner(); seq++; save();
    };
  }
  // 서버(배포된 앱) 버전이 이 화면보다 새것이면 알려 줌
  let newVersion = null;
  function checkVersion(server) {
    if (!server || server === S.APP_VERSION || newVersion === server) return;
    newVersion = server;
    const badge = $('#verBadge');
    if (badge) { badge.classList.add('new'); badge.title = `새 버전 v${server}이(가) 나왔어요`; }
    const b = $('#banner');
    if (b.dataset.conflict) return;
    b.hidden = false;
    b.innerHTML = `${ic('warn')} <span>새 버전 <b>v${esc(server)}</b>이 나왔어요. 지금 보고 있는 화면은 v${esc(S.APP_VERSION)}이에요.</span><button class="btn small" id="reloadNew">새로고침</button>`;
    $('#reloadNew').onclick = async () => { await save(); location.reload(); };
  }
  setInterval(async () => {
    try { const r = await fetch('/api/version', { cache: 'no-store' }); if (r.ok) checkVersion((await r.json()).version); } catch {}
  }, 10 * 60 * 1000);

  function clearBanner() { const b = $('#banner'); b.hidden = true; b.innerHTML = ''; delete b.dataset.conflict; }
  addEventListener('beforeunload', (e) => {
    if (seq !== savedSeq || uploads.some((u) => u.status === 'up' || u.status === 'wait')) { e.preventDefault(); e.returnValue = ''; }
  });

  function cacheState() {
    if (DEMO) return;
    try { localStorage.setItem('sg-state-cache', JSON.stringify({ rev, state })); } catch {}
  }

  /* ================= 로그인 ================= */
  function showLogin(msg) {
    token = ''; localStorage.removeItem('sg-admin-token');
    $('#app').hidden = true; $('#login').hidden = false;
    $('#loginErr').textContent = msg || '';
    setTimeout(() => $('#pw').focus(), 30);
  }
  $('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('#loginErr').textContent = '확인하는 중…';
    try {
      const r = await fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: $('#pw').value }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { $('#loginErr').textContent = j.error || '들어가지 못했어요.'; return; }
      token = j.token; localStorage.setItem('sg-admin-token', token);
      $('#pw').value = '';
      await start();
    } catch { $('#loginErr').textContent = '인터넷 연결을 확인해 주세요.'; }
  });
  $('#logoutBtn').onclick = () => (DEMO ? (location.href = '/') : showLogin('로그아웃했어요.'));
  $('#demoBtn').onclick = () => (location.href = '/?demo=1');
  $$('[data-ver]').forEach((el) => (el.textContent = 'v' + S.APP_VERSION)); // 첫 화면 버전 표시

  /* ---------- 첫 화면: 화면 코드로 TV 화면 바로 열기 ---------- */
  (function codeEntry() {
    const f = $('#codeForm'), inp = $('#codeIn'), errEl = $('#codeErr'), last = $('#codeLast');
    if (!f) return;
    let saved = '';
    try { saved = localStorage.getItem('sg-code') || ''; } catch {}
    if (/^[A-Z0-9]{6}$/.test(saved)) { last.hidden = false; last.innerHTML = `${ic('play')} 이 기기에서 보던 화면 열기 <b>${esc(saved)}</b>`; last.onclick = () => (location.href = '/' + saved); }
    inp.oninput = () => { const v = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (v !== inp.value) inp.value = v; errEl.textContent = ''; };
    f.onsubmit = async (e) => {
      e.preventDefault();
      const v = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (v.length !== 6) { errEl.textContent = '화면 코드 6자리를 넣어 주세요.'; inp.focus(); return; }
      if (/^DEMO0[12]$/.test(v)) { location.href = '/' + v; return; }
      errEl.textContent = '확인하는 중…';
      try {
        const r = await fetch('/api/play/' + v, { cache: 'no-store' });
        if (r.status === 404) { errEl.textContent = `‘${v}’ 화면이 없어요. 관리 화면 [TV 연결] 탭의 코드를 확인해 주세요.`; inp.select(); return; }
        if (!r.ok) throw new Error();
        location.href = '/' + v;
      } catch { errEl.textContent = '확인하지 못했어요. 인터넷 연결을 확인해 주세요.'; }
    };
  })();

  async function loadState() {
    const r = await api('/api/state');
    state = r.state; rev = r.rev || 0;
    checkVersion(r.appVersion);
    // KV는 바뀐 내용이 퍼지는 데 1분쯤 걸림 → 이 브라우저가 방금 저장한 내용이 더 새것이면 그것을 씀
    try {
      const c = JSON.parse(localStorage.getItem('sg-state-cache') || 'null');
      if (c && c.rev > rev) { state = c.state; rev = c.rev; }
    } catch {}
    normalize();
    seq = savedSeq = 0;
  }
  async function start() {
    try { await loadState(); }
    catch (e) { if (e.message !== 'AUTH') showLogin(e.message); return; }
    $('#login').hidden = true; $('#app').hidden = false;
    $('#ver').textContent = S.APP_VERSION;
    $('#verBadge').textContent = 'v' + S.APP_VERSION;
    if (DEMO) {
      $('#demoBar').hidden = false;
      $('#logoutBtn').textContent = '체험 끝내기';
      document.title = '사이니지 관리 (체험)';
    }
    renderAll();
    if (!rev) { seq++; save(); } // 처음 쓰는 경우 기본 화면 저장
    setTimeout(checkOffline, 1500);
  }

  /* ================= 화면 그리기 ================= */
  function renderAll() { renderHeader(); setTab(tab); pushPreview(true); }
  function renderHeader() {
    const sel = $('#chSelect');
    sel.innerHTML = state.channels.map((c) => `<option value="${c.id}" ${c.id === cur().id ? 'selected' : ''}>${esc(c.name)} · ${c.code}</option>`).join('') + '<option value="__new">＋ 새 화면 추가…</option>';
  }
  $('#chSelect').addEventListener('change', async (e) => {
    if (e.target.value === '__new') { e.target.value = cur().id; await addChannel(); return; }
    curId = e.target.value; remember('sg-cur', curId);
    selected.clear();
    openDetails.clear();
    previewDevice = null;
    renderPanel(); pushPreview(true);
  });

  $$('.tabs button').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
  function setTab(t) {
    tab = t;
    if (t !== 'slides') document.body.classList.remove('has-sel');
    $$('.tabs button').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === t ? 'true' : 'false'));
    $$('[data-panel]').forEach((p) => (p.hidden = p.dataset.panel !== t));
    renderPanel();
  }
  function renderPanel() {
    const p = $(`[data-panel="${tab}"]`);
    if (!p || !state) return;
    ({ slides: renderSlides, look: renderLook, tv: renderTv, manage: renderManage })[tab](p);
  }

  /* ================= 미리보기 ================= */
  const frame = $('#preview');
  let previewReady = false, previewT = null, previewDevice = null, previewLabel = '';
  addEventListener('message', (e) => {
    if (e.origin !== location.origin || e.source !== frame.contentWindow) return;
    if (e.data?.type === 'preview-ready') { previewReady = true; pushPreview(true); }
  });
  function pushPreview(now) {
    if (!previewReady || !state) return;
    clearTimeout(previewT);
    const view = previewDevice ? S.forDevice(viewOf(cur()), previewDevice) : viewOf(cur());
    const send = () => frame.contentWindow.postMessage({ type: 'channel', channel: clone(view), sleepPreview: $('#sleepPreview').checked, deviceName: previewDevice ? ((cur().devices || {})[previewDevice] || {}).name || '' : '', deviceId: previewDevice || '' }, location.origin);
    const tag = $('#previewAs');
    if (tag) { tag.hidden = !previewDevice; tag.innerHTML = previewDevice ? `‘${esc(previewLabel)}’ 기준으로 보는 중 <button class="btn small ghost" id="previewReset">원래대로</button>` : ''; const rb = $('#previewReset'); if (rb) rb.onclick = () => { previewDevice = null; pushPreview(true); }; }
    now ? send() : (previewT = setTimeout(send, 150));
  }
  $('#sleepPreview').addEventListener('change', () => pushPreview(true));
  function previewSlide(id) { if (previewReady) frame.contentWindow.postMessage({ type: 'goto', id }, location.origin); }

  /* ================= 알림·대화 상자 ================= */
  let toastT;
  function toast(msg, action, ms = 5000) {
    const t = $('#toast');
    t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button>${esc(action.label)}</button>` : ''}`;
    t.hidden = false;
    if (action) t.querySelector('button').onclick = () => { t.hidden = true; action.run(); };
    clearTimeout(toastT);
    toastT = setTimeout(() => (t.hidden = true), ms);
  }
  function ask({ title, text = '', ok = '확인', danger = false, input = null }) {
    return new Promise((res) => {
      const d = document.createElement('dialog');
      d.innerHTML = `<h3>${esc(title)}</h3>${text ? `<p>${text}</p>` : ''}${input !== null ? `<p><input class="inp" style="width:100%" value="${esc(input)}" maxlength="30"></p>` : ''}
        <div class="acts"><button class="btn" value="no">취소</button><button class="btn primary" value="yes">${esc(ok)}</button></div>`;
      if (danger) d.querySelector('[value=yes]').style.background = 'var(--bad)', d.querySelector('[value=yes]').style.borderColor = 'var(--bad)';
      document.body.appendChild(d);
      const inp = d.querySelector('input');
      const finish = (v) => { d.close(); d.remove(); res(v); };
      d.querySelector('[value=no]').onclick = () => finish(input !== null ? null : false);
      d.querySelector('[value=yes]').onclick = () => finish(input !== null ? inp.value.trim() : true);
      d.addEventListener('cancel', () => finish(input !== null ? null : false));
      if (inp) inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') finish(inp.value.trim()); });
      d.showModal();
      (inp || d.querySelector('[value=yes]')).focus();
      if (inp) inp.select();
    });
  }

  /* ================= 올리기 ================= */
  const uploads = []; // {id, name, pct, status, msg}
  const PART = 20 * 1024 * 1024;      // KV 한 칸 최대 25MB → 20MB씩 나눠 올림
  const MAX_FILE = 150 * 1024 * 1024; // 무료 저장 공간이 1GB라 파일 하나는 150MB까지
  const SPACE = 1e9;
  let spaceUsed = null;               // 올리기 전에 남은 공간 확인용
  const IMG_OK = /^image\/(jpeg|png|gif|webp|bmp|avif)$/;
  const VID_OK = /^video\/(mp4|webm|quicktime)$/;

  function fmtSize(b) { return b >= 1e9 ? (b / 1e9).toFixed(1) + 'GB' : b >= 1e6 ? (b / 1e6).toFixed(1) + 'MB' : Math.max(1, Math.round(b / 1e3)) + 'KB'; }
  function fmtDur(sec) { sec = Math.round(sec || 0); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; }

  function loadImage(src) {
    return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('사진을 열 수 없어요')); i.src = src; });
  }
  function canvasBlob(img, maxW, maxH, type = 'image/jpeg', q = 0.85) {
    const w0 = img.naturalWidth || img.videoWidth, h0 = img.naturalHeight || img.videoHeight;
    const k = Math.min(1, maxW / w0, maxH / h0);
    const c = document.createElement('canvas');
    c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return new Promise((res) => c.toBlob(res, type, q));
  }
  async function prepare(file) {
    const type = file.type || '';
    if (/heic|heif/i.test(type) || /\.(heic|heif)$/i.test(file.name)) throw new Error('아이폰 HEIC 사진은 TV에서 보이지 않아요. JPG로 바꿔서 올려 주세요(사진 앱 → 공유 → JPG로 저장).');
    if (IMG_OK.test(type)) {
      const url = URL.createObjectURL(file);
      try {
        const img = await loadImage(url);
        let w = img.naturalWidth, h = img.naturalHeight, main = file;
        // 4K보다 큰 사진은 줄여서 올림 (TV 메모리·저장공간 아끼기). 움직이는 GIF는 그대로.
        // 1920×1080보다 큰 사진은 줄여서 올림 (무료 저장 공간 1GB 아끼기). 움직이는 GIF는 그대로.
        if (type !== 'image/gif' && (w > 1920 || h > 1080)) {
          const outType = type === 'image/png' ? 'image/png' : 'image/jpeg';
          main = await canvasBlob(img, 1920, 1080, outType, 0.88);
          main.name = file.name.replace(/\.\w+$/, outType === 'image/png' ? '.png' : '.jpg');
          const k = Math.min(1920 / w, 1080 / h); w = Math.round(w * k); h = Math.round(h * k);
        }
        const thumb = await canvasBlob(img, 480, 270);
        return { kind: 'image', main, thumb, w, h, dur: 0 };
      } finally { URL.revokeObjectURL(url); }
    }
    if (VID_OK.test(type) || /\.(mp4|webm|mov|m4v)$/i.test(file.name)) {
      const url = URL.createObjectURL(file);
      const v = document.createElement('video');
      v.muted = true; v.preload = 'auto'; v.playsInline = true; v.src = url;
      try {
        await new Promise((res, rej) => { v.onloadedmetadata = res; v.onerror = () => rej(new Error('이 영상은 브라우저에서 재생할 수 없는 형식이에요. MP4(H.264)로 바꿔서 올려 주세요.')); setTimeout(() => rej(new Error('영상 정보를 읽지 못했어요.')), 20000); });
        const dur = v.duration;
        if (!v.videoWidth) throw new Error('영상 화면을 읽지 못했어요. MP4(H.264)로 바꿔서 올려 주세요.');
        v.currentTime = Math.min(1.5, dur / 3);
        await new Promise((res) => { v.onseeked = res; setTimeout(res, 4000); });
        const thumb = await canvasBlob(v, 480, 270);
        return { kind: 'video', main: file, thumb, w: v.videoWidth, h: v.videoHeight, dur, mov: /quicktime/.test(type) || /\.mov$/i.test(file.name) };
      } finally { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); }
    }
    throw new Error('사진(JPG·PNG·GIF·WEBP)이나 영상(MP4·WEBM)만 올릴 수 있어요.');
  }
  function sendPart(q, blob, onProgress) {
    return new Promise((res, rej) => {
      const x = new XMLHttpRequest();
      x.open('PUT', '/api/upload/part?' + q);
      x.setRequestHeader('authorization', 'Bearer ' + token);
      x.upload.onprogress = (e) => onProgress(e.loaded);
      x.onload = () => { try { const j = JSON.parse(x.responseText); x.status < 300 ? res(j) : rej(new Error(j.error || '올리기 실패')); } catch { rej(new Error('올리기 실패')); } };
      x.onerror = () => rej(new Error('인터넷 연결이 끊겼어요'));
      x.send(blob);
    });
  }
  async function putFile(blob, name, type, onProgress = () => {}) {
    if (DEMO) { onProgress(blob.size); return URL.createObjectURL(blob); } // 체험: 이 창 안에서만 보임
    const st = await api('/api/upload/start', { method: 'POST', body: { name, type, size: blob.size } });
    let done = 0;
    try {
      const n = Math.max(1, Math.ceil(blob.size / PART));
      for (let i = 0; i < n; i++) {
        const piece = blob.slice(i * PART, Math.min(blob.size, (i + 1) * PART));
        const q = new URLSearchParams({ key: st.key, uploadId: st.uploadId, part: i + 1 });
        let tries = 0, part;
        for (;;) {
          try { part = await sendPart(q, piece, (l) => onProgress(i * PART + l)); break; }
          catch (e) { if (++tries >= 3) throw e; await new Promise((r) => setTimeout(r, 1500 * tries)); }
        }
        done = i + 1;
      }
      await api('/api/upload/complete', { method: 'POST', body: { key: st.key, size: blob.size, type, parts: n, chunk: PART } });
      if (spaceUsed !== null) spaceUsed += blob.size;
      return st.key;
    } catch (e) {
      api('/api/upload/abort', { method: 'POST', body: { key: st.key, parts: done } }).catch(() => {});
      throw e;
    }
  }

  let uploading = false;
  function addFiles(files, toSet = null) {
    const chId = cur().id;
    const setId = toSet || uploadSetId;
    for (const f of files) uploads.push({ id: uid(), file: f, chId, setId, name: f.name, pct: 0, status: 'wait', msg: '기다리는 중' });
    renderUploads();
    runUploads();
  }
  async function runUploads() {
    if (uploading) return;
    uploading = true;
    try {
      for (;;) {
        const u = uploads.find((x) => x.status === 'wait');
        if (!u) break;
        u.status = 'up'; u.msg = '준비 중…'; drawUpload(u);
        try {
          const p = await prepare(u.file);
          if (p.main.size > MAX_FILE) throw new Error(`파일이 너무 커요(${fmtSize(p.main.size)}). 무료 저장 공간(1GB)을 아끼려고 150MB까지만 받아요. 영상 길이를 줄이거나 1080p로 다시 저장해 주세요.`);
          if (spaceUsed === null) { try { spaceUsed = (await api('/api/storage')).total; } catch { spaceUsed = 0; } }
          if (spaceUsed + p.main.size > SPACE * 0.97) throw new Error(`저장 공간이 모자라요(지금 ${fmtSize(spaceUsed)} / 1GB). [관리 → 저장 공간]에서 쓰지 않는 파일을 정리하거나, 안 쓰는 슬라이드를 지워 주세요.`);
          const total = p.main.size + p.thumb.size;
          u.msg = fmtSize(p.main.size);
          const mainKey = await putFile(p.main, p.main.name || u.file.name, p.main.type || u.file.type, (l) => { u.pct = Math.round((l / total) * 100); drawUpload(u); });
          const thumbKey = await putFile(p.thumb, 'thumb.jpg', 'image/jpeg');
          const slide = {
            id: uid(), key: mainKey, thumbKey, type: p.kind, name: u.file.name.replace(/\.\w+$/, ''), size: p.main.size,
            w: p.w, h: p.h, dur: p.dur, enabled: true, seconds: null, fit: null, sound: null, schedule: {}, addedAt: new Date().toISOString(),
          };
          const ch = state.channels.find((c) => c.id === u.chId) || cur();
          slide.setId = setById(ch, u.setId) ? u.setId : ch.sets[0].id;
          ch.slides.push(slide);
          sortBySets(ch);
          u.status = 'done'; u.pct = 100; u.msg = p.mov ? '올림 · MOV 영상은 TV에 따라 안 나올 수 있어요' : '올림 ✓';
          changed({ render: tab === 'slides' });
          setTimeout(() => { const i = uploads.indexOf(u); if (i >= 0 && u.status === 'done') { uploads.splice(i, 1); renderUploads(); } }, p.mov ? 12000 : 3000);
        } catch (e) {
          if (e.message === 'AUTH') { u.status = 'wait'; break; }
          u.status = 'fail'; u.msg = e.message;
        }
        drawUpload(u);
      }
    } finally { uploading = false; }
  }
  function uploadHtml(u) {
    return `<div class="up-item ${u.status === 'done' ? 'done' : u.status === 'fail' ? 'fail' : ''}" data-up="${u.id}">
      <span>${esc(u.name)}</span><span class="msg">${esc(u.msg)}${u.status === 'up' && u.pct ? ` · ${u.pct}%` : ''}${u.status === 'fail' ? ` <button class="btn small" data-upx="${u.id}">닫기</button>` : ''}</span>
      <div class="bar"><i style="width:${u.pct}%"></i></div></div>`;
  }
  function drawUpload(u) {
    const el = document.querySelector(`[data-up="${u.id}"]`);
    if (el) el.outerHTML = uploadHtml(u);
  }
  function renderUploads() {
    const box = $('#uploads');
    if (box) box.innerHTML = uploads.map(uploadHtml).join('');
    drawSetUploading();
  }
  // 세트 제목 줄에 '올리는 중 n개' 표시 (세트에 끌어다 놓았을 때 진행 상황이 세트 옆에서도 보이게)
  function drawSetUploading() {
    $$('#slideList .set-sec[data-set]').forEach((sec) => {
      const n = uploads.filter((u) => u.setId === sec.dataset.set && (u.status === 'wait' || u.status === 'up')).length;
      let pill = sec.querySelector('.up-pill');
      if (!n) { if (pill) pill.remove(); return; }
      if (!pill) { pill = document.createElement('span'); pill.className = 'up-pill'; const h = sec.querySelector('.set-head .set-state'); h ? h.after(pill) : sec.querySelector('.set-head')?.appendChild(pill); }
      pill.innerHTML = `${ic('upload')} ${n}개 올리는 중`;
    });
  }
  document.addEventListener('click', (e) => {
    const x = e.target.closest('[data-upx]');
    if (x) { const i = uploads.findIndex((u) => u.id === x.dataset.upx); if (i >= 0) uploads.splice(i, 1); renderUploads(); }
  });
  $('#filePick').addEventListener('change', (e) => { addFiles(Array.from(e.target.files)); e.target.value = ''; });

  /* ================= 슬라이드 탭 ================= */
  const openDetails = new Set();
  const selected = new Set(); // 체크박스로 고른 슬라이드 id
  let lastChecked = null;       // Shift+클릭 범위 선택용
  let openMenu = null;

  function cycleSeconds(ch) {
    const st = ch.settings, now = new Date();
    const v = viewOf(ch);
    return ch.slides.filter((s) => S.isPlayable(s, now, v)).reduce((a, s) => a + (s.type === 'video' ? s.dur || 0 : s.type === 'youtube' ? s.seconds || 0 : s.seconds || st.interval), 0);
  }
  function fmtLong(sec) { sec = Math.round(sec); const m = Math.floor(sec / 60), s = sec % 60; return m ? `${m}분${s ? ' ' + s + '초' : ''}` : `${s}초`; }

  function selectBarHtml(ch) {
    const n = ch.slides.filter((s) => selected.has(s.id)).length;
    const all = n > 0 && n === ch.slides.length;
    return `<div class="selbar ${n ? 'active' : ''}" id="selbar">
      <label class="chk"><input type="checkbox" id="selAll" ${all ? 'checked' : ''}> 전체 선택</label>
      <span class="sel-count">${n ? `<b>${n}</b>개 골랐어요${n > 1 ? ' <span class="muted small-text">· 체크박스를 끌면 한꺼번에 옮겨져요</span>' : ''}` : '<span class="muted">체크해서 여러 개를 한꺼번에 지우거나 켜고 끌 수 있어요</span>'}</span>
      <span class="sel-acts" ${n ? '' : 'hidden'}>
        ${ch.sets.length > 1 ? `<span class="menu-wrap"><button class="btn small" data-bulk="mvset">${ic('box')} 세트로 옮기기 ▾</button></span><span class="menu-wrap"><button class="btn small" data-bulk="cpset">${ic('copy')} 세트에도 넣기 ▾</button></span>` : ''}
        <button class="btn small" data-bulk="on">켜기</button>
        <button class="btn small" data-bulk="off">끄기</button>
        <button class="btn small danger" data-bulk="del">${ic('trash')} 지우기</button>
        <button class="btn small ghost" data-bulk="clear">선택 해제</button>
      </span>
    </div>`;
  }
  // 체크만 바뀌었을 때는 목록 전체를 다시 그리지 않고 표시만 바꿈
  function refreshSelection() {
    const ch = cur();
    for (const id of [...selected]) if (!ch.slides.some((s) => s.id === id)) selected.delete(id);
    $$('#slideList .slide').forEach((row) => {
      const on = selected.has(row.dataset.id);
      row.classList.toggle('selected', on);
      const b = row.querySelector('input[data-sel]');
      if (b) b.checked = on;
    });
    updateSetChecks();
    const bar = $('#selbar');
    if (bar) { bar.outerHTML = selectBarHtml(ch); bindSelectBar(); }
  }
  // 세트 머리의 '모두 고르기' 체크: 전부 고르면 체크, 일부면 가운데 줄(−)
  function updateSetChecks() {
    const ch = cur();
    $$('#slideList .set-sec').forEach((sec) => {
      const cb = sec.querySelector('input[data-setall]');
      if (!cb) return;
      const ids = slidesIn(ch, sec.dataset.set).map((s) => s.id);
      const n = ids.filter((id) => selected.has(id)).length;
      cb.checked = ids.length > 0 && n === ids.length;
      cb.indeterminate = n > 0 && n < ids.length;
      sec.classList.toggle('all-picked', cb.checked);
    });
  }
  function bindSelectBar() {
    const bar = $('#selbar');
    document.body.classList.toggle('has-sel', !!bar && bar.classList.contains('active') && tab === 'slides');
    if (!bar) return;
    $('#selAll').onchange = (e) => {
      const ch = cur();
      if (e.target.checked) ch.slides.forEach((s) => selected.add(s.id)); else selected.clear();
      refreshSelection();
    };
    bar.querySelectorAll('[data-bulk]').forEach((b) => (b.onclick = (e) => {
      if (b.dataset.bulk === 'mvset' || b.dataset.bulk === 'cpset') { e.stopPropagation(); bulkSetMenu(b, b.dataset.bulk); }
      else bulk(b.dataset.bulk);
    }));
  }
  function bulkSetMenu(btn, mode) {
    closeMenu();
    const ch = cur();
    const m = document.createElement('div');
    m.className = 'menu';
    m.innerHTML = ch.sets.map((x) => `<button data-set="${x.id}">${ic(mode === 'mvset' ? 'box' : 'copy')} ‘${esc(x.name)}’${isOn(ch, x) ? '' : ' (꺼짐)'}</button>`).join('');
    btn.parentElement.appendChild(m);
    openMenu = m;
    const r = m.getBoundingClientRect();
    if (r.bottom > innerHeight - 8) { m.style.top = 'auto'; m.style.bottom = '100%'; }
    m.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-set]');
      if (!b) return;
      e.stopPropagation();
      closeMenu();
      const to = setById(ch, b.dataset.set);
      const picked = ch.slides.filter((s) => selected.has(s.id));
      if (mode === 'mvset') picked.forEach((s) => (s.setId = to.id));
      else picked.forEach((s) => ch.slides.push({ ...clone(s), id: uid(), setId: to.id }));
      sortBySets(ch);
      selected.clear();
      changed({ render: true });
      toast(`${picked.length}개를 ‘${to.name}’ 세트${mode === 'mvset' ? '로 옮겼어요' : '에도 넣었어요'}.`);
    });
  }
  function bulk(act) {
    const ch = cur();
    const picked = ch.slides.filter((s) => selected.has(s.id));
    if (act === 'clear') { selected.clear(); refreshSelection(); return; }
    if (!picked.length) return;
    if (act === 'on' || act === 'off') {
      picked.forEach((s) => (s.enabled = act === 'on'));
      changed({ render: true });
      toast(`${picked.length}개를 ${act === 'on' ? '켰어요' : '껐어요'}.`);
      return;
    }
    if (act === 'del') {
      // 지운 자리와 순서를 기억해 두었다가 되돌리기
      const removed = ch.slides.map((s, i) => ({ s, i })).filter((x) => selected.has(x.s.id));
      ch.slides = ch.slides.filter((s) => !selected.has(s.id));
      removed.forEach((x) => openDetails.delete(x.s.id));
      selected.clear();
      changed({ render: true });
      toast(`슬라이드 ${removed.length}개를 지웠어요.`, {
        label: '되돌리기',
        run: () => {
          const target = state.channels.find((c) => c.id === ch.id) || ch;
          for (const x of removed) target.slides.splice(Math.min(x.i, target.slides.length), 0, x.s);
          changed({ render: true });
          toast('되돌렸어요.');
        },
      }, 10000);
    }
  }

  const collapsedSets = new Set();
  const openSetSched = new Set(); // 기간·요일·시간 칸을 펼친 세트
  // 세트 상태 글씨: 켜짐 / 꺼짐 / 켜짐이지만 지금은 기간·요일·시간이 아니라 쉬는 중
  function setStateHtml(ch, x) {
    if (!isOn(ch, x)) return '<span class="set-state">꺼짐</span>';
    const rest = S.schedStatus(x.schedule, new Date());
    return rest ? `<span class="set-state rest" title="세트는 켜져 있지만 정해 둔 기간·요일·시간이 아니라서 지금은 TV에 나오지 않아요">${ic('clock')} 켜짐 · ${esc(rest.label)}</span>`
      : `<span class="set-state on">${ic('play')} 켜짐</span>`;
  }
  let uploadSetId = null;

  // 세트·슬라이드 목록 머리: 제목, [새 세트], 꼭 알아야 할 안내 (예전 위쪽 세트 카드는 아래 세트 묶음과 겹쳐서 없앰)
  function setsHeadHtml(ch) {
    const onCount = ch.sets.filter((x) => isOn(ch, x)).length;
    const perTv = Object.values(ch.devices || {}).filter((d) => Array.isArray(d.sets)).length;
    return `<div class="list-head">
        <h2>${ic('box')} 세트와 슬라이드 <span class="sub">‘${esc(ch.name)}’ 화면에는 <b>켜진 세트</b>만 나와요 · 세트와 슬라이드는 모든 화면이 함께 써요</span></h2>
        <div class="row lh-acts">
          <button class="btn small ghost" id="foldAll" title="세트를 모두 접어 제목만 보기">${ic('up')} 모두 접기</button>
          <button class="btn small ghost" id="unfoldAll" title="세트를 모두 펼쳐 슬라이드 보기">${ic('down')} 모두 펼치기</button>
          <button class="btn small" id="addSet">${ic('plus')} 새 세트</button>
        </div>
      </div>
      ${onCount === 0 ? `<p class="note warn">${ic('warn')} 켜진 세트가 없어서 TV에 아무것도 나오지 않아요. 세트 제목 줄의 스위치를 켜 주세요.</p>` : ''}
      ${perTv ? `<p class="note">${ic('tv')} TV ${perTv}대는 [TV 연결]에서 세트를 따로 골라 두어서, 여기 켜기/끄기와 상관없이 정한 세트만 보여요.</p>` : ''}`;
  }

  // 기간이 끝난 슬라이드: 슬라이드 기간이 지났거나, 들어 있는 세트의 기간이 지난 것
  function endedSlides(ch) {
    const now = new Date();
    return ch.slides.filter((sl) => {
      const x = setById(ch, sl.setId);
      return ((S.schedStatus(sl.schedule, now) || {}).code === 'ended') || (x && (S.schedStatus(x.schedule, now) || {}).code === 'ended');
    });
  }
  function endedBarHtml(ch) {
    const list = endedSlides(ch);
    if (!list.length) return '';
    const mb = list.reduce((a, x) => a + (x.size || 0), 0) / 1048576;
    return `<div class="ended-bar">${ic('clock')}<span>기간이 끝난 슬라이드가 <b>${list.length}개</b> 있어요. TV에는 나오지 않지만 목록${mb >= 0.1 ? `과 저장 공간(약 ${mb >= 10 ? Math.round(mb) : mb.toFixed(1)}MB)` : ''}을 차지해요.</span>
      <span class="grow"></span><button class="btn small" id="endedPick">골라서 보기</button><button class="btn small danger-ghost" id="endedDel">한꺼번에 지우기</button></div>`;
  }
  function bindEnded(ch) {
    const pickB = $('#endedPick'), delB = $('#endedDel');
    if (!pickB) return;
    pickB.onclick = () => {
      const list = endedSlides(ch);
      selected.clear(); list.forEach((x) => selected.add(x.id));
      list.forEach((x) => collapsedSets.delete(x.setId));
      renderPanel();
      document.querySelector('#slideList .slide.selected')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      toast(`기간이 끝난 슬라이드 ${list.length}개를 골랐어요. 아래 단추로 지우거나 옮길 수 있어요.`);
    };
    delB.onclick = async () => {
      const list = endedSlides(ch);
      if (!(await ask({ title: `기간이 끝난 슬라이드 ${list.length}개를 지울까요?`, text: '모든 화면에서 빠져요. 지운 뒤 10초 안에는 되돌릴 수 있어요. 사진 파일은 [관리 → 저장 공간 → 정리하기]에서 비워져요.', ok: '지우기', danger: true }))) return;
      const removed = list.map((x) => ({ s: x, i: ch.slides.indexOf(x) })).sort((a, b) => a.i - b.i);
      const ids = new Set(list.map((x) => x.id));
      ch.slides = ch.slides.filter((x) => !ids.has(x.id));
      ids.forEach((id) => selected.delete(id));
      changed({ render: true });
      toast(`기간이 끝난 슬라이드 ${removed.length}개를 지웠어요.`, { label: '되돌리기', run: () => {
        for (const x of removed) ch.slides.splice(Math.min(x.i, ch.slides.length), 0, x.s);
        changed({ render: true });
        toast('되돌렸어요.');
      } }, 10000);
    };
  }

  function renderSlides(p) {
    const ch = cur(), st = ch.settings, now = new Date();
    if (!uploadSetId || !setById(ch, uploadSetId)) uploadSetId = (ch.sets.find((x) => isOn(ch, x)) || ch.sets[0]).id;
    const v = viewOf(ch);
    const playing = ch.slides.filter((s) => S.isPlayable(s, now, v)).length;
    p.innerHTML = `
      <div class="summary">
        <span class="pill order-pill">넘기는 순서 ${segS('shuffle', [[false, '차례대로'], [true, '무작위']])}</span>
        <span class="pill">슬라이드 <b>${ch.slides.length}</b>개</span>
        <span class="pill">지금 재생 <b>${playing}</b>개</span>
        ${playing ? `<span class="pill">한 바퀴 약 <b>${fmtLong(cycleSeconds(ch))}</b></span>` : ''}
        <button class="pill pill-btn" id="datePrev" title="다른 날짜·시각에 TV에 나올 슬라이드 확인">${ic('cal')} 날짜별로 미리 확인</button>
      </div>
      ${endedBarHtml(ch)}
      <div class="card">
        <div class="drop" id="drop" tabindex="0" role="button" aria-label="사진이나 영상 올리기">
          <div class="big-ic">${ic('upload')}</div>
          <b><span class="pc-only">사진·영상을 여기에 끌어다 놓거나, </span>눌러서 사진·영상 고르기</b>
          <span>여러 개를 한 번에 올릴 수 있어요 · 사진 JPG·PNG·GIF, 영상 MP4(150MB까지) · 가장 잘 맞는 크기 1920×1080(16:9)</span>
        </div>
        <div class="row up-target"><label for="upSet">올린 파일을 넣을 세트</label>
          <select id="upSet" class="inp">${ch.sets.map((x) => `<option value="${x.id}" ${x.id === uploadSetId ? 'selected' : ''}>${esc(x.name)}${isOn(ch, x) ? '' : ' (꺼짐)'}</option>`).join('')}</select></div>
        <div class="uploads" id="uploads"></div>
      </div>
      <button class="text-cta" id="newText" type="button">
        <span class="tc-ic">${ic('text')}</span>
        <span class="tc-txt"><b>글자로 공지 만들기</b><small>사진 없이 제목과 내용만 써서 바로 공지 슬라이드를 만들어요</small></span>
        <span class="tc-go">${ic('plus')} 만들기</span>
      </button>
      <button class="text-cta yt-cta" id="newYt" type="button">
        <span class="tc-ic">${ic('ytplay')}</span>
        <span class="tc-txt"><b>유튜브 영상 넣기</b><small>유튜브 주소만 붙여 넣으면 TV에서 그 영상이 재생돼요 (인터넷 필요)</small></span>
        <span class="tc-go">${ic('plus')} 넣기</span>
      </button>
      ${setsHeadHtml(ch)}
      ${ch.slides.length ? selectBarHtml(ch) : ''}
      <div class="slides" id="slideList">${ch.sets.map((x, si) => {
        const list = slidesIn(ch, x.id);
        const closed = collapsedSets.has(x.id);
        return `<section class="set-sec ${isOn(ch, x) ? '' : 'set-off'}" data-set="${x.id}" id="sec-${x.id}" style="--sc:${setColor(ch, x.id)}">
          <div class="set-head">
            <span class="set-grip" title="끌어서 세트 순서 바꾸기">${ic('grip')}</span>
            <label class="set-all" title="이 세트의 사진 모두 고르기"><input type="checkbox" data-setall ${list.length ? '' : 'disabled'} aria-label="‘${esc(x.name)}’ 세트 모두 고르기"></label>
            <button class="icon-btn" data-collapse title="${closed ? '펼치기' : '접기'}" aria-expanded="${!closed}">${ic(closed ? 'down' : 'up')}</button>
            <input class="set-name" value="${esc(x.name)}" data-setname maxlength="30" aria-label="세트 이름">
            <span class="muted small-text">${list.length}개</span>
            ${setStateHtml(ch, x)}
            <button class="sched-chip ${S.scheduleText(x.schedule) ? 'has' : ''}" data-setschedbtn aria-expanded="${openSetSched.has(x.id)}" title="이 세트를 보여 줄 기간·요일·시간">${ic('cal')} ${esc(S.scheduleText(x.schedule) || '기간·요일·시간')}</button>
            <span class="grow"></span>
            <label class="switch" title="이 세트를 TV에 보이기"><input type="checkbox" data-setsw ${isOn(ch, x) ? 'checked' : ''}><span class="tg"></span><span class="sr">켜기</span></label>
            <div class="menu-wrap"><button class="icon-btn" data-setmenu title="세트 메뉴">${ic('more')}</button></div>
          </div>
          ${openSetSched.has(x.id) ? `<div class="set-sched" data-setsched="${x.id}">
            <p class="note">이 세트의 슬라이드 <b>${list.length}개</b>에 모두 적용돼요. 슬라이드마다 정한 기간이 있으면 <b>둘 다 맞을 때만</b> 나와요. 비워 두면 늘 보여요.</p>
            <div class="fields">${schedFields(schedOf(x), '마지막 날이 지나면 이 세트 전체가 TV에서 저절로 빠져요. 세트를 다시 켜고 끌 필요가 없어요.')}</div>
            <div class="row" style="justify-content:flex-end">${S.scheduleText(x.schedule) ? '<button class="btn small ghost" data-schedreset>일정 모두 지우기</button>' : ''}<button class="btn small" data-schedclose>닫기</button></div>
          </div>` : ''}
          ${closed ? '' : list.length ? `<div class="set-body">${list.map((sl, i) => slideHtml(sl, i, st, ch, list.length)).join('')}</div>`
            : `<div class="set-drop" data-set="${x.id}">이 세트에는 아직 슬라이드가 없어요. 바탕화면의 사진·영상을 <b>여기에 끌어다 놓으면</b> ‘${esc(x.name)}’ 세트로 바로 올라가요. 다른 세트의 슬라이드를 끌어 와도 돼요.</div>`}
        </section>`;
      }).join('')}</div>
      <p class="note">바탕화면의 사진·영상을 세트 위에 끌어다 놓으면 그 세트로 바로 올라가요. 체크박스나 손잡이(⋮⋮)를 잡고 끌면 순서를 바꾸거나 다른 세트로 옮길 수 있어요. 여러 개를 골라 두고 끌면 한꺼번에 옮겨져요(⋯ 메뉴의 ‘위로·아래로’도 있어요). TV는 켜진 세트를 위에서부터 차례로 보여 주고, 꺼 둔 슬라이드와 기간이 아닌 슬라이드는 건너뜁니다.</p>`;
    renderUploads();
    bindDrop();
    $('#newText').onclick = () => textEditor();
    $('#newYt').onclick = () => ytEditor();
    $('#datePrev').onclick = datePreview;
    bindEnded(ch);
    bindSlideList();
    scaleTs(p);
    bindSelectBar();
    bindSets(p);
    $$('.order-pill [data-seg]', p).forEach((b) => (b.onclick = () => {
      cur().settings.shuffle = JSON.parse(b.dataset.v);
      changed({ render: true });
      toast(`‘${cur().name}’ 화면은 이제 ${cur().settings.shuffle ? '무작위로' : '차례대로'} 넘어가요.`);
    }));
  }

  /* ---------- 세트 순서 끌어서 바꾸기 (세트 카드 줄, 세트 묶음 머리 모두) ---------- */
  /* ---------- 끌어 옮길 때 '여기로 들어가요' 막대 (세트·슬라이드 함께 씀) ---------- */
  let dropMarkEl = null;
  function showMark(y, left, width, text, muted = false) {
    if (!dropMarkEl) {
      dropMarkEl = document.createElement('div');
      dropMarkEl.className = 'drop-mark';
      dropMarkEl.innerHTML = '<i></i><span></span><i></i>';
      document.body.appendChild(dropMarkEl);
    }
    dropMarkEl.style.top = Math.round(y) + 'px';
    dropMarkEl.style.left = Math.round(left) + 'px';
    dropMarkEl.style.width = Math.round(width) + 'px';
    dropMarkEl.querySelector('span').textContent = text;
    dropMarkEl.classList.toggle('muted', muted);
    dropMarkEl.hidden = false;
  }
  const hideMark = () => { if (dropMarkEl) dropMarkEl.hidden = true; };

  function bindSetDrag(p, ch) {
    p.addEventListener('pointerdown', (e) => {
      const grip = e.target.closest('.set-grip');
      if (!grip || e.button > 0) return;
      e.preventDefault();
      const item = grip.closest('.set-row, .set-sec');
      const kind = item.classList.contains('set-row') ? '.set-row' : '.set-sec';
      const x = setById(ch, item.dataset.set);
      const sx = e.clientX, sy = e.clientY;
      let d = null;
      const clear = () => $$('.set-drop-before, .set-drop-after').forEach((el) => el.classList.remove('set-drop-before', 'set-drop-after'));
      const onMove = (ev) => {
        if (!d) {
          if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
          const ghost = document.createElement('div');
          ghost.className = 'drag-ghost';
          ghost.innerHTML = `<span><b>‘${esc(x.name)}’ 세트</b><small>순서 옮기는 중…</small></span>`;
          document.body.appendChild(ghost);
          document.body.classList.add('dragging-slides');
          item.classList.add('dragging');
          const listEl = $('#slideList');
          if (kind === '.set-sec' && listEl) { listEl.classList.add('sets-sorting'); item.scrollIntoView({ block: 'center' }); } // 세트 사이가 가까워져서 놓을 자리가 잘 보임
          d = { ghost, target: null, x: ev.clientX, y: ev.clientY, raf: 0 };
          const tick = () => { autoScroll(d, find); d.raf = requestAnimationFrame(tick); };
          d.raf = requestAnimationFrame(tick);
        }
        ev.preventDefault();
        d.x = ev.clientX; d.y = ev.clientY;
        d.ghost.style.transform = `translate(${d.x + 14}px, ${d.y + 14}px)`;
        find();
      };
      // 손가락·커서 높이로 '몇 번째 사이'에 들어갈지 정함 (세트 위가 아니어도 됨)
      const find = () => {
        clear();
        d.target = null;
        const items = $$(kind, p);
        if (!items.length) return;
        const rects = items.map((el) => el.getBoundingClientRect());
        let at = items.length; // 이 번호 앞에 들어감
        for (let i = 0; i < items.length; i++) if (d.y < rects[i].top + rects[i].height / 2) { at = i; break; }
        const prevEl = items[at - 1], nextEl = items[at];
        const y = !prevEl ? rects[0].top - 7 : !nextEl ? rects[items.length - 1].bottom + 7 : (rects[at - 1].bottom + rects[at].top) / 2;
        const box = (nextEl || prevEl).getBoundingClientRect();
        const self = items.indexOf(item);
        const same = at === self || at === self + 1; // 지금 자리 그대로
        const nm = (el) => `‘${setById(ch, el.dataset.set).name}’`;
        const where = !prevEl ? '맨 위로' : !nextEl ? '맨 아래로' : `${nm(prevEl)}와 ${nm(nextEl)} 사이`;
        showMark(y, box.left, box.width, same ? '지금 자리 그대로' : `여기로 · ${where}`, same);
        if (same) { d.ghost.querySelector('small').textContent = '지금 자리 그대로예요'; return; }
        d.target = nextEl ? { id: nextEl.dataset.set, before: true } : { id: prevEl.dataset.set, before: false };
        d.ghost.querySelector('small').textContent = where;
      };
      const finish = (cancel) => {
        removeEventListener('pointermove', onMove);
        removeEventListener('pointerup', onUp);
        removeEventListener('pointercancel', onCancel);
        removeEventListener('keydown', onKey);
        if (!d) return;
        cancelAnimationFrame(d.raf);
        d.ghost.remove();
        document.body.classList.remove('dragging-slides');
        item.classList.remove('dragging');
        $('#slideList')?.classList.remove('sets-sorting');
        hideMark();
        clear();
        if (cancel || !d.target) return;
        const prev = ch.sets.slice();
        ch.sets = ch.sets.filter((y) => y !== x);
        const at = ch.sets.findIndex((y) => y.id === d.target.id) + (d.target.before ? 0 : 1);
        ch.sets.splice(at, 0, x);
        if (prev.every((y, i) => y === ch.sets[i])) return;
        sortBySets(ch);
        changed({ render: true });
        toast(`세트 순서를 바꿨어요. TV는 위에 있는 세트부터 보여 줘요.`, { label: '되돌리기', run: () => { ch.sets = prev; sortBySets(ch); changed({ render: true }); } }, 8000);
      };
      const onUp = () => finish(false);
      const onCancel = () => finish(true);
      const onKey = (ev) => { if (ev.key === 'Escape') finish(true); };
      addEventListener('pointermove', onMove, { passive: false });
      addEventListener('pointerup', onUp);
      addEventListener('pointercancel', onCancel);
      addEventListener('keydown', onKey);
    });
  }

  function bindSets(p) {
    const ch = cur();
    const setOf = (el) => setById(ch, el.closest('[data-set]').dataset.set);
    updateSetChecks();
    $$('[data-setall]', p).forEach((cb) => (cb.onchange = () => {
      const ids = slidesIn(ch, setOf(cb).id).map((s) => s.id);
      ids.forEach((id) => (cb.checked ? selected.add(id) : selected.delete(id)));
      refreshSelection();
    }));
    bindSetDrag(p, ch);
    $('#foldAll').onclick = () => { ch.sets.forEach((x) => collapsedSets.add(x.id)); openDetails.clear(); renderPanel(); };
    $('#unfoldAll').onclick = () => { collapsedSets.clear(); renderPanel(); };
    $('#foldAll').disabled = ch.sets.every((x) => collapsedSets.has(x.id));
    $('#unfoldAll').disabled = !ch.sets.some((x) => collapsedSets.has(x.id));
    $('#addSet').onclick = async () => {
      const name = await ask({ title: '새 세트 만들기', text: '예: 학교 행사일, 평상시, 방학 중. 새 세트는 <b>꺼진 채로</b> 만들어져요. 슬라이드를 넣은 뒤 켜 주세요.', ok: '만들기', input: '' });
      if (!name) return;
      const x = { id: 'set-' + uid(), name };
      ch.sets.push(x);
      uploadSetId = x.id;
      changed({ render: true });
      toast(`‘${name}’ 세트를 만들었어요. 이제 올리는 파일은 이 세트에 들어가요.`);
      setTimeout(() => document.getElementById('sec-' + x.id)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100);
    };
    $('#upSet').onchange = (e) => { uploadSetId = e.target.value; };
    $$('[data-setsw]', p).forEach((b) => (b.onchange = () => {
      const x = setOf(b); setOn(ch, x, b.checked);
      changed({ render: true });
      toast(`‘${ch.name}’ 화면에서 ‘${x.name}’ 세트를 ${b.checked ? '켰어요' : '껐어요'}. TV에는 1~2분 안에 반영돼요.`);
    }));
    $$('[data-solo]', p).forEach((b) => (b.onclick = () => {
      const x = setOf(b);
      setOnly(ch, x.id);
      changed({ render: true });
      toast(`이제 ‘${x.name}’ 세트만 나와요. TV에는 1~2분 안에 반영돼요.`);
    }));
    $$('[data-jump]', p).forEach((b) => (b.onclick = () => {
      const id = b.closest('[data-set]').dataset.set;
      if (collapsedSets.delete(id)) renderPanel();
      document.getElementById('sec-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }));
    $$('[data-collapse]', p).forEach((b) => (b.onclick = () => {
      const id = b.closest('[data-set]').dataset.set;
      collapsedSets.has(id) ? collapsedSets.delete(id) : collapsedSets.add(id);
      renderPanel();
    }));
    $$('[data-setname]', p).forEach((inp) => {
      inp.onchange = () => { const x = setOf(inp); x.name = inp.value.trim() || x.name; changed({ render: true }); };
      inp.onkeydown = (e) => { if (e.key === 'Enter') inp.blur(); };
    });
    $$('[data-setmenu]', p).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); showSetMenu(b, ch, setOf(b)); }));
    $$('[data-setschedbtn]', p).forEach((b) => (b.onclick = () => { const id = setOf(b).id; openSetSched.has(id) ? openSetSched.delete(id) : openSetSched.add(id); renderPanel(); }));
    $$('[data-schedclose]', p).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); openSetSched.delete(setOf(b).id); renderPanel(); }));
    $$('[data-schedreset]', p).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const x = setOf(b); x.schedule = {}; changed({ render: true }); toast(`‘${x.name}’ 세트는 이제 늘 보여요.`); }));
  }

  function showSetMenu(btn, ch, x) {
    closeMenu();
    const i = ch.sets.indexOf(x);
    const n = slidesIn(ch, x.id).length;
    const m = document.createElement('div');
    m.className = 'menu';
    m.innerHTML = `
      ${ch.sets.length > 1 ? `<button data-m="solo">${ic('play')} 이 세트만 켜기</button>` : ''}
      <button data-m="sched">${ic('cal')} 기간·요일·시간 정하기</button>
      <button data-m="rename">${ic('text')} 이름 바꾸기</button>
      <button data-m="dup">${ic('copy')} 세트 복제 (슬라이드 포함)</button>
      <hr>
      <button data-m="up" ${i === 0 ? 'disabled' : ''}>${ic('up')} 세트를 위로</button>
      <button data-m="down" ${i === ch.sets.length - 1 ? 'disabled' : ''}>${ic('down')} 세트를 아래로</button>
      <hr>
      <button data-m="del" class="danger" ${ch.sets.length === 1 ? 'disabled title="세트가 하나뿐이면 지울 수 없어요"' : ''}>${ic('trash')} 세트 지우기${n ? ` (슬라이드 ${n}개 포함)` : ''}</button>`;
    btn.parentElement.appendChild(m);
    openMenu = m;
    const r = m.getBoundingClientRect();
    if (r.bottom > innerHeight - 8) { m.style.top = 'auto'; m.style.bottom = '100%'; }
    m.addEventListener('click', async (e) => {
      const b = e.target.closest('button[data-m]');
      if (!b || b.disabled) return;
      e.stopPropagation();
      closeMenu();
      const act = b.dataset.m;
      if (act === 'solo') { setOnly(ch, x.id); changed({ render: true }); toast(`이제 ‘${x.name}’ 세트만 나와요.`); }
      if (act === 'sched') { openSetSched.add(x.id); renderPanel(); document.getElementById('sec-' + x.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      if (act === 'rename') { const inp = document.querySelector(`#sec-${x.id} [data-setname]`); if (inp) { inp.focus(); inp.select(); } }
      if (act === 'dup') {
        const y = { id: 'set-' + uid(), name: x.name + ' 복사본', schedule: clone(x.schedule || {}) };
        ch.sets.splice(i + 1, 0, y);
        slidesIn(ch, x.id).forEach((sl) => ch.slides.push({ ...clone(sl), id: uid(), setId: y.id }));
        sortBySets(ch);
        changed({ render: true });
        toast(`‘${y.name}’ 세트를 꺼진 채로 만들었어요. 사진 파일은 같은 것을 써서 저장 공간이 늘지 않아요.`);
      }
      if (act === 'up' || act === 'down') {
        const j = act === 'up' ? i - 1 : i + 1;
        [ch.sets[i], ch.sets[j]] = [ch.sets[j], ch.sets[i]];
        sortBySets(ch);
        changed({ render: true });
      }
      if (act === 'del') {
        if (n && !(await ask({ title: `‘${x.name}’ 세트를 지울까요?`, text: `이 세트의 슬라이드 <b>${n}개</b>도 함께 빠지고, <b>모든 화면</b>에서 사라져요. 지운 뒤 10초 안에는 되돌릴 수 있어요.`, ok: '세트 지우기', danger: true }))) return;
        const removed = slidesIn(ch, x.id);
        ch.sets.splice(i, 1);
        ch.slides = ch.slides.filter((sl) => sl.setId !== x.id);
        if (!ch.sets.some((y) => isOn(ch, y)) && ch.sets.length) toast('켜진 세트가 없어요. TV에 나올 세트를 켜 주세요.');
        changed({ render: true });
        toast(`‘${x.name}’ 세트를 지웠어요.`, { label: '되돌리기', run: () => {
          ch.sets.splice(Math.min(i, ch.sets.length), 0, x);
          ch.slides.push(...removed);
          sortBySets(ch);
          changed({ render: true });
        } }, 10000);
      }
    });
  }

  // 썸네일: 사진·영상은 그림, 글자 공지는 글자 그대로 작게
  const thumbHtml = (s) => s.type === 'text' ? `<div class="ts-thumb">${S.textSlideHtml(s)}</div>` : `<img src="${esc(mediaSrc(s.thumbKey || s.key))}" alt="" loading="lazy">`;
  // 글자 슬라이드(1920×1080)를 담긴 칸 크기에 맞게 줄임
  function scaleTs(root = document) {
    $$('.ts-thumb', root).forEach((b) => {
      const ts = b.firstElementChild;
      if (!ts || !b.offsetWidth) return;
      ts.style.transform = `scale(${b.offsetWidth / 1920})`;
      S.fitText(ts);
    });
  }

  function slideHtml(s, i, st, ch, total) {
    const status = S.slideStatus(s, new Date(), { sets: ch.sets.map((x) => ({ id: x.id, schedule: x.schedule, on: isOn(ch, x) })) });
    const ratio = s.w && s.h ? s.w / s.h : 16 / 9;
    const off169 = s.type !== 'text' && s.type !== 'youtube' && Math.abs(ratio - 16 / 9) > 0.03;
    const fitMode = s.fit || st.fit;
    const meta = [];
    if (s.type === 'video') {
      meta.push(`영상 ${fmtDur(s.dur)}`);
      meta.push((s.sound ?? st.video.sound) ? '소리 켬' : '소리 끔');
    } else if (s.type === 'youtube') {
      const y = s.yt || {};
      meta.push(`유튜브${y.start ? ` · ${fmtMS(y.start)}부터` : ''}${y.end ? ` · ${fmtMS(y.end)}까지` : ''} · ${s.seconds ? `${fmtMS(s.seconds)}만` : '끝까지'}`);
      meta.push((s.sound ?? st.video.sound) ? '소리 켬' : '소리 끔');
    } else meta.push(`${s.type === 'text' ? '글자 공지' : '사진'} · ${s.seconds || st.interval}초`);
    if (off169) meta.push(`<span class="warn" title="${s.w}×${s.h}">16:9 아님 · ${fitMode === 'cover' ? '꽉 채우기(가장자리 잘림)' : '전체 보이기(여백)'}</span>`);
    const sch = S.scheduleText(s.schedule);
    if (sch) meta.push(`<span class="sched">${ic('cal')} ${esc(sch)}</span>`);
    const open = openDetails.has(s.id);
    return `<div class="slide ${s.enabled === false ? 'disabled' : ''} ${selected.has(s.id) ? 'selected' : ''}" data-id="${s.id}">
      <div class="s-row">
        <label class="s-check" title="눌러서 고르기 · 끌어서 옮기기 (여러 개를 골랐으면 한꺼번에) · Shift+클릭은 범위 선택"><input type="checkbox" data-sel ${selected.has(s.id) ? 'checked' : ''} aria-label="‘${esc(s.name)}’ 고르기"></label>
        <div class="s-handle" title="끌어서 순서·세트 바꾸기">${ic('grip')}</div>
        <div class="s-thumb" data-act="view" title="크게 보기">
          ${thumbHtml(s)}
          <span class="badge">${s.type === 'video' ? ic('video') + fmtDur(s.dur) : s.type === 'youtube' ? ic('ytplay') + 'YouTube' : i + 1}</span>
        </div>
        <div class="s-info">
          <input class="s-name" value="${esc(s.name)}" data-sf="name" aria-label="슬라이드 이름" maxlength="60">
          <div class="s-meta">${meta.join('<span>·</span>')}</div>
        </div>
        <span class="chip ${status.code}">${status.code === 'playing' ? ic('play') : status.code === 'off' ? '' : ic('clock')}${esc(status.label)}</span>
        <div class="s-acts">
          ${s.type === 'text' || s.type === 'youtube' ? `<button class="btn small s-edit" data-act="${s.type === 'text' ? 'edittext' : 'edityt'}" title="${s.type === 'text' ? '글자·색·크기 고치기' : '주소·재생 구간 고치기'}">${ic('pencil')}<span>고치기</span></button>` : ''}
          <label class="switch" title="TV에 보이기"><input type="checkbox" data-sf="enabled" ${s.enabled !== false ? 'checked' : ''}><span class="tg"></span><span class="sr">TV에 보이기</span></label>
          <button class="icon-btn" data-act="detail" aria-expanded="${open}" title="재생 시간·기간 설정">${ic(open ? 'up' : 'down')}</button>
          <div class="menu-wrap"><button class="icon-btn" data-act="menu" title="더 보기" aria-haspopup="true">${ic('more')}</button></div>
        </div>
      </div>
      ${open ? detailHtml(s, st) : ''}
    </div>`;
  }

  // 초 → '2분 30초' / '45초' / '5분'
  const fmtMS = (n) => { n = Math.round(n || 0); const m = Math.floor(n / 60), x = n % 60; return m ? `${m}분${x ? ` ${x}초` : ''}` : `${x}초`; };
  // 분·초 두 칸 입력. sec가 없으면(null) 두 칸 모두 비움
  function msHtml(attr, sec, label, ph = ['0', '0']) {
    const has = sec != null && sec !== '' && !(sec === 0 && ph[0] !== '0');
    const m = has ? Math.floor(sec / 60) : '', x = has ? sec % 60 : '';
    return `<span class="ms" ${attr}><input class="inp ms-in" type="number" min="0" max="600" inputmode="numeric" value="${m}" placeholder="${ph[0]}" aria-label="${label} 분"><span>분</span><input class="inp ms-in" type="number" min="0" max="59" inputmode="numeric" value="${x}" placeholder="${ph[1]}" aria-label="${label} 초"><span>초</span></span>`;
  }
  // 분·초 칸 → 초. 두 칸 다 비었으면 null, 숫자가 아니면 NaN
  function msVal(box) {
    const [a, b] = $$('input', box).map((i) => i.value.trim());
    if (!a && !b) return null;
    const m = a ? Number(a) : 0, x = b ? Number(b) : 0;
    if (!isFinite(m) || !isFinite(x) || m < 0 || x < 0) return NaN;
    return Math.round(m * 60 + x);
  }

  function segSlide(field, cur, opts) {
    return `<div class="seg" role="group">${opts.map(([v, l]) => `<button type="button" data-sseg="${field}" data-v='${esc(JSON.stringify(v))}' aria-pressed="${JSON.stringify(cur) === JSON.stringify(v)}">${esc(l)}</button>`).join('')}</div>`;
  }
  function daysHtml(attr, days, emptyMeansAll) {
    const set = new Set(days || []);
    const order = [1, 2, 3, 4, 5, 6, 0];
    return `<div class="days" ${attr}>${order.map((d) => `<button type="button" data-day="${d}" class="${d === 0 ? 'sun' : ''}" aria-pressed="${set.has(d)}">${S.DAY[d]}</button>`).join('')}</div>
      ${emptyMeansAll ? `<span class="pos-label">${set.size === 0 || set.size === 7 ? '매일' : ''}</span>` : ''}`;
  }

  function detailHtml(s, st) {
    const sc = s.schedule || {};
    return `<div class="s-detail fields">
      ${s.type === 'youtube'
        ? `<div class="field"><span class="lbl">재생 길이</span><div class="row">
             <div class="seg" role="group"><button type="button" data-ytlen="end" aria-pressed="${!s.seconds}">영상 끝까지</button><button type="button" data-ytlen="sec" aria-pressed="${!!s.seconds}">정한 시간만</button></div>
             ${s.seconds ? msHtml(`data-ytms="seconds" id="yts-${s.id}"`, s.seconds, '재생할 시간') : ''}</div></div>
           <div class="field"><span class="lbl">재생 구간</span><div class="row">
             ${msHtml('data-ytms="start"', (s.yt || {}).start || null, '시작 위치')}<span>부터</span>
             ${msHtml('data-ytms="end"', (s.yt || {}).end || null, '끝 위치', ['끝', '-'])}<span>까지</span>
             <span class="muted small-text">비우면 처음부터·끝까지</span></div></div>
           <div class="field"><span class="lbl">소리</span>${segSlide('sound', s.sound ?? null, [[null, `기본 (${st.video.sound ? '켬' : '끔'})`], [true, '켜기'], [false, '끄기']])}</div>
           <div class="field"><span class="lbl">영상 주소</span><div class="row"><a class="yt-link" href="https://youtu.be/${esc((s.yt || {}).id || '')}" target="_blank" rel="noopener">youtu.be/${esc((s.yt || {}).id || '')}</a><button class="btn small" data-act="edityt">${ic('ytplay')} 주소 바꾸기</button></div></div>`
        : s.type === 'video'
        ? `<div class="field"><span class="lbl">보여 주는 시간</span><span>영상 길이만큼 끝까지 (${fmtDur(s.dur)})</span></div>
           <div class="field"><span class="lbl">소리</span>${segSlide('sound', s.sound ?? null, [[null, `기본 (${st.video.sound ? '켬' : '끔'})`], [true, '켜기'], [false, '끄기']])}</div>`
        : `<div class="field"><label for="sec-${s.id}">보여 주는 시간</label><div class="row"><input id="sec-${s.id}" class="inp num" type="number" min="2" max="600" placeholder="${st.interval}" value="${s.seconds || ''}" data-sf="seconds"> 초 <span class="muted small-text">비우면 기본 ${st.interval}초</span></div></div>`}
      ${s.type === 'youtube' ? '' : s.type === 'text' ? `<div class="field"><span class="lbl">글자</span><div class="row"><button class="btn small" data-act="edittext">${ic('text')} 글자·색 고치기</button></div></div>` : `<div class="field"><span class="lbl">화면 맞춤</span>${segSlide('fit', s.fit ?? null, [[null, `기본 (${st.fit === 'cover' ? '꽉 채우기' : '전체 보이기'})`], ['contain', '전체 보이기'], ['cover', '꽉 채우기']])}</div>`}
      ${schedFields(sc, '마지막 날이 지나면 TV에서 저절로 빠져요. 비워 두면 늘 보여요.')}
    </div>`;
  }

  // 보여 줄 기간·요일·시간 입력칸 (슬라이드·세트 함께 씀)
  function schedFields(sc, note) {
    return `      <div class="field"><span class="lbl">보여 줄 기간</span>
        <div class="row"><input type="date" class="inp date" data-sc="from" value="${sc.from || ''}" aria-label="시작일"> ~ <input type="date" class="inp date" data-sc="to" value="${sc.to || ''}" aria-label="마지막 날">
        <button class="btn small" data-quick="today">오늘만</button><button class="btn small" data-quick="week">이번 주까지</button><button class="btn small" data-quick="month">이번 달까지</button>${sc.from || sc.to ? '<button class="btn small ghost" data-quick="clear">기간 지우기</button>' : ''}</div></div>
      <div class="hint field"><span></span><span class="hint" style="margin:0">${note}</span></div>
      <div class="field"><span class="lbl">요일</span><div class="row">${daysHtml('data-sdays', sc.days, true)}<button class="btn small ghost" data-quick="weekday">평일만</button><button class="btn small ghost" data-quick="everyday">매일</button></div></div>
      <div class="field"><span class="lbl">시간</span><div class="row"><input type="time" class="inp time" data-sc="start" value="${sc.start || ''}" aria-label="시작 시각"> ~ <input type="time" class="inp time" data-sc="end" value="${sc.end || ''}" aria-label="끝 시각">${sc.start || sc.end ? '<button class="btn small ghost" data-quick="notime">하루 종일</button>' : '<span class="muted small-text">비우면 하루 종일</span>'}</div></div>`;
  }
  // 위 입력칸에서 바뀐 값을 일정(sc)에 반영. 처리했으면 true
  function editSched(sc, e) {
    const scf = e.target.dataset && e.target.dataset.sc;
    if (e.type === 'change' && scf) {
      sc[scf] = e.target.value || '';
      if (sc.from && sc.to && sc.from > sc.to) { toast('마지막 날이 시작일보다 빨라서 두 날짜를 바꿨어요.'); [sc.from, sc.to] = [sc.to, sc.from]; }
      return true;
    }
    if (e.type !== 'click') return false;
    const btn = e.target.closest('button');
    if (!btn) return false;
    if (btn.dataset.day !== undefined) {
      const d = Number(btn.dataset.day);
      const set = new Set(sc.days || []);
      set.has(d) ? set.delete(d) : set.add(d);
      sc.days = set.size === 7 ? [] : [...set].sort();
      return true;
    }
    const q = btn.dataset.quick;
    if (!q) return false;
    const t = new Date();
    if (q === 'week') { const e2 = new Date(t); e2.setDate(t.getDate() + ((5 - t.getDay() + 7) % 7)); sc.to = S.ymd(e2); if (!sc.from) sc.from = S.ymd(t); }
    if (q === 'today') { sc.from = sc.to = S.ymd(t); }
    if (q === 'month') { sc.to = S.ymd(new Date(t.getFullYear(), t.getMonth() + 1, 0)); if (!sc.from) sc.from = S.ymd(t); }
    if (q === 'clear') { sc.from = ''; sc.to = ''; }
    if (q === 'weekday') sc.days = [1, 2, 3, 4, 5];
    if (q === 'everyday') sc.days = [];
    if (q === 'notime') { sc.start = ''; sc.end = ''; }
    return true;
  }
  const schedOf = (x) => (x.schedule = x.schedule || {});

  // 유튜브 분·초 칸: 칸 묶음을 벗어날 때 반영. 화면 전체를 다시 그리지 않아 커서가 튀지 않음
  function applyYtms(box) {
    const { ch, i, s, row } = findSlide(box);
    if (!s) return;
    const k = box.dataset.ytms, y = (s.yt = s.yt || {});
    const v0 = msVal(box);
    const put = (sec) => { const [a, b] = $$('input', box); if (sec == null) { a.value = ''; b.value = ''; } else { a.value = Math.floor(sec / 60); b.value = sec % 60; } };
    if (isNaN(v0)) { toast('분과 초 칸에는 숫자만 넣어 주세요.'); put(k === 'seconds' ? s.seconds : y[k] || null); return; }
    if (k === 'seconds') {
      const v = Math.max(5, Math.min(3600, v0 || 60));
      if (v0 != null && v0 < 5) toast('5초보다 짧게는 정할 수 없어서 5초로 했어요.');
      if (v === s.seconds) { put(v); return; }
      s.seconds = v; put(v);
    } else {
      const v = v0 || 0;
      const nx = Object.assign({}, y, { [k]: v });
      if (nx.end && nx.end <= (nx.start || 0)) { toast('끝 위치가 시작 위치보다 뒤여야 해요.'); put(y[k] || null); return; }
      if (v === (y[k] || 0)) { put(v || null); return; }
      y[k] = v; put(v || null);
    }
    changed();
    const tmp = document.createElement('div'); // 줄 요약만 새로
    tmp.innerHTML = slideHtml(s, i, S.settingsOf(ch), ch, ch.slides.length);
    const nm = tmp.querySelector('.s-meta'), om = row.querySelector('.s-meta');
    if (nm && om) om.innerHTML = nm.innerHTML;
  }

  function findSlide(el) {
    const row = el.closest('.slide');
    if (!row) return {};
    const ch = cur();
    const i = ch.slides.findIndex((x) => x.id === row.dataset.id);
    return { ch, i, s: ch.slides[i], row };
  }

  /* ---------- 날짜별 미리 확인: 고른 날(과 시각)에 TV에 나올 슬라이드 ---------- */
  function datePreview() {
    const ch = cur();
    const today = S.ymd(new Date());
    let date = today, time = '', dev = '';
    const devs = Object.entries(ch.devices || {}).filter(([, c]) => Array.isArray(c.sets) || c.name);
    const noTime = (sc) => Object.assign({}, sc || {}, { start: '', end: '' });
    const viewFor = (strip) => {
      const v = viewOf(ch);
      const dv = dev ? S.forDevice(v, dev) : v;
      return strip ? Object.assign({}, dv, { sets: S.setsOf(dv).map((x) => Object.assign({}, x, { schedule: noTime(x.schedule) })) }) : dv;
    };
    const at = (d, t) => { const [y, m, dd] = d.split('-').map(Number); const [h, mi] = (t || '12:00').split(':').map(Number); return new Date(y, m - 1, dd, h, mi); };
    // 그날 보여 주는 슬라이드 목록 (시각을 안 고르면 하루 중 한 번이라도 나오는 것)
    function listFor(d, t) {
      const v = viewFor(!t);
      const when = at(d, t);
      return S.orderedSlides(v).filter((sl) => S.hasMedia(sl) && S.slideStatus(t ? sl : Object.assign({}, sl, { schedule: noTime(sl.schedule) }), when, v).code === 'playing');
    }
    const timeNote = (sl) => {
      const x = setById(ch, sl.setId) || {}, a = x.schedule || {}, b = sl.schedule || {};
      const parts = [];
      if (a.start || a.end) parts.push(`세트 ${a.start || '00:00'}~${a.end || '24:00'}`);
      if (b.start || b.end) parts.push(`${b.start || '00:00'}~${b.end || '24:00'}`);
      return parts.length ? parts.join(' · ') + '에만' : '';
    };
    const d = document.createElement('dialog');
    d.className = 'dp-dialog';
    document.body.appendChild(d);
    function draw() {
      const list = listFor(date, time);
      const v = viewFor(false);
      const sleep = time && S.isSleeping(S.settingsOf(ch).sleep, at(date, time));
      const days = [];
      for (let i = 0; i < 14; i++) { const x = new Date(); x.setDate(x.getDate() + i); days.push(S.ymd(x)); }
      const md = (x) => { const t = at(x); return `${t.getMonth() + 1}/${t.getDate()}`; };
      d.innerHTML = `<div class="dp-head"><h3>${ic('cal')} 날짜별로 미리 확인</h3><button class="icon-btn" data-x title="닫기">${ic('x')}</button></div>
        <p class="muted small-text">‘${esc(ch.name)}’ 화면에 그날 어떤 슬라이드가 나오는지 보여 줘요. 기간·요일·시간과 세트 켜기/끄기를 모두 따져요.</p>
        <div class="dp-ctrl">
          <div class="row"><button class="btn small" data-mv="-1" title="하루 전">${ic('left')}</button><input type="date" class="inp date" data-date value="${date}"><button class="btn small" data-mv="1" title="하루 뒤">${ic('right')}</button>${date !== today ? '<button class="btn small ghost" data-today>오늘</button>' : ''}</div>
          <div class="row"><label class="muted small-text" for="dpTime">시각</label><input id="dpTime" type="time" class="inp time" data-time value="${time}">${time ? '<button class="btn small ghost" data-allday>하루 전체 보기</button>' : '<span class="muted small-text">비우면 하루 전체</span>'}</div>
          ${devs.length ? `<div class="row"><label class="muted small-text" for="dpDev">TV</label><select id="dpDev" class="inp" data-dev><option value="">화면 공통 설정</option>${devs.map(([id, c]) => `<option value="${id}" ${id === dev ? 'selected' : ''}>${esc(c.name || '이름 없는 TV')} (TV ${S.shortId(id)})${Array.isArray(c.sets) ? ' · 세트 따로' : ''}</option>`).join('')}</select></div>` : ''}
        </div>
        <div class="dp-days">${days.map((x) => { const n = listFor(x, '').length; const w = at(x).getDay(); return `<button class="dp-day ${x === date ? 'on' : ''} ${w === 0 ? 'sun' : w === 6 ? 'sat' : ''} ${n ? '' : 'zero'}" data-day="${x}"><small>${x === today ? '오늘' : S.DAY[w]}</small><b>${md(x)}</b><span>${n}개</span></button>`; }).join('')}</div>
        <div class="dp-result">
          <p class="dp-sum"><b>${md(date)} (${S.DAY[at(date).getDay()]})${time ? ' ' + time : ''}</b> 에 나오는 슬라이드 <b>${list.length}개</b>${sleep ? ` <span class="chip notNow">${ic('clock')}이 시각은 꺼짐 시간이라 화면이 쉬어요</span>` : ''}</p>
          ${list.length ? `<ol class="dp-list">${list.map((sl) => { const tn = time ? '' : timeNote(sl); const x = setById(ch, sl.setId); return `<li><div class="s-thumb" data-view="${sl.id}" title="크게 보기">${thumbHtml(sl)}</div><div><b>${esc(sl.name)}</b><small>${esc(x ? x.name : '')} 세트${tn ? ` · <span class="sched">${ic('clock')} ${esc(tn)}</span>` : ''}</small></div></li>`; }).join('')}</ol>`
            : `<div class="empty" style="padding:24px"><b>이날${time ? ' 이 시각' : ''}에는 나오는 슬라이드가 없어요</b>TV에는 ‘표시할 슬라이드가 없어요’ 안내가 나와요. 세트가 켜져 있는지, 기간·요일을 확인해 주세요.</div>`}
        </div>`;
      scaleTs(d);
      d.querySelector('[data-x]').onclick = () => { d.close(); d.remove(); };
      $$('[data-mv]', d).forEach((b) => (b.onclick = () => { const t = at(date); t.setDate(t.getDate() + Number(b.dataset.mv)); date = S.ymd(t); draw(); }));
      d.querySelector('[data-date]').onchange = (e) => { if (e.target.value) { date = e.target.value; draw(); } };
      d.querySelector('[data-time]').onchange = (e) => { time = e.target.value; draw(); };
      const tb = d.querySelector('[data-today]'); if (tb) tb.onclick = () => { date = today; draw(); };
      const ab = d.querySelector('[data-allday]'); if (ab) ab.onclick = () => { time = ''; draw(); };
      const ds = d.querySelector('[data-dev]'); if (ds) ds.onchange = () => { dev = ds.value; draw(); };
      $$('[data-day]', d).forEach((b) => (b.onclick = () => { date = b.dataset.day; draw(); }));
      $$('[data-view]', d).forEach((b) => (b.onclick = () => viewer(list, list.findIndex((x) => x.id === b.dataset.view))));
    }
    d.addEventListener('cancel', () => d.remove());
    d.showModal();
    draw();
  }

  /* ---------- 바탕화면의 사진·영상을 세트에 끌어다 놓으면 그 세트로 바로 올리기 ----------
     (슬라이드를 끌어 옮기는 기능은 마우스 끌기라서 이것과 섞이지 않음) */
  (function setFileDrop() {
    let over = null;
    const hasFiles = (e) => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
    const clear = () => { if (over) over.classList.remove('file-over'); over = null; };
    document.addEventListener('dragover', (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault(); // 파일을 엉뚱한 곳에 놓아도 브라우저가 파일을 열어 버리지 않게
      const t = tab === 'slides' ? e.target.closest('.set-sec[data-set], .set-row[data-set]') : null;
      if (t !== over) {
        clear();
        if (t) {
          const x = setById(cur(), t.dataset.set);
          t.dataset.droplabel = `여기에 놓으면 ‘${x ? x.name : ''}’ 세트에 올라가요`;
          t.classList.add('file-over');
          over = t;
        }
      }
      e.dataTransfer.dropEffect = t || e.target.closest('#drop') ? 'copy' : 'none';
    });
    document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) clear(); });
    document.addEventListener('drop', (e) => {
      if (!hasFiles(e)) return;
      if (e.target.closest('#drop')) { clear(); return; } // 원래 올리기 칸은 그 칸이 처리
      e.preventDefault();
      const t = over;
      clear();
      if (!t) { toast('사진·영상은 위쪽 올리기 칸이나 세트 위에 놓아 주세요.'); return; }
      const ch = cur(), x = setById(ch, t.dataset.set);
      const files = Array.from(e.dataTransfer.files).filter((f) => /^(image|video)\//.test(f.type) || /\.(jpe?g|png|gif|webp|heic|heif|mp4|mov|m4v|webm)$/i.test(f.name));
      if (!files.length) { toast('사진이나 영상 파일만 올릴 수 있어요.'); return; }
      uploadSetId = x.id;
      const sel = $('#upSet'); if (sel) sel.value = x.id;
      collapsedSets.delete(x.id);
      addFiles(files, x.id);
      toast(`‘${x.name}’ 세트에 ${files.length}개를 올리고 있어요.${isOn(ch, x) ? '' : ' 이 세트는 꺼져 있어서 켜야 TV에 나와요.'}`);
    });
  })();

  /* ---------- 커서를 올리면 바로 크게 보기 (마우스를 쓰는 PC에서만) ----------
     작은 그림(144px) 위에 커서를 올리면 약 3.5배(504px) 크기로 옆에 띄움. 누르면 기존처럼 크게 보기 창 */
  (function hoverPeek() {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return; // 휴대폰·태블릿은 건너뜀
    const W = 504, H = 284;
    const pop = document.createElement('div');
    pop.className = 'peek';
    pop.hidden = true;
    pop.innerHTML = '<div class="peek-media"></div><div class="peek-cap"></div>';
    document.body.appendChild(pop);
    let curEl = null, timer = null;
    const slideOf = (el) => {
      const id = (el.closest('.slide') || {}).dataset?.id || el.dataset.view;
      return id && state ? state.library.slides.find((x) => x.id === id) : null;
    };
    const place = (el) => {
      const r = el.getBoundingClientRect(), gap = 12, pw = W + 12, ph = H + 44;
      let x = r.right + gap, y = r.top + r.height / 2 - ph / 2;
      if (x + pw > innerWidth - 8) x = r.left - gap - pw; // 오른쪽에 자리가 없으면 왼쪽
      if (x < 8) { x = Math.max(8, Math.min(r.left, innerWidth - pw - 8)); y = r.bottom + gap; if (y + ph > innerHeight - 8) y = r.top - gap - ph; } // 양옆 다 좁으면 위·아래
      y = Math.max(8, Math.min(y, innerHeight - ph - 8));
      pop.style.left = x + 'px'; pop.style.top = y + 'px';
    };
    const show = (el) => {
      const s = slideOf(el);
      if (!s || !S.hasMedia(s)) return;
      const box = pop.querySelector('.peek-media');
      if (s.type === 'text') { box.innerHTML = `<div class="ts-thumb">${S.textSlideHtml(s)}</div>`; }
      else {
        // 먼저 작은 그림을 늘려 바로 보이고, 원본(사진)이 받아지면 선명하게 바꿈
        box.innerHTML = `<img src="${esc(mediaSrc(s.thumbKey || s.key))}" alt="">`;
        if (s.type === 'image' && s.thumbKey && s.thumbKey !== s.key) {
          const hi = new Image();
          hi.onload = () => { if (curEl === el) { const im = box.querySelector('img'); if (im) im.src = hi.src; } };
          hi.src = mediaSrc(s.key);
        }
      }
      const kind = s.type === 'video' ? `영상 · ${fmtDur(s.dur)}` : s.type === 'youtube' ? '유튜브' : s.type === 'text' ? '글자 공지' : '사진';
      pop.querySelector('.peek-cap').innerHTML = `<b>${esc(s.name || '')}</b><span>${kind} · 누르면 크게 보기</span>`;
      const host = el.closest('dialog') || document.body; // 창(날짜별 미리 확인) 안에서는 창 위에 띄움
      if (pop.parentNode !== host) host.appendChild(pop);
      place(el);
      pop.hidden = false;
      scaleTs(pop);
      requestAnimationFrame(() => pop.classList.add('on'));
    };
    const hide = () => { clearTimeout(timer); curEl = null; pop.classList.remove('on'); pop.hidden = true; };
    document.addEventListener('mouseover', (e) => {
      const el = e.target.closest('.s-thumb[data-act="view"], .s-thumb[data-view]');
      if (el === curEl) return;
      hide();
      if (!el || document.body.classList.contains('dragging-slides')) return;
      curEl = el;
      timer = setTimeout(() => { if (curEl === el) show(el); }, 120); // 스쳐 지나갈 때 깜빡이지 않게 아주 잠깐 기다림
    });
    document.addEventListener('mousedown', hide, true);
    addEventListener('scroll', hide, true);
    addEventListener('blur', hide);
  })();

  /* ---------- 크게 보기: 썸네일을 누르면 창으로 크게, 화면을 누르면 전체 화면, X로 돌아오기 ---------- */
  function viewer(list, idx) {
    list = list.filter(S.hasMedia);
    if (!list.length) return;
    idx = Math.max(0, Math.min(idx, list.length - 1));
    const d = document.createElement('dialog');
    d.className = 'lb-dialog';
    d.innerHTML = `<div class="lb-head"><b class="lb-name"></b><span class="lb-count muted"></span><span class="grow"></span>
        <button class="btn small" data-lb="edit" title="이 슬라이드 고치기" hidden>${ic('pencil')} 고치기</button>
        <button class="btn small" data-lb="full" title="전체 화면으로 크게 보기">${ic('frame')} 전체 화면</button>
        <button class="icon-btn lb-x" data-lb="close" title="닫기 (Esc)" aria-label="닫기">${ic('x')}</button></div>
      <div class="lb-stage" tabindex="-1">
        <div class="lb-media"></div>
        <button class="lb-nav prev" data-lb="prev" title="앞 슬라이드 (←)" aria-label="앞 슬라이드">${ic('left')}</button>
        <button class="lb-nav next" data-lb="next" title="다음 슬라이드 (→)" aria-label="다음 슬라이드">${ic('right')}</button>
        <button class="lb-fx" data-lb="exit" title="전체 화면 끝내기 (Esc)" aria-label="전체 화면 끝내기">${ic('x')}</button>
      </div>
      <p class="lb-tip muted small-text">화면을 누르면 전체 화면으로 커져요. 전체 화면에서는 오른쪽 위 X를 누르면 돌아와요.</p>`;
    document.body.appendChild(d);
    const stage = d.querySelector('.lb-stage'), box = d.querySelector('.lb-media');
    const isFull = () => document.fullscreenElement === stage || stage.classList.contains('lb-full');
    const fit = () => { // 글자 공지: 1920×1080을 칸 크기에 맞춤
      const tb = box.querySelector('.ts-thumb');
      if (!tb) return;
      const W = box.clientWidth, H = box.clientHeight;
      const w = Math.min(W, (H * 16) / 9);
      tb.style.width = w + 'px';
      scaleTs(box);
    };
    function show() {
      const s = list[idx];
      box.querySelectorAll('video').forEach((v) => v.pause());
      if (s.type === 'youtube') {
        const y = s.yt || {};
        box.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${esc(y.id)}?autoplay=1&rel=0&playsinline=1${y.start ? '&start=' + y.start : ''}${y.end ? '&end=' + y.end : ''}" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen title="${esc(s.name)}"></iframe>`;
      } else if (s.type === 'video') {
        box.innerHTML = `<video src=""${esc(mediaSrc(s.key))}" controls autoplay playsinline ${s.sound === false ? 'muted' : ''}></video><div class="lb-hit" title="누르면 전체 화면"></div>`;
      } else if (s.type === 'text') {
        box.innerHTML = `<div class="ts-thumb lb-hit-el">${S.textSlideHtml(s)}</div>`;
      } else {
        box.innerHTML = `<img class="lb-hit-el" src="${esc(mediaSrc(s.key))}" alt="${esc(s.name)}">`;
      }
      d.querySelector('.lb-name').textContent = s.name || '이름 없는 슬라이드';
      d.querySelector('[data-lb=edit]').hidden = !(s.type === 'text' || s.type === 'youtube');
      d.querySelector('.lb-count').textContent = list.length > 1 ? `${idx + 1} / ${list.length}` : '';
      $$('.lb-nav', d).forEach((b) => (b.hidden = list.length < 2));
      requestAnimationFrame(fit);
    }
    const goFull = () => {
      if (isFull()) return;
      if (stage.requestFullscreen) stage.requestFullscreen().catch(() => stage.classList.add('lb-full'));
      else stage.classList.add('lb-full'); // 아이폰 등 전체 화면을 못 쓰는 브라우저: 창을 화면 가득
      setTimeout(fit, 120);
    };
    const exitFull = () => {
      if (document.fullscreenElement) document.exitFullscreen();
      stage.classList.remove('lb-full');
      setTimeout(fit, 120);
    };
    const close = () => { exitFull(); box.querySelectorAll('video').forEach((v) => v.pause()); d.close(); d.remove(); removeEventListener('resize', fit); document.removeEventListener('fullscreenchange', onFs); document.removeEventListener('keydown', onKey); };
    const onFs = () => setTimeout(fit, 60);
    const move = (n) => { idx = (idx + n + list.length) % list.length; show(); };
    d.addEventListener('click', (e) => {
      const b = e.target.closest('[data-lb]');
      if (b) {
        const a = b.dataset.lb;
        if (a === 'close') close();
        if (a === 'full') goFull();
        if (a === 'edit') { const s = list[idx]; close(); (s.type === 'text' ? textEditor : ytEditor)(s); }
        if (a === 'exit') exitFull();
        if (a === 'prev') move(-1);
        if (a === 'next') move(1);
        return;
      }
      if (e.target.closest('.lb-hit, .lb-hit-el')) goFull();
      else if (e.target === d) close(); // 창 바깥(어두운 곳)을 누르면 닫기
    });
    const onKey = (e) => {
      if (!d.isConnected) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); move(1); }
      if (e.key === 'Escape' && stage.classList.contains('lb-full')) { e.preventDefault(); exitFull(); }
    };
    document.addEventListener('keydown', onKey);
    d.addEventListener('cancel', (e) => { if (isFull()) { e.preventDefault(); exitFull(); } else { e.preventDefault(); close(); } });
    addEventListener('resize', fit);
    document.addEventListener('fullscreenchange', onFs);
    d.showModal();
    show();
    stage.focus(); // 첫 단추에 초점 테두리가 생기지 않게
  }

  /* ---------- 유튜브 영상 넣기·고치기 ---------- */
  function ytEditor(slide = null) {
    const ch = cur();
    const y0 = slide ? slide.yt || {} : {};
    let info = null, id = y0.id || '', setId = slide ? slide.setId : uploadSetId, when = 'always', lenMode = slide && slide.seconds ? 'sec' : 'end', reqNo = 0;
    const d = document.createElement('dialog');
    d.className = 'ts-dialog yt-dialog';
    d.innerHTML = `<h3>${slide ? '유튜브 영상 고치기' : '유튜브 영상 넣기'}</h3>
      <div class="ts-edit">
        <div class="ts-preview"><div class="yt-prev" id="ytPrev"><span>주소를 넣으면 영상 그림이 보여요</span></div><p class="yt-state" id="ytState" role="status"></p></div>
        <div class="ts-fields">
          <label>유튜브 주소<input class="inp" id="ytUrl" placeholder="예: https://youtu.be/xxxxxxxxxxx" autocomplete="off" spellcheck="false"></label>
          <label>슬라이드 이름<input class="inp" id="ytName" maxlength="60" placeholder="주소를 넣으면 영상 제목이 저절로 들어가요"></label>
          <div class="ts-opt"><span>시작 위치</span>${msHtml('id="ytStart"', y0.start || null, '시작 위치')}<span class="muted small-text">부터</span></div>
          <div class="ts-opt"><span>끝 위치</span>${msHtml('id="ytEnd"', y0.end || null, '끝 위치', ['끝', '-'])}<span class="muted small-text">까지 (비우면 끝까지)</span></div>
          <div class="ts-opt"><span>재생 길이</span><div class="seg" data-len>${[['end', '영상 끝까지'], ['sec', '정한 시간만']].map(([k, n]) => `<button type="button" data-v="${k}" aria-pressed="${k === lenMode}">${n}</button>`).join('')}</div><span id="ytSecBox" ${lenMode === 'sec' ? '' : 'hidden'}>${msHtml('id="ytSec"', slide && slide.seconds ? slide.seconds : 60, '재생할 시간')}</span></div>
          ${slide ? '' : `<div class="ts-opt"><span>넣을 세트</span><select class="inp" data-set>${ch.sets.map((x) => `<option value="${x.id}" ${x.id === setId ? 'selected' : ''}>${esc(x.name)}${isOn(ch, x) ? '' : ' (꺼짐)'}</option>`).join('')}</select></div>
          <div class="ts-opt"><span>보여 줄 기간</span><div class="seg" data-when>${[['always', '계속'], ['today', '오늘만'], ['week', '이번 주까지']].map(([k, n]) => `<button type="button" data-v="${k}" aria-pressed="${k === when}">${n}</button>`).join('')}</div></div>`}
          <p class="note yt-note">${ic('warn')}<span>유튜브는 <b>TV가 인터넷에 연결돼 있을 때만</b> 재생돼요(끊기면 건너뜀). 영상에 따라 광고가 나오거나, 퍼가기를 막아 둔 영상은 재생되지 않아요. 소리는 [화면 꾸미기 → 영상 → 소리]를 따라요.</span></p>
        </div>
      </div>
      <p class="ts-err" role="alert"></p>
      <div class="acts"><button class="btn" value="no">취소</button><button class="btn primary" value="yes">${slide ? '고친 내용 저장' : '영상 넣기'}</button></div>`;
    document.body.appendChild(d);
    const $d = (q) => d.querySelector(q);
    const urlIn = $d('#ytUrl'), nameIn = $d('#ytName'), startIn = $d('#ytStart'), endIn = $d('#ytEnd'), stEl = $d('#ytState'), prev = $d('#ytPrev');
    if (slide) { urlIn.value = `https://youtu.be/${y0.id}`; nameIn.value = slide.name || ''; }
    const setMs = (box, sec) => { const [a, b] = $$('input', box); a.value = Math.floor(sec / 60); b.value = sec % 60; };
    let nameTouched = !!slide;
    nameIn.oninput = () => (nameTouched = true);
    const setState = (cls, html) => { stEl.className = 'yt-state ' + cls; stEl.innerHTML = html; };
    async function check() {
      const r = S.parseYouTube(urlIn.value);
      if (!urlIn.value.trim()) { id = ''; info = null; prev.innerHTML = '<span>주소를 넣으면 영상 그림이 보여요</span>'; setState('', ''); return; }
      if (!r) { id = ''; info = null; prev.innerHTML = '<span>유튜브 주소가 아니에요</span>'; setState('bad', `${ic('warn')} 유튜브 주소를 찾지 못했어요. 유튜브의 [공유] 단추로 복사한 주소를 붙여 넣어 주세요.`); return; }
      const changedId = r.id !== id;
      id = r.id;
      if (changedId && r.start && msVal(startIn) == null) setMs(startIn, r.start);
      prev.innerHTML = `<img src="${S.ytThumb(id)}" alt=""><span class="yt-badge">YouTube</span>`;
      if (!changedId && info) return;
      info = null;
      setState('', '영상을 확인하는 중…');
      const my = ++reqNo;
      try {
        const res = await (await fetch('/api/yt?id=' + id)).json();
        if (my !== reqNo) return;
        info = res;
        if (res.ok) { setState('ok', `${ic('check')}<span>넣을 수 있는 영상이에요${res.author ? ` · ${esc(res.author)}` : ''}</span>`); if (!nameTouched && res.title) nameIn.value = res.title.slice(0, 60); }
        else if (res.reason === 'noembed') setState('bad', `${ic('warn')}<span>이 영상은 올린 사람이 <b>다른 곳에서 재생하지 못하게</b> 막아 두었어요. TV에서 재생되지 않아요.</span>`);
        else if (res.reason === 'notfound') setState('bad', `${ic('warn')} 영상을 찾을 수 없어요. 지워졌거나 비공개 영상일 수 있어요.`);
        else setState('', '영상 정보를 확인하지 못했어요(인터넷 확인). 넣을 수는 있어요.');
      } catch { if (my === reqNo) setState('', '영상 정보를 확인하지 못했어요(인터넷 확인). 넣을 수는 있어요.'); }
    }
    let t;
    urlIn.oninput = () => { clearTimeout(t); t = setTimeout(check, 350); };
    urlIn.onpaste = () => setTimeout(check, 30);
    const pick = (sel, fn) => $$(sel, d).forEach((b) => (b.onclick = () => { fn(b); $$(sel, d).forEach((x) => x.setAttribute('aria-pressed', x === b)); }));
    pick('[data-len] button', (b) => { lenMode = b.dataset.v; $d('#ytSecBox').hidden = lenMode !== 'sec'; });
    pick('[data-when] button', (b) => (when = b.dataset.v));
    const sel = $d('[data-set]'); if (sel) sel.onchange = () => (setId = sel.value);
    const close = () => { d.close(); d.remove(); };
    $d('[value=no]').onclick = close;
    d.addEventListener('cancel', close);
    $d('[value=yes]').onclick = () => {
      const err = (m, el) => { $d('.ts-err').textContent = m; if (el) el.focus(); };
      if (!id) return err('유튜브 주소를 넣어 주세요.', urlIn);
      if (info && !info.ok && info.reason !== 'net' && !d.dataset.forced) { d.dataset.forced = '1'; return err('위에 적힌 문제 때문에 TV에서 재생되지 않을 수 있어요. 그래도 넣으려면 한 번 더 눌러 주세요.'); }
      const start = msVal(startIn) || 0, end = msVal(endIn) || 0, sv = msVal($d('#ytSec'));
      if (isNaN(start) || isNaN(end) || (lenMode === 'sec' && isNaN(sv))) return err('분과 초 칸에는 숫자만 넣어 주세요.', $d('.ms input'));
      if (end && end <= start) return err('끝 위치가 시작 위치보다 뒤여야 해요.', endIn.querySelector('input'));
      const secs = lenMode === 'sec' ? Math.max(5, Math.min(3600, sv || 60)) : null;
      const name = nameIn.value.trim() || (info && info.title) || '유튜브 영상';
      const yt = { id, start: start || 0, end: end || 0 };
      if (slide) {
        Object.assign(slide, { name, yt, thumbKey: S.ytThumb(id), seconds: secs });
        close(); changed({ render: true }); previewSlide(slide.id);
        toast('고쳤어요. TV에는 1~2분 안에 반영돼요.');
        return;
      }
      const today = S.ymd(new Date());
      const sc = {};
      if (when === 'today') { sc.from = today; sc.to = today; }
      if (when === 'week') { const e2 = new Date(); e2.setDate(e2.getDate() + ((5 - e2.getDay() + 7) % 7)); sc.from = today; sc.to = S.ymd(e2); }
      const ns = { id: uid(), type: 'youtube', key: '', thumbKey: S.ytThumb(id), yt, name, size: 0, w: 1920, h: 1080, dur: 0, enabled: true, seconds: secs, fit: null, sound: null, schedule: sc, setId, addedAt: new Date().toISOString() };
      const first = ch.slides.findIndex((x) => x.setId === setId);
      ch.slides.splice(first < 0 ? ch.slides.length : first, 0, ns);
      sortBySets(ch);
      close(); changed({ render: true });
      setTimeout(() => previewSlide(ns.id), 800);
      const x = setById(ch, setId);
      toast(`‘${x.name}’ 세트 맨 앞에 넣었어요.${isOn(ch, x) ? ' TV에는 1~2분 안에 나와요.' : ' 이 세트는 꺼져 있어서 켜야 TV에 나와요.'}`);
    };
    d.showModal();
    urlIn.focus();
    if (slide) check();
  }

  /* ---------- 글자 공지 만들기·고치기 ---------- */
  function textEditor(slide = null) {
    const ch = cur();
    const t = Object.assign({ tag: '알림', title: '', body: '', theme: 'navy', align: 'center' }, slide ? slide.text : {});
    let setId = slide ? slide.setId : uploadSetId, when = 'always';
    const d = document.createElement('dialog');
    d.className = 'ts-dialog';
    d.innerHTML = `<h3>${slide ? '글자 공지 고치기' : '글자로 공지 만들기'}</h3>
      <div class="ts-edit">
        <div class="ts-preview"><div class="ts-thumb" id="tsPrev"></div><small>TV에 나오는 모습이에요. 글이 길면 글자가 저절로 작아져요.</small></div>
        <div class="ts-fields">
          <label>머리말 <small>(비워도 돼요)</small><input class="inp" data-t="tag" maxlength="20" placeholder="예: 알림, 긴급, 행사"></label>
          <div class="ts-lines" data-lines="title" data-max="3"><span class="ts-lbl">제목 <small>(칸 하나가 TV에서 한 줄이에요)</small></span><div class="ts-rows"></div><button type="button" class="btn small ghost ts-add">${ic('plus')} 제목 줄 추가</button></div>
          <div class="ts-lines" data-lines="body" data-max="8"><span class="ts-lbl">내용 <small>(비워도 돼요 · 줄 칸에서 Enter를 누르면 다음 줄이 생겨요)</small></span><div class="ts-rows"></div><button type="button" class="btn small ghost ts-add">${ic('plus')} 내용 줄 추가</button></div>
          <div class="ts-opt"><span>색</span><div class="ts-swatches">${S.TEXT_THEMES.map(([k, n]) => `<button type="button" class="ts-sw ts-${k}" data-theme="${k}" title="${n}" aria-label="${n}" aria-pressed="${t.theme === k}">가</button>`).join('')}</div></div>
          <div class="ts-opt ts-size"><span>제목 크기</span><input type="range" min="50" max="160" step="5" data-size="titleSize" aria-label="제목 글자 크기"><output></output><button type="button" class="btn small ghost" data-sreset="titleSize" title="기본 크기로">기본</button></div>
          <div class="ts-opt ts-size"><span>내용 크기</span><input type="range" min="50" max="180" step="5" data-size="bodySize" aria-label="내용 글자 크기"><output></output><button type="button" class="btn small ghost" data-sreset="bodySize" title="기본 크기로">기본</button></div>
          <div class="ts-opt"><span>정렬</span><div class="seg" data-align>${[['center', '가운데'], ['left', '왼쪽']].map(([k, n]) => `<button type="button" data-v="${k}" aria-pressed="${t.align === k}">${n}</button>`).join('')}</div></div>
          ${slide ? '' : `<div class="ts-opt"><span>넣을 세트</span><select class="inp" data-set>${ch.sets.map((x) => `<option value="${x.id}" ${x.id === setId ? 'selected' : ''}>${esc(x.name)}${isOn(ch, x) ? '' : ' (꺼짐)'}</option>`).join('')}</select></div>
          <div class="ts-opt"><span>보여 줄 기간</span><div class="seg" data-when>${[['always', '계속'], ['today', '오늘만'], ['week', '이번 주까지']].map(([k, n]) => `<button type="button" data-v="${k}" aria-pressed="${k === when}">${n}</button>`).join('')}</div></div>`}
        </div>
      </div>
      <p class="ts-err" role="alert"></p>
      <div class="acts"><button class="btn" value="no">취소</button><button class="btn primary" value="yes">${slide ? '고친 내용 저장' : '공지 만들기'}</button></div>`;
    document.body.appendChild(d);
    const prev = d.querySelector('#tsPrev');
    const draw = () => { prev.innerHTML = S.textSlideHtml({ text: t }); scaleTs(d); };
    $$('[data-t]', d).forEach((inp) => { inp.value = t[inp.dataset.t] || ''; inp.oninput = () => { t[inp.dataset.t] = inp.value; draw(); }; });
    // 제목·내용: 줄마다 칸 하나. 저장은 줄바꿈(\n)으로 이어 붙인 글
    $$('[data-lines]', d).forEach((wrap) => {
      const key = wrap.dataset.lines, max = Number(wrap.dataset.max), rows = wrap.querySelector('.ts-rows'), add = wrap.querySelector('.ts-add');
      const ph = key === 'title' ? ['예: 오늘 늘봄교실은', '예: 2층 도서실에서 해요', ''] : ['예: 강당 공사로 오늘 하루만 장소를 옮겨요.', '예: 끝나는 시각은 그대로 오후 5시예요.'];
      const lines = () => $$('input', rows).map((x) => x.value);
      const sync = () => { t[key] = lines().join('\n').replace(/\n+$/, ''); add.hidden = rows.children.length >= max; draw(); };
      const row = (v, at) => {
        const r = document.createElement('div');
        r.className = 'ts-row';
        r.innerHTML = `<span class="ts-grip" title="끌어서 줄 순서 바꾸기 (Alt+↑↓)" aria-hidden="true">${ic('grip')}</span><span class="ts-no"></span><input class="inp" maxlength="${key === 'title' ? 40 : 80}"><button type="button" class="icon-btn" title="이 줄 지우기" aria-label="이 줄 지우기">${ic('x')}</button>`;
        const inp = r.querySelector('input');
        inp.value = v || '';
        inp.oninput = sync;
        inp.onkeydown = (e) => {
          if (e.isComposing || e.keyCode === 229) return; // 한글 입력 중인 Enter는 건너뜀
          if (e.key === 'Enter') { e.preventDefault(); if (rows.children.length < max) { const n = row('', r.nextSibling); renum(); sync(); n.querySelector('input').focus(); } }
          if (e.key === 'Backspace' && !inp.value && rows.children.length > 1) { e.preventDefault(); const prevR = r.previousElementSibling || r.nextElementSibling; r.remove(); renum(); sync(); const pi = prevR.querySelector('input'); pi.focus(); pi.setSelectionRange(pi.value.length, pi.value.length); }
          if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { // Alt+↑↓: 이 줄을 위·아래로 옮기기
            e.preventDefault();
            const to = e.key === 'ArrowUp' ? r.previousElementSibling : r.nextElementSibling;
            if (to) { e.key === 'ArrowUp' ? rows.insertBefore(r, to) : rows.insertBefore(to, r); renum(); sync(); inp.focus(); }
            return;
          }
          if (e.key === 'ArrowDown' && r.nextElementSibling) r.nextElementSibling.querySelector('input').focus();
          if (e.key === 'ArrowUp' && r.previousElementSibling) r.previousElementSibling.querySelector('input').focus();
        };
        r.querySelector('button').onclick = () => { if (rows.children.length > 1) r.remove(); else inp.value = ''; renum(); sync(); };
        rows.insertBefore(r, at || null);
        return r;
      };
      const renum = () => $$('.ts-row', rows).forEach((r, i) => { r.querySelector('.ts-no').textContent = i + 1; const inp = r.querySelector('input'); inp.placeholder = ph[i] || ''; inp.setAttribute('aria-label', `${key === 'title' ? '제목' : '내용'} ${i + 1}번째 줄`); });
      const init = String(t[key] || '').split(/\r?\n/);
      init.slice(0, max).forEach((v) => row(v));
      renum();
      add.hidden = rows.children.length >= max;
      add.onclick = () => { const n = row(''); renum(); sync(); n.querySelector('input').focus(); };
      // 손잡이(⋮⋮)를 잡고 끌어서 줄 순서 바꾸기 (마우스·손가락 모두)
      rows.addEventListener('pointerdown', (e) => {
        const g = e.target.closest('.ts-grip');
        if (!g || rows.children.length < 2) return;
        e.preventDefault();
        const r = g.closest('.ts-row');
        r.classList.add('dragging');
        rows.classList.add('sorting');
        // 줄을 옮기면 손잡이가 문서 안에서 자리를 바꾸므로, 움직임은 창 전체에서 받음
        const move = (ev) => {
          let before = null;
          for (const o of rows.children) {
            if (o === r) continue;
            const b = o.getBoundingClientRect();
            if (ev.clientY < b.top + b.height / 2) { before = o; break; }
          }
          if (before !== r.nextElementSibling && before !== r) { rows.insertBefore(r, before); renum(); sync(); } // 끄는 동안 왼쪽 미리보기도 바로 바뀜
        };
        const up = () => {
          r.classList.remove('dragging'); rows.classList.remove('sorting');
          removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
          renum(); sync();
        };
        addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
      });
    });
    const pick = (sel, fn) => $$(sel, d).forEach((b) => (b.onclick = () => { fn(b); $$(sel, d).forEach((x) => x.setAttribute('aria-pressed', x === b)); draw(); }));
    pick('[data-theme]', (b) => (t.theme = b.dataset.theme));
    pick('[data-align] button', (b) => (t.align = b.dataset.v));
    // 글자 크기 슬라이더 (100% = 기본). 글이 화면보다 크면 TV에서 저절로 줄어듦
    $$('[data-size]', d).forEach((r) => {
      const k = r.dataset.size, out = r.nextElementSibling;
      const sync = () => { out.textContent = r.value + '%'; r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min)) * 100 + '%'); };
      r.value = t[k] || 100; sync();
      r.oninput = () => { t[k] = Number(r.value); sync(); draw(); };
      d.querySelector(`[data-sreset="${k}"]`).onclick = () => { r.value = 100; t[k] = 100; sync(); draw(); };
    });
    pick('[data-when] button', (b) => (when = b.dataset.v));
    const sel = d.querySelector('[data-set]'); if (sel) sel.onchange = () => (setId = sel.value);
    const close = () => { d.close(); d.remove(); };
    d.querySelector('[value=no]').onclick = close;
    d.addEventListener('cancel', close);
    d.querySelector('[value=yes]').onclick = () => {
      const clean = (v) => String(v || '').split('\n').map((x) => x.trim()).filter(Boolean).join('\n');
      t.title = clean(t.title); t.body = clean(t.body); t.tag = t.tag.trim();
      if (!t.title) { d.querySelector('.ts-err').textContent = '제목을 써 주세요. TV에 가장 크게 나오는 글이에요.'; d.querySelector('[data-lines=title] input').focus(); return; }
      const nm = t.title.replace(/\n/g, ' ');
      if (slide) {
        const oldT = ((slide.text || {}).title || '').replace(/\n/g, ' ');
        if (!slide.name || slide.name === (slide.text || {}).title || slide.name === oldT || slide.name === oldT + ' 복사본') slide.name = nm; // 이름을 따로 바꾸지 않았으면 제목을 따라감
        slide.text = t;
        close(); changed({ render: true }); previewSlide(slide.id);
        toast('고쳤어요. TV에는 1~2분 안에 반영돼요.');
        return;
      }
      const today = S.ymd(new Date());
      const sc = {};
      if (when === 'today') { sc.from = today; sc.to = today; }
      if (when === 'week') { const e2 = new Date(); e2.setDate(e2.getDate() + ((5 - e2.getDay() + 7) % 7)); sc.from = today; sc.to = S.ymd(e2); }
      const ns = { id: uid(), type: 'text', key: '', thumbKey: '', name: nm, text: t, size: 0, w: 1920, h: 1080, dur: 0, enabled: true, seconds: null, fit: null, sound: null, schedule: sc, setId, addedAt: new Date().toISOString() };
      const first = ch.slides.findIndex((x) => x.setId === setId);
      ch.slides.splice(first < 0 ? ch.slides.length : first, 0, ns);
      sortBySets(ch);
      close(); changed({ render: true });
      setTimeout(() => previewSlide(ns.id), 800);
      const x = setById(ch, setId);
      toast(`‘${x.name}’ 세트 맨 앞에 넣었어요.${isOn(ch, x) ? ' TV에는 1~2분 안에 나와요.' : ' 이 세트는 꺼져 있어서 켜야 TV에 나와요.'}`);
    };
    d.showModal();
    draw();
    requestAnimationFrame(() => scaleTs(d));
    d.querySelector('[data-lines=title] input').focus();
  }

  function bindDrop() {
    const d = $('#drop');
    if (!d) return;
    d.onclick = () => $('#filePick').click();
    d.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#filePick').click(); } };
    d.ondragover = (e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); d.classList.add('over'); } };
    d.ondragleave = () => d.classList.remove('over');
    d.ondrop = (e) => { e.preventDefault(); d.classList.remove('over'); addFiles(Array.from(e.dataTransfer.files)); };
  }

  function bindSlideList() {
    const list = $('#slideList');
    if (!list) return;
    // 값 바꾸기
    list.addEventListener('click', (e) => {
      const box = e.target.closest('input[data-sel]');
      if (!box) return;
      if (dragJustEnded) { e.preventDefault(); e.stopPropagation(); return; }
      e.stopPropagation();
      const ch = cur();
      const id = box.closest('.slide').dataset.id;
      const on = box.checked;
      if (e.shiftKey && lastChecked) {
        const a = ch.slides.findIndex((x) => x.id === lastChecked), b = ch.slides.findIndex((x) => x.id === id);
        if (a >= 0 && b >= 0) for (let k = Math.min(a, b); k <= Math.max(a, b); k++) on ? selected.add(ch.slides[k].id) : selected.delete(ch.slides[k].id);
      } else on ? selected.add(id) : selected.delete(id);
      lastChecked = id;
      refreshSelection();
    }, true);
    list.addEventListener('focusout', (e) => {
      const box = e.target.closest && e.target.closest('[data-ytms]');
      if (box && !box.contains(e.relatedTarget)) applyYtms(box);
    });
    list.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.closest('[data-ytms]')) { e.preventDefault(); e.target.blur(); } });
    list.addEventListener('change', (e) => {
      if (e.target.matches('input[data-sel]')) return;
      const sp = e.target.closest('.set-sched');
      if (sp) { if (editSched(schedOf(setById(cur(), sp.dataset.setsched)), e)) changed({ render: true }); return; }
      const { s } = findSlide(e.target);
      if (!s) return;
      const f = e.target.dataset.sf, scf = e.target.dataset.sc;
      if (f === 'enabled') { s.enabled = e.target.checked; changed({ render: true }); }
      else if (f === 'name') { s.name = e.target.value.trim() || s.name; changed(); }
      else if (f === 'seconds') { const v = Math.round(Number(e.target.value)); s.seconds = v >= 2 ? Math.min(600, v) : null; changed({ render: true }); }
      else if (e.target.closest('[data-ytms]')) return; // 분·초 칸은 두 칸을 다 쓰고 나갈 때 한꺼번에 반영 (아래 focusout)
      else if (scf) { editSched(schedOf(s), e); changed({ render: true }); }
    });
    list.addEventListener('keydown', (e) => { if (e.target.classList.contains('s-name') && e.key === 'Enter') e.target.blur(); });
    // 버튼
    list.addEventListener('click', async (e) => {
      const sp = e.target.closest('.set-sched');
      if (sp) { if (editSched(schedOf(setById(cur(), sp.dataset.setsched)), e)) changed({ render: true }); return; }
      const { ch, i, s, row } = findSlide(e.target);
      if (!s) return;
      const btn = e.target.closest('button, [data-act]');
      if (!btn) return;
      if (btn.dataset.ytlen) { s.seconds = btn.dataset.ytlen === 'sec' ? s.seconds || 60 : null; changed({ render: true }); if (s.seconds) setTimeout(() => document.querySelector(`#yts-${s.id} input`)?.select(), 50); return; }
      if (btn.dataset.sseg) {
        s[btn.dataset.sseg] = JSON.parse(btn.dataset.v);
        changed({ render: true });
        return;
      }
      if (editSched(schedOf(s), e)) { changed({ render: true }); return; }
      const act = btn.dataset.act;
      if (act === 'preview') previewSlide(s.id);
      if (act === 'view') { previewSlide(s.id); const all = ch.slides.filter(S.hasMedia); viewer(all, all.indexOf(s)); }
      if (act === 'edittext') textEditor(s);
      if (act === 'edityt') ytEditor(s);
      if (act === 'detail') { openDetails.has(s.id) ? openDetails.delete(s.id) : openDetails.add(s.id); renderPanel(); }
      if (act === 'menu') { e.stopPropagation(); showSlideMenu(btn, ch, i, s); }
    });
    bindPointerDrag(list);
  }

  /* ---------- 끌어서 옮기기 (마우스·손가락 모두) ----------
     체크박스나 손잡이(⋮⋮)를 잡고 끌면 옮겨짐. 고른 슬라이드 위에서 끌면 고른 것 전체가 함께 움직임.
     다른 슬라이드 위에 놓으면 그 앞/뒤로, 세트 제목이나 빈 세트에 놓으면 그 세트 맨 끝으로 들어감. */
  let dragJustEnded = false;
  function bindPointerDrag(list) {
    list.addEventListener('pointerdown', (e) => {
      const grip = e.target.closest('.s-check, .s-handle');
      if (!grip || e.button > 0) return;
      const row = grip.closest('.slide');
      const ch = cur();
      const sx = e.clientX, sy = e.clientY;
      let drag = null;
      const onMove = (ev) => {
        if (!drag) {
          if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 8) return;
          drag = startDrag(ch, row, ev);
        }
        ev.preventDefault();
        moveDrag(drag, ev.clientX, ev.clientY);
      };
      const finish = (ev, cancel) => {
        removeEventListener('pointermove', onMove);
        removeEventListener('pointerup', onUp);
        removeEventListener('pointercancel', onCancel);
        removeEventListener('keydown', onKey);
        if (!drag) return;
        dragJustEnded = true;
        setTimeout(() => (dragJustEnded = false), 50);
        endDrag(ch, drag, cancel);
      };
      const onUp = (ev) => finish(ev, false);
      const onCancel = (ev) => finish(ev, true);
      const onKey = (ev) => { if (ev.key === 'Escape') finish(ev, true); };
      addEventListener('pointermove', onMove, { passive: false });
      addEventListener('pointerup', onUp);
      addEventListener('pointercancel', onCancel);
      addEventListener('keydown', onKey);
    });
  }
  function startDrag(ch, row, ev) {
    const id = row.dataset.id;
    const ids = selected.has(id) && selected.size > 1 ? ch.slides.filter((s) => selected.has(s.id)).map((s) => s.id) : [id];
    const first = ch.slides.find((s) => s.id === ids[0]);
    const ghost = document.createElement('div');
    ghost.className = 'drag-ghost';
    ghost.innerHTML = `${first.type === 'text' ? `<span class="ghost-ts ts-${esc((first.text || {}).theme || 'navy')}"></span>` : `<img src="${esc(mediaSrc(first.thumbKey || first.key))}" alt="">`}<span><b>${ids.length > 1 ? `슬라이드 ${ids.length}개` : esc(first.name)}</b><small>옮기는 중…</small></span>`;
    document.body.appendChild(ghost);
    document.body.classList.add('dragging-slides');
    ids.forEach((x) => document.querySelector(`.slide[data-id="${x}"]`)?.classList.add('dragging'));
    const d = { ids, ghost, target: null, x: ev.clientX, y: ev.clientY, raf: 0 };
    const tick = () => { autoScroll(d); d.raf = requestAnimationFrame(tick); };
    d.raf = requestAnimationFrame(tick);
    return d;
  }
  function autoScroll(d, refind) {
    const top = (innerWidth <= 960 ? ($('.preview-col')?.getBoundingClientRect().bottom || 0) : 0) + 70;
    const bar = document.body.classList.contains('has-sel') && innerWidth <= 640 ? ($('#selbar')?.offsetHeight || 0) + 16 : 0;
    const bottom = innerHeight - bar - 70;
    if (d.y < top) scrollBy(0, -Math.min(24, (top - d.y) / 3 + 4));
    else if (d.y > bottom) scrollBy(0, Math.min(24, (d.y - bottom) / 3 + 4));
    else return;
    refind ? refind() : findTarget(d); // 화면이 움직였으니 놓을 자리 다시 계산
  }
  function moveDrag(d, x, y) {
    d.x = x; d.y = y;
    d.ghost.style.transform = `translate(${x + 14}px, ${y + 14}px)`;
    findTarget(d);
  }
  function findTarget(d) {
    $$('.drop-before, .drop-after, .set-sec.drop-into, .set-drop.over').forEach((el) => el.classList.remove('drop-before', 'drop-after', 'drop-into', 'over'));
    const el = document.elementFromPoint(d.x, d.y);
    const ch = cur();
    d.target = null;
    if (!el) return;
    const row = el.closest('#slideList .slide');
    const sec = el.closest('#slideList .set-sec');
    hideMark();
    if (row && !d.ids.includes(row.dataset.id)) {
      const r = row.getBoundingClientRect();
      const before = d.y < r.top + r.height / 2;
      const nb = before ? row.previousElementSibling : row.nextElementSibling; // 옆 줄과의 사이 한가운데에 막대
      const nr = nb && nb.classList.contains('slide') ? nb.getBoundingClientRect() : null;
      const y = before ? (nr ? (nr.bottom + r.top) / 2 : r.top - 5) : (nr ? (r.bottom + nr.top) / 2 : r.bottom + 5);
      const s = ch.slides.find((x) => x.id === row.dataset.id);
      d.target = { setId: s.setId, rowId: s.id, before };
      showMark(y, r.left, r.width, `여기로 · ‘${setById(ch, s.setId).name}’ 세트`);
    } else if (sec && !row) {
      sec.classList.add('drop-into');
      sec.querySelector('.set-drop')?.classList.add('over');
      d.target = { setId: sec.dataset.set };
      const rows = $$('.slide', sec), r = sec.getBoundingClientRect();
      if (rows.length) { const lr = rows[rows.length - 1].getBoundingClientRect(); showMark(lr.bottom + 5, lr.left, lr.width, `여기로 · ‘${setById(ch, sec.dataset.set).name}’ 세트 맨 끝`); }
    }
    const label = d.ghost.querySelector('small');
    const st = d.target && setById(ch, d.target.setId);
    label.textContent = st ? `→ ‘${st.name}’ 세트${d.target.rowId ? '' : ' 맨 끝'}` : '옮길 자리에 놓으세요';
  }
  function endDrag(ch, d, cancel) {
    cancelAnimationFrame(d.raf);
    d.ghost.remove();
    hideMark();
    document.body.classList.remove('dragging-slides');
    $$('.dragging, .drop-before, .drop-after, .drop-into, .set-drop.over').forEach((el) => el.classList.remove('dragging', 'drop-before', 'drop-after', 'drop-into', 'over'));
    if (cancel || !d.target) return;
    const before = ch.slides.map((s) => ({ s, setId: s.setId }));  // 되돌리기용
    const moving = ch.slides.filter((s) => d.ids.includes(s.id));
    const fromSets = new Set(moving.map((s) => s.setId));
    ch.slides = ch.slides.filter((s) => !d.ids.includes(s.id));
    moving.forEach((s) => (s.setId = d.target.setId));
    let at;
    if (d.target.rowId) {
      at = ch.slides.findIndex((s) => s.id === d.target.rowId) + (d.target.before ? 0 : 1);
    } else {
      const last = ch.slides.map((s) => s.setId).lastIndexOf(d.target.setId);
      at = last >= 0 ? last + 1 : ch.slides.length;
    }
    ch.slides.splice(at, 0, ...moving);
    sortBySets(ch);
    collapsedSets.delete(d.target.setId);
    changed({ render: true });
    const st = setById(ch, d.target.setId);
    const crossed = [...fromSets].some((x) => x !== d.target.setId);
    toast(crossed ? `${moving.length > 1 ? moving.length + '개를' : `‘${moving[0].name}’을(를)`} ‘${st.name}’ 세트로 옮겼어요.` : '순서를 바꿨어요.', {
      label: '되돌리기',
      run: () => { before.forEach((x) => (x.s.setId = x.setId)); ch.slides = before.map((x) => x.s); changed({ render: true }); },
    }, 8000);
  }

  function closeMenu() { if (openMenu) { openMenu.remove(); openMenu = null; } }
  document.addEventListener('click', (e) => { if (openMenu && !openMenu.contains(e.target)) closeMenu(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });

  function showSlideMenu(btn, ch, i, s) {
    closeMenu();
    const group = slidesIn(ch, s.setId);
    const gi = group.indexOf(s);
    const otherSets = ch.sets.filter((x) => x.id !== s.setId);
    const m = document.createElement('div');
    m.className = 'menu';
    m.innerHTML = `
      <button data-m="preview">${ic('eye')} 미리보기에서 보기</button>
      ${s.type === 'text' ? `<button data-m="edit">${ic('pencil')} 글자·색·크기 고치기</button>` : s.type === 'youtube' ? `<button data-m="edit">${ic('pencil')} 주소·재생 구간 고치기</button>` : ''}
      <button data-m="dupe">${ic('copy')} 복사본 만들기</button>
      <hr>
      <button data-m="top" ${gi === 0 ? 'disabled' : ''}>${ic('up')} 세트 맨 위로</button>
      <button data-m="up" ${gi === 0 ? 'disabled' : ''}>${ic('up')} 위로 한 칸</button>
      <button data-m="down" ${gi === group.length - 1 ? 'disabled' : ''}>${ic('down')} 아래로 한 칸</button>
      <button data-m="bottom" ${gi === group.length - 1 ? 'disabled' : ''}>${ic('down')} 세트 맨 아래로</button>
      ${otherSets.length ? '<hr>' + otherSets.map((x) => `<button data-m="mvset" data-set="${x.id}">${ic('box')} ‘${esc(x.name)}’ 세트로 옮기기</button>`).join('')
        + otherSets.map((x) => `<button data-m="cpset" data-set="${x.id}">${ic('copy')} ‘${esc(x.name)}’ 세트에도 넣기</button>`).join('') : ''}

      <hr>
      <button data-m="del" class="danger">${ic('trash')} 지우기</button>`;
    btn.parentElement.appendChild(m);
    openMenu = m;
    // 화면 아래로 넘치면 위로 펼치기
    const r = m.getBoundingClientRect();
    if (r.bottom > innerHeight - 8) { m.style.top = 'auto'; m.style.bottom = '100%'; }
    m.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-m]');
      if (!b || b.disabled) return;
      e.stopPropagation();
      closeMenu();
      const act = b.dataset.m;
      // 세트 안에서만 움직임: 같은 세트의 다른 슬라이드 앞이나 뒤로
      const reinsert = (target, before) => { const [x] = ch.slides.splice(i, 1); const at = ch.slides.indexOf(target); ch.slides.splice(before ? at : at + 1, 0, x); changed({ render: true }); };
      if (act === 'preview') previewSlide(s.id);
      if (act === 'edit') (s.type === 'text' ? textEditor : ytEditor)(s);
      if (act === 'dupe') { // 바로 아래에 똑같은 슬라이드 하나 더 (글자 공지를 조금 바꿔 새로 만들 때 편함)
        const c = { ...clone(s), id: uid(), name: s.name + ' 복사본', addedAt: new Date().toISOString() };
        ch.slides.splice(i + 1, 0, c);
        changed({ render: true });
        toast(`‘${s.name}’ 복사본을 바로 아래에 만들었어요.`);
        if (s.type === 'text') setTimeout(() => textEditor(c), 300);
      }
      if (act === 'top') reinsert(group[0], true);
      if (act === 'up') reinsert(group[gi - 1], true);
      if (act === 'down') reinsert(group[gi + 1], false);
      if (act === 'bottom') reinsert(group[group.length - 1], false);
      if (act === 'mvset') { s.setId = b.dataset.set; sortBySets(ch); changed({ render: true }); toast(`‘${setById(ch, s.setId).name}’ 세트로 옮겼어요.`); }
      if (act === 'cpset') { ch.slides.push({ ...clone(s), id: uid(), setId: b.dataset.set }); sortBySets(ch); changed({ render: true }); toast(`‘${setById(ch, b.dataset.set).name}’ 세트 맨 뒤에도 넣었어요. 사진 파일은 같은 것을 써요.`); }

      if (act === 'del') {
        const removed = ch.slides.splice(i, 1)[0];
        openDetails.delete(removed.id);
        changed({ render: true });
        toast(`‘${removed.name}’을(를) 지웠어요.`, { label: '되돌리기', run: () => { ch.slides.splice(Math.min(i, ch.slides.length), 0, removed); changed({ render: true }); } }, 8000);
      }
    });
  }

  // 1분마다 상태(재생 중/예약) 다시 계산
  setInterval(() => {
    if (state && tab === 'slides' && !document.activeElement?.matches('input, textarea, select') && !openMenu) renderPanel();
  }, 60 * 1000);

  /* ================= 화면 꾸미기 탭 ================= */
  const get = (o, path) => path.split('.').reduce((a, k) => a?.[k], o);
  const set = (o, path, v) => { const ks = path.split('.'); const last = ks.pop(); ks.reduce((a, k) => (a[k] = a[k] || {}), o)[last] = v; };

  const C = {
    slider: (path, min, max, step, fmt) => {
      const v = get(cur().settings, path);
      return `<div class="row"><input type="range" min="${min}" max="${max}" step="${step}" value="${v}" data-path="${path}" data-type="num" data-fmt="${fmt}" aria-label="${fmt}"><span class="val" data-val="${path}">${fmtVal(v, fmt)}</span></div>`;
    },
    toggle: (path, label) => `<label class="switch"><input type="checkbox" data-path="${path}" data-type="bool" ${get(cur().settings, path) ? 'checked' : ''}><span class="tg"></span><span>${label}</span></label>`,
    check: (path, label) => `<label class="chk"><input type="checkbox" data-path="${path}" data-type="bool" ${get(cur().settings, path) ? 'checked' : ''}> ${label}</label>`,
    color: (path, sw = []) => `<div class="row"><input type="color" value="${get(cur().settings, path)}" data-path="${path}" data-type="str" aria-label="색 고르기"><div class="swatches">${sw.map((c) => `<button type="button" style="background:${c}" data-swatch="${path}" data-c="${c}" title="${c}"></button>`).join('')}</div></div>`,
    pos: (path) => {
      const v = get(cur().settings, path);
      return `<div class="row"><div class="pos" role="group">${S.POSITIONS.map(([k, l]) => `<button type="button" data-pos="${path}" data-v="${k}" aria-pressed="${v === k}" title="${l}" aria-label="${l}"></button>`).join('')}</div><span class="pos-label">${S.POSITIONS.find((x) => x[0] === v)?.[1] || ''}</span></div>`;
    },
    time: (path) => `<input type="time" class="inp time" value="${get(cur().settings, path)}" data-path="${path}" data-type="str">`,
  };
  function fmtVal(v, fmt) {
    if (fmt === 'sec') return v + '초';
    if (fmt === 'sec1') return Number(v).toFixed(1) + '초';
    if (fmt === 'pct') return v + '%';
    if (String(fmt).startsWith('rel')) return Math.round((v / Number(fmt.slice(3))) * 100) + '%';
    if (fmt === 'pxw') return Math.round((v / 1920) * 100) + '% (화면 폭)';
    if (fmt === 'speed') return ['', '아주 느리게', '느리게', '보통', '빠르게', '아주 빠르게'][v];
    return v;
  }
  // 세그먼트 버튼 (값은 JSON으로 보관)
  function segS(path, opts) {
    const v = get(cur().settings, path);
    return `<div class="seg" role="group">${opts.map(([val, l]) => `<button type="button" data-seg="${path}" data-v='${esc(JSON.stringify(val))}' aria-pressed="${JSON.stringify(v) === JSON.stringify(val)}">${esc(l)}</button>`).join('')}</div>`;
  }

  function section(key, icon, title, sub, body, showPath) {
    const on = showPath ? get(cur().settings, showPath) : true;
    return `<div class="card ${on ? '' : 'off'}" data-sec="${key}">
      <div class="card-head"><h2>${ic(icon)} ${title} ${sub ? `<span class="sub">${sub}</span>` : ''}</h2>
        <div class="row">${showPath ? C.toggle(showPath, showPath.endsWith('enabled') ? (on ? '사용' : '안 씀') : on ? '보이기' : '숨김') : ''}<button class="btn small ghost" data-reset="${key}" title="이 부분만 처음 값으로">기본값</button></div></div>
      <div class="card-body fields">${body}</div></div>`;
  }
  const F = (label, html, hint) => `<div class="field"><span class="lbl">${label}</span>${html}</div>${hint ? `<div class="field"><span></span><span class="hint" style="margin:0">${hint}</span></div>` : ''}`;

  // 한 줄 문구 목록 (예전 자료는 text의 줄을 목록으로 바꿈). 옛 TV를 위해 text에도 켜진 문구를 줄로 넣어 둠
  function tickerItems(st) {
    if (!Array.isArray(st.ticker.items)) st.ticker.items = String(st.ticker.text || '').split('\n').map((x) => x.trim()).filter(Boolean).map((text) => ({ text, on: true }));
    if (!st.ticker.items.length) st.ticker.items.push({ text: '', on: true });
    st.ticker.items.forEach((x) => { if (!x.id) x.id = 'tk-' + uid(); }); // TV별 문구 고르기에 씀
    return st.ticker.items;
  }
  const syncTickerText = (st) => (st.ticker.text = S.tickerLines(st.ticker).join('\n'));
  function bindTicker(p) {
    const st = cur().settings;
    const idx = (el) => Number(el.closest('[data-tk]').dataset.tk);
    $$('[data-tktext]', p).forEach((inp) => (inp.oninput = () => { tickerItems(st)[idx(inp)].text = inp.value; syncTickerText(st); changed(); }));
    $$('[data-tkon]', p).forEach((cb) => (cb.onchange = () => { tickerItems(st)[idx(cb)].on = cb.checked; syncTickerText(st); changed({ render: true }); }));
    $$('[data-tkdel]', p).forEach((b) => (b.onclick = () => {
      const i = idx(b), items = tickerItems(st), [x] = items.splice(i, 1);
      syncTickerText(st); changed({ render: true });
      if (x.text.trim()) toast('문구를 지웠어요.', { label: '되돌리기', run: () => { items.splice(i, 0, x); syncTickerText(st); changed({ render: true }); } }, 8000);
    }));
    $$('[data-tkup]', p).forEach((b) => (b.onclick = () => { const i = idx(b), it = tickerItems(st); [it[i - 1], it[i]] = [it[i], it[i - 1]]; syncTickerText(st); changed({ render: true }); }));
    const add = p.querySelector('[data-tkadd]');
    if (add) add.onclick = () => { tickerItems(st).push({ id: 'tk-' + uid(), text: '', on: true }); changed({ render: true }); setTimeout(() => { const l = $$('[data-tktext]', p); l[l.length - 1]?.focus(); }, 30); };
  }

  function renderLook(p) {
    const st = cur().settings;
    const logoUrl = st.logo.key ? mediaSrc(st.logo.key) : '';
    const sleepUrl = st.sleep.imageKey ? mediaSrc(st.sleep.imageKey) : '';
    p.innerHTML = `
      ${section('slide', 'play', '슬라이드 넘김', '', `
        ${F('사진 보여 주는 시간', C.slider('interval', 3, 60, 1, 'sec'), '영상은 이 값과 상관없이 끝까지 재생돼요. 슬라이드마다 따로 정할 수도 있어요.')}
        ${F('넘어가는 효과', segS('transition', [['fade', '서서히'], ['slide', '밀어내기'], ['zoom', '확대'], ['none', '없음']]))}
        ${st.transition !== 'none' ? F('효과 속도', C.slider('transitionSec', 0.3, 3, 0.1, 'sec1')) : ''}
        ${F('순서', segS('shuffle', [[false, '차례대로'], [true, '무작위']]))}
        ${F('16:9가 아닌 사진', segS('fit', [['contain', '전체 보이기'], ['cover', '꽉 채우기']]), st.fit === 'contain' ? '사진 전체가 보이고, 남는 자리는 아래 방식으로 채워요.' : '화면을 가득 채우고, 넘치는 가장자리는 잘려요.')}
        ${st.fit === 'contain' ? F('남는 자리', `<div class="row">${segS('fitBg', [['blur', '흐린 사진'], ['color', '단색']])}${st.fitBg === 'color' ? C.color('bgColor', ['#000000', '#ffffff', '#16325c']) : ''}</div>`) : ''}
      `)}
      ${section('video', 'sound', '영상', '', `
        ${F('소리', segS('video.sound', [[false, '끄기'], [true, '켜기']]), '브라우저는 사람이 화면을 한 번 누르기 전까지 소리를 막을 수 있어요. TV를 켠 뒤 한 번 눌러 주거나, [TV 연결]의 ‘자동 실행 바로가기’를 쓰면 처음부터 소리가 나요.')}
        ${st.video.sound ? F('음량', C.slider('video.volume', 0, 100, 5, 'pct')) : ''}
      `)}
      ${section('clock', 'clock', '시계', '', `
        ${F('위치', C.pos('clock.pos'))}
        ${F('크기', C.slider('clock.size', 30, 220, 2, 'rel72'))}
        ${F('표시', `<div class="row">${segS('clock.h24', [[false, '오전/오후'], [true, '24시간']])}${C.check('clock.seconds', '초')}${C.check('clock.date', '날짜·요일')}</div>`)}
        ${F('글자색', C.color('clock.color', ['#ffffff', '#ffd54a', '#111111']))}
        ${F('배경 상자', `<div class="row">${C.check('clock.box', '어두운 상자 깔기')}${st.clock.box ? C.slider('clock.boxOpacity', 10, 90, 5, 'pct') : ''}</div>`, '밝은 사진 위에서도 글자가 잘 보이게 해요.')}
      `, 'clock.show')}
      ${section('weather', 'sun', '날씨', '15분마다 새로 받음', `
        ${F('지역', `<select class="inp" data-city>${S.CITIES.map(([n]) => `<option ${n === st.weather.place ? 'selected' : ''}>${n}</option>`).join('')}</select>`)}
        ${F('위치', C.pos('weather.pos'), st.weather.pos === st.clock.pos && st.clock.show ? '시계와 같은 자리면 시계 아래에 붙어서 나와요.' : '')}
        ${F('크기', C.slider('weather.size', 20, 120, 2, 'rel40'))}
        ${F('표시', C.check('weather.minmax', '최저·최고 기온'))}
        ${F('글자색', C.color('weather.color', ['#ffffff', '#ffd54a', '#111111']))}
        ${F('배경 상자', `<div class="row">${C.check('weather.box', '어두운 상자 깔기')}${st.weather.box ? C.slider('weather.boxOpacity', 10, 90, 5, 'pct') : ''}</div>`)}
      `, 'weather.show')}
      ${section('ticker', 'text', '한 줄 문구', '자막 띠', `
        ${F('문구', `<div class="tk-list">${tickerItems(st).map((x, i) => `<div class="tk-item ${x.on === false ? 'off' : ''}" data-tk="${i}">
            <label class="switch" title="이 문구 보이기"><input type="checkbox" data-tkon ${x.on === false ? '' : 'checked'}><span class="tg"></span><span class="sr">보이기</span></label>
            <input class="inp" data-tktext value="${esc(x.text)}" maxlength="200" placeholder="예: 12월 19일(금)은 방과후 학부모 공개수업이 있습니다.">
            <button type="button" class="icon-btn" data-tkup ${i === 0 ? 'disabled' : ''} title="위로">${ic('up')}</button>
            <button type="button" class="icon-btn" data-tkdel title="지우기">${ic('trash')}</button></div>`).join('')}
            <button type="button" class="btn small" data-tkadd>${ic('plus')} 문구 추가</button></div>`, '켜진 문구가 여러 개면 ‘흐르기’는 이어서, ‘고정’은 8초마다 번갈아 보여 줘요. 스위치로 잠깐 빼 둘 수 있어요.')}
        ${F('방식', segS('ticker.mode', [['scroll', '오른쪽→왼쪽 흐르기'], ['fixed', '고정']]))}
        ${st.ticker.mode === 'scroll' ? F('흐르는 속도', C.slider('ticker.speed', 1, 5, 1, 'speed')) : F('정렬', segS('ticker.align', [['left', '왼쪽'], ['center', '가운데'], ['right', '오른쪽']]))}
        ${F('위치', segS('ticker.pos', [['top', '화면 위'], ['bottom', '화면 아래']]))}
        ${F('글자 크기', C.slider('ticker.size', 24, 110, 2, 'rel46'))}
        ${F('글자색', C.color('ticker.color', ['#ffffff', '#111111', '#ffd54a']))}
        ${F('띠 색', `<div class="row">${C.color('ticker.bg', ['#16325c', '#000000', '#b42318', '#f2b705', '#1d7a46'])}${C.slider('ticker.bgOpacity', 0, 100, 5, 'pct')}</div>`)}
      `, 'ticker.show')}
      ${section('logo', 'badge', '로고', '학교·기관 로고', `
        ${F('로고 이미지', `<div class="logo-box"><div class="logo-prev">${logoUrl ? `<img src="${logoUrl}" alt="로고">` : '<span class="muted small-text">없음</span>'}</div><button class="btn" data-pick="logo">${ic('upload')} ${logoUrl ? '다른 이미지로 바꾸기' : '이미지 올리기'}</button></div>`, '배경이 투명한 PNG가 가장 깔끔해요.')}
        ${F('위치', C.pos('logo.pos'))}
        ${F('크기', C.slider('logo.size', 60, 900, 10, 'pxw'))}
        ${F('진하기', C.slider('logo.opacity', 20, 100, 5, 'pct'))}
      `, 'logo.show')}
      ${section('sleep', 'moon', '꺼짐 시간', '밤·주말에 화면 쉬기', `
        ${F('켜 두는 요일', `<div class="row">${daysHtml('data-sleepdays', st.sleep.days, false)}</div>`, '고르지 않은 요일은 하루 종일 꺼짐 화면이에요.')}
        ${F('켜 두는 시간', `<div class="row">${C.time('sleep.on')} ~ ${C.time('sleep.off')}</div>`)}
        ${F('꺼진 동안 화면', segS('sleep.mode', [['black', '검은 화면'], ['image', '사진 한 장']]))}
        ${st.sleep.mode === 'black' ? F('', C.check('sleep.clock', '흐린 시계 보이기 (자리를 조금씩 옮겨 화면 자국 방지)')) : F('사진', `<div class="logo-box"><div class="logo-prev">${sleepUrl ? `<img src="${sleepUrl}" alt="">` : '<span class="muted small-text">없음</span>'}</div><button class="btn" data-pick="sleep">${ic('upload')} 사진 고르기</button></div>`)}
        <p class="note">TV 전원 자체를 끄는 기능은 아니에요. 화면만 쉬게 해요. 전기를 아끼려면 TV의 ‘꺼짐 예약’도 함께 맞춰 두세요. 오른쪽 위 ‘꺼짐 화면 보기’로 미리 볼 수 있어요.</p>
      `, 'sleep.enabled')}
      ${section('frame', 'frame', '화면 여백', '', `
        ${F('가장자리 여백', C.slider('margin', 0, 8, 0.5, 'pct'), 'TV가 화면 가장자리를 잘라 시계·로고가 잘리면 늘려 주세요.')}
        ${F('TV 이름·코드', C.check('tvTag', '왼쪽 위에 작게 보이기'), '[TV 연결]에서 붙인 TV 이름과 화면 코드가 나와요. 어느 TV가 어떤 화면인지 확인할 때 좋아요.')}
        ${F('바탕색', C.color('bgColor', ['#000000', '#ffffff', '#16325c']))}
      `)}`;
    bindLook(p);
    bindTicker(p);
  }

  function bindLook(p) {
    if (p.dataset.bound) return;
    p.dataset.bound = '1';
    p.addEventListener('input', (e) => {
      const t = e.target, path = t.dataset.path;
      if (!path) return;
      const st = cur().settings;
      let v = t.dataset.type === 'num' ? Number(t.value) : t.dataset.type === 'bool' ? t.checked : t.value;
      set(st, path, v);
      const vl = p.querySelector(`[data-val="${path}"]`);
      if (vl) vl.textContent = fmtVal(v, t.dataset.fmt);
      changed({ render: t.dataset.type === 'bool' });
    });
    p.addEventListener('change', (e) => {
      if (e.target.matches('[data-city]')) {
        const c = S.CITIES.find((x) => x[0] === e.target.value);
        Object.assign(cur().settings.weather, { place: c[0], lat: c[1], lon: c[2] });
        changed();
      }
    });
    p.addEventListener('click', async (e) => {
      const st = cur().settings;
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.seg) { set(st, b.dataset.seg, JSON.parse(b.dataset.v)); changed({ render: true }); }
      else if (b.dataset.pos) { set(st, b.dataset.pos, b.dataset.v); changed({ render: true }); }
      else if (b.dataset.swatch) { set(st, b.dataset.swatch, b.dataset.c); changed({ render: true }); }
      else if (b.dataset.day !== undefined && b.closest('[data-sleepdays]')) {
        const d = Number(b.dataset.day), s2 = new Set(st.sleep.days);
        s2.has(d) ? s2.delete(d) : s2.add(d);
        st.sleep.days = [...s2].sort();
        changed({ render: true });
      } else if (b.dataset.reset) {
        const k = b.dataset.reset;
        const D = S.DEFAULTS;
        if (k === 'slide') ['interval', 'transition', 'transitionSec', 'shuffle', 'fit', 'fitBg'].forEach((x) => (st[x] = clone(D[x])));
        else if (k === 'frame') { st.margin = D.margin; st.bgColor = D.bgColor; st.tvTag = D.tvTag; }
        else {
          const prev = st[k];
          st[k] = clone(D[k]);
          if ('show' in D[k]) st[k].show = prev.show;
          if ('enabled' in D[k]) st[k].enabled = prev.enabled;
          if (k === 'logo') Object.assign(st.logo, { key: prev.key, w: prev.w, h: prev.h });
          if (k === 'sleep') st.sleep.imageKey = prev.imageKey;
          if (k === 'ticker') { st.ticker.text = prev.text; st.ticker.items = prev.items; }
        }
        changed({ render: true });
        toast('이 부분을 처음 값으로 되돌렸어요.');
      } else if (b.dataset.pick) pickImage(b.dataset.pick);
    });
  }

  function pickImage(kind) {
    const inp = $('#imgPick');
    inp.onchange = async () => {
      const f = inp.files[0]; inp.value = '';
      if (!f) return;
      toast('올리는 중…', null, 60000);
      try {
        const p = await prepare(f);
        if (p.kind !== 'image') throw new Error('사진만 고를 수 있어요.');
        const key = await putFile(p.main, f.name, p.main.type || f.type);
        const st = cur().settings;
        if (kind === 'logo') Object.assign(st.logo, { key, w: p.w, h: p.h, show: true });
        else Object.assign(st.sleep, { imageKey: key });
        changed({ render: true });
        toast('올렸어요.');
      } catch (e) { toast(e.message, null, 8000); }
    };
    inp.click();
  }

  /* ================= TV 연결 탭 ================= */
  let devTimer = null;
  // TV 주소: 짧은 주소(사이트 주소/코드). 예전 주소(/tv?c=코드)도 그대로 쓸 수 있음
  function tvUrl(ch) { return `${location.origin}/${ch.code}`; }
  function renderTv(p) {
    const ch = cur();
    const url = tvUrl(ch);
    let qrSvg = '';
    try { const q = qrcode(0, 'M'); q.addData(url); q.make(); qrSvg = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } catch {}
    p.innerHTML = `
      <div class="card">
        <div class="card-head"><h2>${ic('tv')} ‘${esc(ch.name)}’ 화면을 TV에 띄우기</h2></div>
        <div class="tv-grid">
          <div>
            <div class="muted small-text">화면 코드</div>
            <div class="code-big">${ch.code}</div>
            <div class="url-box"><code id="tvUrl">${esc(url)}</code><button class="btn small" id="copyUrl">${ic('copy')} 주소 복사</button><a class="btn small" href="${esc(url)}" target="_blank" rel="noopener">${ic('eye')} 새 창에서 열기</a></div>
          </div>
          <div class="qr" title="휴대폰·태블릿으로 찍으면 바로 열려요">${qrSvg}</div>
        </div>
      </div>
      <div class="card">
        <div class="card-head"><h2>${ic('check')} 연결 방법</h2></div>
        <ol class="steps">
          <li>TV(또는 TV에 연결한 PC·미니PC·스틱)에서 <b>크롬이나 웨일</b>을 열고 위 주소를 넣어요. <b>https://</b>는 빼고 <b>${esc(location.host)}/${ch.code}</b>만 쳐도 되고, 코드는 <b>소문자</b>로 쳐도 돼요. <span class="muted">${esc(location.host)}/tv 만 열고 코드 ${ch.code}를 넣어도 돼요.</span></li>
          <li>화면을 <b>한 번 누르거나 클릭</b>하면 전체 화면이 돼요(영상 소리도 이때 켜져요).</li>
          <li>그다음부터는 사진·영상을 이 관리 화면에서 바꾸기만 하면 TV에 <b>1~2분 안에</b> 저절로 반영돼요.</li>
          <li>인터넷이 잠깐 끊겨도 받아 둔 사진·영상으로 계속 재생해요.</li>
        </ol>
        <details style="margin-top:14px"><summary><b>PC를 켜면 사이니지가 저절로 전체 화면으로 뜨게 하기 (윈도우)</b></summary>
          <ol class="steps" style="margin-top:10px">
            <li>바탕화면에서 마우스 오른쪽 → 새로 만들기 → <b>바로 가기</b></li>
            <li>항목 위치에 아래 글을 그대로 붙여 넣고, 이름은 ‘사이니지’로 저장해요.</li>
          </ol>
          <pre class="cmd" id="kiosk">"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" --kiosk --autoplay-policy=no-user-gesture-required --noerrdialogs --disable-session-crashed-bubble "${esc(url)}"</pre>
          <div class="row"><button class="btn small" id="copyKiosk">${ic('copy')} 복사</button></div>
          <ol class="steps" start="3" style="margin-top:10px">
            <li><b>윈도우키 + R</b> → <code>shell:startup</code> 입력 → 열린 폴더에 만든 바로 가기를 옮겨요.</li>
            <li>이제 PC를 켜면 저절로 전체 화면·소리 켜짐으로 재생돼요. 끝낼 때는 <b>Alt + F4</b>.</li>
          </ol>
          <p class="note">크롬이 다른 폴더에 깔린 경우 경로가 다를 수 있어요. 웨일은 <code>C:\\Program Files\\Naver\\Naver Whale\\Application\\whale.exe</code>를 써요.</p>
        </details>
      </div>
      <div class="card">
        <div class="card-head"><h2>${ic('tv')} 연결된 TV <span class="sub">TV마다 보여 줄 세트를 고를 수 있어요 · TV는 30분마다 신호를 보내요</span></h2><button class="btn small" id="refreshDev">새로고침</button></div>
        <div id="devices" class="devices"><span class="muted">불러오는 중…</span></div>
      </div>
      <div class="card">
        <div class="card-head"><h2>${ic('warn')} 화면 코드 바꾸기</h2></div>
        <p class="muted small-text" style="margin:0 0 10px">코드가 밖으로 알려졌을 때만 쓰세요. 바꾸면 지금 연결된 TV는 모두 새 코드를 다시 넣어야 해요.</p>
        <button class="btn danger" id="newCode">새 코드 만들기</button>
      </div>`;
    $('#copyUrl').onclick = () => copy(url, '주소를 복사했어요.');
    $('#copyKiosk').onclick = () => copy($('#kiosk').textContent, '복사했어요.');
    $('#refreshDev').onclick = loadDevices;
    $('#newCode').onclick = async () => {
      if (!(await ask({ title: '화면 코드를 바꿀까요?', text: `‘${esc(ch.name)}’에 연결된 TV는 모두 <b>코드를 찾을 수 없음</b>으로 바뀌고, 새 코드를 다시 넣어야 해요.`, ok: '새 코드 만들기', danger: true }))) return;
      ch.code = newCode();
      changed({ render: true, header: true });
    };
    loadDevices();
    clearInterval(devTimer);
    devTimer = setInterval(() => { if (tab === 'tv') loadDevices(); else clearInterval(devTimer); }, 60000);
  }
  function copy(text, msg) {
    navigator.clipboard?.writeText(text).then(() => toast(msg), () => toast('복사하지 못했어요. 글자를 직접 선택해서 복사해 주세요.'));
  }
  function ago(iso) {
    const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (m < 1) return '방금';
    if (m < 60) return `${m}분 전`;
    if (m < 60 * 24) return `${Math.floor(m / 60)}시간 전`;
    return `${Math.floor(m / 1440)}일 전`;
  }
  function uaName(ua) {
    if (/Whale/.test(ua)) return '웨일'; if (/Edg\//.test(ua)) return '엣지'; if (/SamsungBrowser/.test(ua)) return '삼성 인터넷';
    if (/Tizen|Web0S|webOS/.test(ua)) return 'TV 브라우저'; if (/Chrome/.test(ua)) return '크롬'; if (/Safari/.test(ua)) return '사파리'; if (/Firefox/.test(ua)) return '파이어폭스'; return '브라우저';
  }
  // TV 목록: 서버에서 받은 접속 기록(lastDevices) + 화면 설정의 TV별 이름·세트(ch.devices)
  let lastDevices = null;
  async function loadDevices() {
    const box = $('#devices');
    if (!box) return;
    try {
      const r = await api('/api/status');
      lastDevices = r.devices; lastDevicesAt = Date.now();
      adoptPinned();
      drawDevices();
      drawOffline();
    } catch (e) { if (e.message !== 'AUTH') box.innerHTML = `<span class="muted">불러오지 못했어요: ${esc(e.message)}</span>`; }
  }

  /* ---------- 신호가 끊긴 TV 알림 (관리 화면 맨 위) ----------
     TV는 30분마다 신호를 보내요. 70분 넘게 신호가 없으면 꺼졌거나 인터넷·브라우저가 끊긴 것으로 봄.
     7일 넘게 소식이 없는 TV는 치운 것으로 보고 알리지 않음. [확인했어요]를 누르면 그 TV가 다시 신호를 보낼 때까지 숨김 */
  let lastDevicesAt = 0;
  const OFFLINE_MIN = 70;
  function offlineDevices() {
    if (!lastDevices || !state) return [];
    let ok = {};
    try { ok = JSON.parse(localStorage.getItem('sg-offline-ok') || '{}'); } catch {}
    const now = Date.now();
    return lastDevices.filter((d) => {
      const ago = (now - new Date(d.at).getTime()) / 60e3;
      return ago > OFFLINE_MIN && ago < 7 * 1440 && ok[d.deviceId] !== d.at && state.channels.some((c) => c.code === d.code);
    });
  }
  function drawOffline() {
    const bar = $('#offlineBar');
    if (!bar) return;
    const list = offlineDevices();
    if (!list.length) { bar.hidden = true; return; }
    const name = (d) => {
      const ch = state.channels.find((c) => c.code === d.code);
      const nm = ch && ch.devices && ch.devices[d.deviceId] && ch.devices[d.deviceId].name;
      return `<b>${esc(nm || '이름 없는 TV')}</b> <span class="dev-id sm">TV ${S.shortId(d.deviceId)}</span> <span class="muted">${esc(ch ? ch.name : '')} · 마지막 신호 ${esc(ago(d.at))}</span>`;
    };
    bar.innerHTML = `<div class="off-head">${ic('warn')} <b>신호가 끊긴 TV ${list.length}대</b><span class="muted">TV가 꺼졌거나, 절전 모드이거나, 브라우저가 닫혔을 수 있어요.</span></div>
      <ul>${list.map((d) => `<li>${name(d)}</li>`).join('')}</ul>
      <div class="row"><button class="btn small" data-off="go">TV 연결에서 보기</button><button class="btn small ghost" data-off="ok">확인했어요 (숨기기)</button></div>`;
    bar.hidden = false;
    bar.querySelector('[data-off=go]').onclick = () => {
      const ch = state.channels.find((c) => c.code === list[0].code);
      if (ch && ch.id !== curId) { curId = ch.id; remember('sg-cur', curId); renderHeader(); pushPreview(true); }
      setTab('tv');
    };
    bar.querySelector('[data-off=ok]').onclick = () => {
      let ok = {};
      try { ok = JSON.parse(localStorage.getItem('sg-offline-ok') || '{}'); } catch {}
      list.forEach((d) => (ok[d.deviceId] = d.at));
      remember('sg-offline-ok', JSON.stringify(ok));
      bar.hidden = true;
    };
  }
  // 관리 화면을 열 때와, 열어 둔 동안 15분마다 확인 (저장 공간의 '목록 읽기' 무료 횟수를 아끼려고 자주 하지 않음)
  async function checkOffline() {
    if (document.hidden || !state) return;
    if (Date.now() - lastDevicesAt < 14 * 60e3) { drawOffline(); return; }
    try { const r = await api('/api/status'); lastDevices = r.devices; lastDevicesAt = Date.now(); adoptPinned(); drawOffline(); if (tab === 'tv') drawDevices(); } catch {}
  }
  setInterval(checkOffline, 15 * 60e3);
  document.addEventListener('visibilitychange', checkOffline);
  const devCfg = (ch, id) => ((ch.devices = ch.devices || {})[id] = ch.devices[id] || { name: '', sets: null });
  // TV 전용 주소: 주소에 TV ID를 담아, TV 브라우저가 저장소를 지워도(껐다 켤 때 등) ID가 바뀌지 않게
  const pinned = (id) => /^tv[A-Z0-9]{2,8}$/.test(id);
  const pinUrl = (ch, id) => `${location.origin}/${ch.code}/${S.shortId(id)}`;
  function pinHtml(ch, d, cfg) {
    const others = Object.entries(ch.devices || {}).filter(([id, c]) => id !== d.deviceId && (c.name || Array.isArray(c.sets) || Array.isArray(c.tk)));
    const adopt = !cfg.name && !Array.isArray(cfg.sets) && others.length
      ? `<select class="inp small-sel" data-adopt aria-label="예전 TV 설정 가져오기"><option value="">예전 TV 설정 가져오기…</option>${others.map(([id, c]) => `<option value="${esc(id)}">${esc(c.name || '이름 없는 TV')} (TV ${S.shortId(id)})</option>`).join('')}</select>` : '';
    if (pinned(d.deviceId)) return `<div class="pin-line ok">${ic('check')}<span>전용 주소로 연결된 TV예요. 껐다 켜도 ID가 바뀌지 않아요.</span> <code>${esc(pinUrl(ch, d.deviceId).replace(/^https?:\/\//, ''))}</code>${adopt}</div>`;
    return `<div class="pin-line"><span>껐다 켤 때 ID가 바뀌면 이 TV의 시작 주소를 <b>전용 주소</b>로 바꿔 주세요:</span> <code>${esc(pinUrl(ch, d.deviceId).replace(/^https?:\/\//, ''))}</code><button class="btn small" data-pincopy>${ic('copy')} 복사</button>${adopt}</div>`;
  }
  // 설정을 다른 TV ID로 옮기고, 예전 ID는 목록에서 뺌
  async function moveDevice(ch, fromId, toId) {
    ch.devices = ch.devices || {};
    ch.devices[toId] = Object.assign({}, ch.devices[fromId] || {}, ch.devices[toId] && ch.devices[toId].flash ? { flash: ch.devices[toId].flash } : {});
    delete ch.devices[fromId];
    changed();
    if (lastDevices) lastDevices = lastDevices.filter((x) => !(x.code === ch.code && x.deviceId === fromId)); // 목록에서 바로 빼고
    try { await api(`/api/status?code=${encodeURIComponent(ch.code)}&device=${encodeURIComponent(fromId)}`, { method: 'DELETE' }); } catch {} // 서버 기록도 지움
  }
  // 전용 주소로 처음 연 TV: 예전 ID(같은 4글자)에 붙어 있던 이름·설정을 저절로 이어받음
  function adoptPinned() {
    if (!state || !lastDevices) return;
    for (const d of lastDevices) {
      if (!pinned(d.deviceId)) continue;
      const ch = state.channels.find((c) => c.code === d.code);
      if (!ch || (ch.devices && ch.devices[d.deviceId])) continue;
      const old = Object.keys(ch.devices || {}).find((id) => !pinned(id) && S.shortId(id) === S.shortId(d.deviceId));
      if (old) { moveDevice(ch, old, d.deviceId); toast(`‘${ch.devices[d.deviceId].name || 'TV ' + S.shortId(d.deviceId)}’가 전용 주소로 연결돼서 예전 설정을 그대로 이어받았어요.`); }
    }
  }

  function drawDevices() {
    const box = $('#devices');
    if (!box || !lastDevices) return;
    if (box.contains(document.activeElement) && document.activeElement.matches('.dev-name')) return; // 이름 입력 중에는 다시 그리지 않음
    const ch = cur();
    const list = lastDevices.filter((d) => d.code === ch.code).sort((a, b) => b.at.localeCompare(a.at));
    if (!list.length) { box.innerHTML = '<div class="empty" style="padding:20px"><b>아직 연결된 TV가 없어요</b>위 주소를 TV에서 열면 몇 초 뒤 여기에 나타나요. [새로고침]을 눌러 보세요.</div>'; return; }
    const onNames = onSetNames(ch);
    box.innerHTML = list.map((d) => {
      const fresh = Date.now() - new Date(d.at).getTime() < 35 * 60000;
      const stt = fresh ? (d.sleeping ? '꺼짐 시간(쉬는 중)' : '재생 중') : '연결 끊김';
      const cfg = (ch.devices || {})[d.deviceId] || { name: '', sets: null };
      const custom = Array.isArray(cfg.sets);
      const picked = custom ? ch.sets.filter((x) => cfg.sets.includes(x.id)) : [];
      return `<div class="device ${custom ? 'custom' : ''}" data-dev="${esc(d.deviceId)}">
        <div class="dev-top">
          <span class="dot ${fresh ? (d.sleeping ? 'sleep' : 'on') : ''}" title="${stt}"></span>
          <div class="dev-info">
            <div class="dev-name-row"><span class="dev-id" title="이 TV의 ID · TV 화면 왼쪽 위에도 같은 ID가 보여요">TV <b>${S.shortId(d.deviceId)}</b></span><input class="inp dev-name" data-devname value="${esc(cfg.name || '')}" placeholder="TV 이름 (예: 1층 현관 TV)" maxlength="30" aria-label="TV 이름"></div>
            ${pinHtml(ch, d, cfg)}
            <div class="muted small-text"><b class="${fresh ? 'ok-text' : ''}">${stt}</b> · 마지막 신호 ${ago(d.at)} · ${uaName(d.ua)} · 화면 ${esc(d.screen)}${d.slide && fresh && !d.sleeping ? ` · 지금 ‘${esc(d.slide)}’` : ''}${d.app ? ` · 앱 v${esc(d.app)}${d.app !== S.APP_VERSION ? ' → 곧 새 버전으로 바뀌어요' : ''}` : ''}</div>
          </div>
          <div class="row" style="gap:4px">
            ${fresh ? (cfg.flash && new Date(cfg.flash) > Date.now()
              ? `<button class="btn small flashing" data-flash="off" title="TV 화면에 ID를 크게 띄우는 중이에요. 누르면 멈춰요">ID 띄우는 중 · 멈추기</button>`
              : `<button class="btn small" data-flash="on" title="이 TV 화면에 ID를 4분 동안 크게 띄워요">ID를 TV에 크게 띄우기</button>`) : ''}
            <button class="btn small" data-devprev title="오른쪽 미리보기를 이 TV 기준으로">${ic('eye')} 미리보기</button>
            ${fresh ? '' : `<button class="btn small ghost" data-forget>목록에서 빼기</button>`}
          </div>
        </div>
        <div class="dev-sets">
          <span class="lbl">보여 줄 세트</span>
          <div class="seg" role="group">
            <button type="button" data-devmode="default" aria-pressed="${!custom}">화면 공통 설정 따르기</button>
            <button type="button" data-devmode="custom" aria-pressed="${custom}">이 TV만 따로 고르기</button>
          </div>
          ${custom
            ? `<div class="dev-checks">${ch.sets.map((x) => `<label class="chk set-chk ${cfg.sets.includes(x.id) ? 'on' : ''}"><input type="checkbox" data-devset="${x.id}" ${cfg.sets.includes(x.id) ? 'checked' : ''}> ${esc(x.name)} <span class="muted small-text">${slidesIn(ch, x.id).length}개</span></label>`).join('')}</div>
               ${picked.length ? `<p class="note">이 TV는 슬라이드 탭의 세트 켜기/끄기와 상관없이 <b>${picked.map((x) => esc(x.name)).join(', ')}</b>만 보여 줘요.</p>` : `<p class="note warn">${ic('warn')} 고른 세트가 없어서 이 TV에는 아무것도 나오지 않아요.</p>`}`
            : `<p class="note">지금 켜진 세트: <b>${onNames.length ? onNames.map(esc).join(', ') : '없음'}</b> <span class="muted">(슬라이드 탭에서 켜고 끄는 대로 따라가요)</span></p>`}
        </div>
        ${(() => {
          const items = tickerItems(ch.settings).filter((x) => String(x.text || '').trim());
          const tkCustom = Array.isArray(cfg.tk);
          const onTk = items.filter((x) => x.on !== false);
          return `<div class="dev-sets">
          <span class="lbl">보여 줄 문구</span>
          <div class="seg" role="group">
            <button type="button" data-tkmode="default" aria-pressed="${!tkCustom}">화면 공통 설정 따르기</button>
            <button type="button" data-tkmode="custom" aria-pressed="${tkCustom}">이 TV만 따로 고르기</button>
          </div>
          ${!items.length ? `<p class="note">아직 한 줄 문구가 없어요. [화면 꾸미기 → 한 줄 문구]에서 넣어 주세요.</p>`
            : tkCustom ? `<div class="dev-checks">${items.map((x) => `<label class="chk set-chk ${cfg.tk.includes(x.id) ? 'on' : ''}"><input type="checkbox" data-devtk="${x.id}" ${cfg.tk.includes(x.id) ? 'checked' : ''}> ${esc(x.text.length > 24 ? x.text.slice(0, 24) + '…' : x.text)}</label>`).join('')}</div>
               ${cfg.tk.length ? '' : `<p class="note">고른 문구가 없어서 이 TV에는 한 줄 문구 띠가 나오지 않아요.</p>`}`
            : `<p class="note">지금 켜진 문구 ${onTk.length}개 <span class="muted">(화면 꾸미기에서 켜고 끄는 대로 따라가요)</span></p>`}
          </div>`;
        })()}
      </div>`;
    }).join('');
    const devOf = (el) => el.closest('[data-dev]').dataset.dev;
    $$('[data-pincopy]', box).forEach((b) => (b.onclick = async () => {
      const u = pinUrl(ch, devOf(b));
      try { await navigator.clipboard.writeText(u); toast('전용 주소를 복사했어요. TV 브라우저의 시작 페이지(홈페이지)나 즐겨찾기를 이 주소로 바꿔 주세요.'); }
      catch { prompt('이 주소를 복사해 주세요', u); }
    }));
    $$('[data-adopt]', box).forEach((sel) => (sel.onchange = async () => {
      const from = sel.value, to = devOf(sel);
      if (!from) return;
      const c = (ch.devices || {})[from] || {};
      if (!(await ask({ title: '예전 TV 설정을 가져올까요?', text: `‘${esc(c.name || '이름 없는 TV')}’(TV ${S.shortId(from)})의 이름과 세트·문구 설정을 이 TV(TV ${S.shortId(to)})로 옮겨요. 예전 TV는 목록에서 빠져요. 같은 TV가 껐다 켜면서 ID가 바뀐 경우에 써요.`, ok: '가져오기' }))) { sel.value = ''; return; }
      await moveDevice(ch, from, to);
      drawDevices(); drawOffline();
      toast(`‘${c.name || 'TV ' + S.shortId(from)}’ 설정을 TV ${S.shortId(to)}로 옮겼어요.`);
    }));
    $$('[data-devname]', box).forEach((inp) => {
      inp.onchange = () => { devCfg(ch, devOf(inp)).name = inp.value.trim(); changed(); };
      inp.onkeydown = (e) => { if (e.key === 'Enter') inp.blur(); };
    });
    $$('[data-devmode]', box).forEach((b) => (b.onclick = () => {
      const id = devOf(b), c = devCfg(ch, id);
      if (b.dataset.devmode === 'custom') { if (!Array.isArray(c.sets)) c.sets = ch.sets.filter((x) => isOn(ch, x)).map((x) => x.id); }
      else c.sets = null;
      changed(); drawDevices();
      if (previewDevice === id) pushPreview(true);
    }));
    $$('[data-devset]', box).forEach((cb) => (cb.onchange = () => {
      const id = devOf(cb), c = devCfg(ch, id);
      const pick = new Set(c.sets || []);
      cb.checked ? pick.add(cb.dataset.devset) : pick.delete(cb.dataset.devset);
      c.sets = ch.sets.map((x) => x.id).filter((x) => pick.has(x)); // 세트 순서대로
      changed(); drawDevices();
      if (previewDevice === id) pushPreview(true);
      toast('저장했어요. 이 TV에는 1~2분 안에 반영돼요.');
    }));
    $$('[data-tkmode]', box).forEach((b) => (b.onclick = () => {
      const id = devOf(b), c = devCfg(ch, id);
      if (b.dataset.tkmode === 'custom') { if (!Array.isArray(c.tk)) c.tk = tickerItems(ch.settings).filter((x) => x.on !== false && String(x.text || '').trim()).map((x) => x.id); }
      else delete c.tk;
      changed(); drawDevices();
      if (previewDevice === id) pushPreview(true);
    }));
    $$('[data-devtk]', box).forEach((cb) => (cb.onchange = () => {
      const id = devOf(cb), c = devCfg(ch, id);
      const pick = new Set(c.tk || []);
      cb.checked ? pick.add(cb.dataset.devtk) : pick.delete(cb.dataset.devtk);
      c.tk = tickerItems(ch.settings).map((x) => x.id).filter((x) => pick.has(x));
      changed(); drawDevices();
      if (previewDevice === id) pushPreview(true);
      toast('저장했어요. 이 TV에는 1~2분 안에 반영돼요.');
    }));
    $$('[data-flash]', box).forEach((b) => (b.onclick = () => {
      const id = devOf(b), c = devCfg(ch, id);
      if (b.dataset.flash === 'on') {
        c.flash = new Date(Date.now() + 4 * 60e3).toISOString();
        toast(`1~2분 안에 그 TV 화면에 ‘TV ${S.shortId(id)}’가 크게 나와요(4분 동안).`);
        setTimeout(drawDevices, 4 * 60e3 + 500);
      } else { delete c.flash; toast('멈췄어요. 1~2분 안에 원래 화면으로 돌아가요.'); }
      changed(); drawDevices();
    }));
    $$('[data-devprev]', box).forEach((b) => (b.onclick = () => {
      const id = devOf(b), c = (ch.devices || {})[id];
      previewDevice = id;
      previewLabel = (c && c.name ? c.name + ' · ' : '') + 'TV ' + S.shortId(id);
      pushPreview(true);
      $('.preview-col')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }));
    $$('[data-forget]', box).forEach((b) => (b.onclick = async () => {
      const id = devOf(b);
      await api(`/api/status?code=${ch.code}&device=${id}`, { method: 'DELETE' });
      if (ch.devices && ch.devices[id]) { delete ch.devices[id]; changed(); }
      if (previewDevice === id) { previewDevice = null; pushPreview(true); }
      loadDevices();
    }));
  }

  /* ================= 디자인(테마) ================= */
  const THEMES = [
    ['blocks', '늘봄 블록 (기본)', '둥근 블록과 두툼한 그림자, 세트마다 연한 색', ['#ffc94a', '#8bd17c', '#7cc6f2', '#f27c9a']],
    ['base', '남색 정돈형', '처음 만든 남색 화면', ['#1f3b63', '#f4f6f9', '#ffffff', '#1d7a46']],
    ['onair', '방송 조정실', '어두운 화면, 미리보기를 송출 모니터처럼 크게. 빨간 불은 TV에 나가는 것에만', ['#161c24', '#1e2630', '#e6ebf1', '#ff3b30']],
    ['binder', '바인더 색인', '세트마다 색을 붙여 파일철 색인처럼 구분', ['#22313f', '#2f6fdb', '#1f9d6b', '#e8710a']],
    ['schoolzone', '스쿨존', '큰 글씨·큰 버튼, 노란색은 주요 동작에만', ['#ffd400', '#141414', '#ffffff', '#f3f3f0']],
    ['chalk', '칠판', '머리글과 미리보기를 교실 칠판처럼, 본문은 밝게', ['#2f4a3b', '#8a6a43', '#f3efe2', '#f2d65c']],
    ['notebook', '알림장', '줄 공책 바탕에 파란 펜 글씨, 미리보기는 테이프로 붙인 사진', ['#fdfdfb', '#2b4c9b', '#dce5f3', '#d8483f']],
  ];
  // 늘봄 블록의 주 색 (헤더 아래 네 가지 블록 색 중에서)
  const ACCENTS = [['sky', '하늘', '#2f9be0'], ['leaf', '잎새', '#3f9f55'], ['sun', '햇살', '#ffc94a'], ['berry', '딸기', '#e8628a']];
  const curAccent = () => { try { return localStorage.getItem('sg-accent') || 'sky'; } catch { return 'sky'; } };
  function setAccent(k) {
    try { localStorage.setItem('sg-accent', k); } catch {}
    if (k && k !== 'sky') document.documentElement.dataset.accent = k; else delete document.documentElement.dataset.accent;
  }
  // 기본 디자인은 '늘봄 블록'. 다른 것을 고르면 이 브라우저에 기억
  const DEFAULT_THEME = 'blocks';
  const curTheme = () => { try { return localStorage.getItem('sg-theme') || DEFAULT_THEME; } catch { return DEFAULT_THEME; } };
  function setTheme(k) {
    try { localStorage.setItem('sg-theme', k); } catch {}
    if (k && k !== 'base') document.documentElement.dataset.theme = k; else delete document.documentElement.dataset.theme;
  }

  /* ================= 관리 탭 ================= */
  async function addChannel() {
    const name = await ask({ title: '새 화면 추가', text: '세트와 슬라이드는 지금 있는 것을 그대로 함께 써요. 새 화면에서는 보여 줄 세트만 켜면 돼요. 이름을 정해 주세요. (예: 1층 현관, 늘봄교실)', ok: '만들기', input: '' });
    if (!name) return;
    const ch = { id: uid(), code: newCode(), name, settings: clone(cur().settings), onSets: cur().onSets.slice(), devices: {} };
    attachLib(ch);
    state.channels.push(ch);
    curId = ch.id; remember('sg-cur', curId);
    changed({ header: true });
    setTab('slides');
    pushPreview(true);
    toast(`‘${name}’ 화면을 만들었어요. 켜진 세트와 꾸미기 설정은 앞 화면과 같게 시작해요. 세트 켜기/끄기로 바꿔 주세요.`, null, 8000);
  }
  /* ---------- 전체 백업 파일: 설정 + 올린 사진·영상을 .zip 하나로 (다른 계정으로 옮기기) ---------- */
  const BK_MANIFEST = 'signage-backup.json';
  const isMediaKey = (k) => typeof k === 'string' && /^media\/[a-z0-9-]+\.[a-z0-9]{2,5}$/.test(k);
  // 설정 안에서 서버 파일을 가리키는 모든 자리 (슬라이드·썸네일·로고·꺼짐 화면 그림)
  function mediaRefs(st) {
    const refs = [];
    const slides = [...((st.library && st.library.slides) || [])];
    for (const c of st.channels || []) if (Array.isArray(c.slides)) slides.push(...c.slides);
    for (const s of slides) { refs.push([s, 'key']); refs.push([s, 'thumbKey']); }
    for (const c of st.channels || []) {
      const x = c.settings || {};
      if (x.logo) refs.push([x.logo, 'key']);
      if (x.sleep) refs.push([x.sleep, 'imageKey']);
    }
    return refs.filter(([o, k]) => isMediaKey(o[k]));
  }
  const fmtMB = (b) => (b >= 1048576 ? (b / 1048576).toFixed(b >= 104857600 ? 0 : 1) + 'MB' : Math.max(1, Math.round(b / 1024)) + 'KB');
  function progressBox(title) {
    const d = document.createElement('dialog');
    d.className = 'bk-dialog';
    d.innerHTML = `<h3>${esc(title)}</h3><div class="bk-bar"><i></i></div><p class="bk-text" role="status">준비하는 중…</p><p class="note">이 창을 닫거나 다른 페이지로 가지 마세요. 파일이 많으면 몇 분 걸려요.</p><div class="acts"><button class="btn" data-bk="cancel">그만두기</button></div>`;
    document.body.appendChild(d);
    let cancelled = false;
    d.querySelector('[data-bk=cancel]').onclick = () => { cancelled = true; d.querySelector('.bk-text').textContent = '그만두는 중…'; };
    d.addEventListener('cancel', (e) => e.preventDefault());
    d.showModal();
    return {
      set(frac, text) { d.querySelector('.bk-bar i').style.width = Math.round(Math.max(0, Math.min(1, frac)) * 100) + '%'; d.querySelector('.bk-text').textContent = text; },
      get cancelled() { return cancelled; },
      close() { d.close(); d.remove(); },
    };
  }

  async function exportFull() {
    if (DEMO) return toast('체험 모드에서는 전체 백업을 만들 수 없어요.');
    if (seq !== savedSeq) { await save().catch(() => {}); }
    const snap = JSON.parse(JSON.stringify(state));
    const keys = [...new Set(mediaRefs(snap).map(([o, k]) => o[k]))];
    const pb = progressBox('전체 백업 파일 만들기');
    try {
      const files = [], entries = [];
      let got = 0;
      for (let i = 0; i < keys.length; i++) {
        if (pb.cancelled) throw new Error('CANCEL');
        pb.set(i / (keys.length + 1), `사진·영상 받는 중 ${i + 1} / ${keys.length} (${fmtMB(got)})`);
        const r = await fetch(mediaSrc(keys[i]));
        if (!r.ok) { files.push({ key: keys[i], missing: true }); continue; } // 서버에서 지워진 파일은 건너뜀
        const blob = await r.blob();
        got += blob.size;
        files.push({ key: keys[i], type: blob.type || r.headers.get('content-type') || '', size: blob.size });
        entries.push({ name: keys[i], blob });
      }
      const slides = (snap.library && snap.library.slides) || [];
      const manifest = {
        app: 'signage', format: 1, appVersion: S.APP_VERSION, exportedAt: new Date().toISOString(), from: location.host,
        summary: { screens: snap.channels.length, sets: ((snap.library && snap.library.sets) || []).length, slides: slides.length, files: entries.length, bytes: got },
        files, state: snap,
      };
      entries.unshift({ name: BK_MANIFEST, blob: new Blob([JSON.stringify(manifest, null, 1)], { type: 'application/json' }) });
      const zip = await SignageBackup.makeZip(entries, (n, all) => pb.set((keys.length + n / all) / (keys.length + 1), `백업 파일로 묶는 중 ${n} / ${all}`), () => pb.cancelled);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(zip);
      a.download = `사이니지 전체백업 ${S.ymd(new Date())}.zip`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      pb.close();
      const miss = files.filter((f) => f.missing).length;
      toast(`전체 백업 파일을 내려받았어요 (${fmtMB(zip.size)}, 사진·영상 ${entries.length - 1}개).${miss ? ` 서버에 없는 파일 ${miss}개는 빠졌어요.` : ''}`, null, 9000);
    } catch (e) {
      pb.close();
      if (e.message !== 'CANCEL') toast('백업 파일을 만들지 못했어요: ' + e.message, null, 9000); else toast('그만뒀어요.');
    }
  }

  async function importFull(file) {
    if (DEMO) return toast('체험 모드에서는 백업 파일로 되살릴 수 없어요.');
    let zip, manifest;
    try {
      zip = await SignageBackup.readZip(file);
      const mb = await zip.get(BK_MANIFEST);
      if (!mb) throw new Error('NOTOURS');
      manifest = JSON.parse(await mb.text());
      if (manifest.app !== 'signage' || !manifest.state || !Array.isArray(manifest.state.channels)) throw new Error('NOTOURS');
    } catch (e) {
      const why = e.message === 'COMPRESSED' ? '압축 프로그램으로 다시 묶은 파일 같아요. 처음 내려받은 백업 파일을 그대로 넣어 주세요.'
        : '이 앱의 [전체 백업 파일 내려받기]로 만든 파일이 아니에요.';
      return toast('백업 파일을 읽지 못했어요. ' + why, null, 9000);
    }
    const sm = manifest.summary || {};
    const files = (manifest.files || []).filter((f) => !f.missing);
    const total = files.reduce((a, f) => a + (f.size || 0), 0);
    // 이미 이 서버에 있는 파일(같은 계정에 되살릴 때)은 다시 올리지 않음
    const exists = new Set();
    await Promise.all(files.map(async (f) => { try { const r = await fetch(mediaSrc(f.key), { method: 'HEAD' }); if (r.ok) exists.add(f.key); } catch {} }));
    const todo = files.filter((f) => !exists.has(f.key));
    const upBytes = todo.reduce((a, f) => a + (f.size || 0), 0);
    let used = 0;
    try { used = (await api('/api/storage')).total || 0; } catch {}
    const writes = todo.reduce((a, f) => a + 2 + Math.ceil((f.size || 1) / (20 * 1048576)), 0) + 5;
    const warns = [];
    if (used + upBytes > 1024 * 1048576) warns.push(`⚠ 저장 공간이 모자랄 수 있어요(지금 ${fmtMB(used)} + 새로 올릴 ${fmtMB(upBytes)} > 1GB).`);
    if (writes > 800) warns.push(`⚠ 오늘 저장 횟수(하루 1,000번)를 거의 다 쓰게 돼요(약 ${writes}번). 도중에 멈추면 내일 [이어서 올리기]를 눌러 주세요.`);
    const ok = await ask({
      title: '백업 파일로 되살릴까요?',
      text: `<b>${esc(new Date(manifest.exportedAt).toLocaleString('ko-KR'))}</b>에 ${esc(manifest.from || '')}에서 만든 백업이에요.<br>화면 ${sm.screens ?? manifest.state.channels.length}개 · 세트 ${sm.sets ?? '-'}개 · 슬라이드 ${sm.slides ?? '-'}개 · 사진·영상 ${files.length}개(${fmtMB(total)})<br><br>`
        + `지금 이 계정의 화면·세트·슬라이드·꾸미기 설정이 <b>모두 백업 내용으로 바뀌어요</b>. 지금 상태는 [이전으로 되돌리기]에 오늘 날짜로 남아요.`
        + `${exists.size ? `<br>이미 이 계정에 있는 파일 ${exists.size}개는 다시 올리지 않아요.` : ''}${warns.length ? '<br><br>' + warns.join('<br>') : ''}`,
      ok: '되살리기', danger: true,
    });
    if (!ok) return;
    const map = new Map(); // 예전 파일 이름 → 이 계정의 새 파일 이름
    exists.forEach((k) => map.set(k, k));
    const pb = progressBox('백업 파일로 되살리기');
    let doneBytes = 0;
    try {
      for (let i = 0; i < todo.length; i++) {
        if (pb.cancelled) throw new Error('CANCEL');
        const f = todo[i];
        const blob = await zip.get(f.key);
        if (!blob) continue;
        const ext = (f.key.match(/\.([a-z0-9]{2,5})$/) || [])[1] || 'bin';
        const base = doneBytes;
        const nk = await putFile(blob, 'restore.' + ext, f.type || blob.type || 'application/octet-stream', (b) => pb.set(upBytes ? (base + b) / upBytes : 1, `사진·영상 올리는 중 ${i + 1} / ${todo.length} (${fmtMB(base + b)} / ${fmtMB(upBytes)})`));
        map.set(f.key, nk);
        doneBytes += blob.size;
      }
      pb.set(1, '설정을 바꾸는 중…');
      const st = JSON.parse(JSON.stringify(manifest.state));
      for (const [o, k] of mediaRefs(st)) o[k] = map.get(o[k]) || '';
      delete st.rev; delete st.backupAt;
      state = st; normalize();
      changed({ header: true });
      await save();
      renderAll();
      pb.close();
      toast(`되살렸어요. 화면 ${state.channels.length}개, 슬라이드 ${state.library.slides.length}개, 사진·영상 ${todo.length}개를 올렸어요. TV는 화면 코드가 같으면 새 주소로 열기만 하면 돼요.`, null, 12000);
    } catch (e) {
      pb.close();
      const n = [...map.keys()].length - exists.size;
      toast(`${e.message === 'CANCEL' ? '그만뒀어요' : '되살리다 멈췄어요: ' + e.message}. 설정은 아직 바뀌지 않았어요. 같은 파일로 다시 시작하면 이미 올린 ${n}개는 건너뛰어요.`, null, 12000);
    }
  }

  function renderManage(p) {
    const ch = cur();
    p.innerHTML = `
      <div class="card">
        <div class="card-head"><h2>${ic('tv')} 화면 목록 <span class="sub">TV마다 다른 내용을 보여 줄 때</span></h2><button class="btn primary small" id="addCh">${ic('plus')} 새 화면</button></div>
        <div class="ch-list">${state.channels.map((c) => `
          <div class="ch-item ${c.id === ch.id ? 'cur' : ''}" data-ch="${c.id}">
            <input class="inp" value="${esc(c.name)}" data-chname aria-label="화면 이름" maxlength="30">
            <span class="code muted small-text">코드 ${c.code} · 켜진 세트 ${c.onSets.length ? c.sets.filter((x) => c.onSets.includes(x.id)).map((x) => esc(x.name)).join(', ') : '없음'}</span>
            <div class="row" style="gap:4px">
              ${c.id === ch.id ? '<span class="chip playing">고치는 중</span>' : `<button class="btn small" data-chgo>고르기</button>`}
              <button class="icon-btn" data-chdup title="복제">${ic('copy')}</button>
              ${state.channels.length > 1 ? `<button class="icon-btn" data-chdel title="지우기">${ic('trash')}</button>` : ''}
            </div>
          </div>`).join('')}</div>
        ${state.channels.length > 1 ? `<div class="field" style="margin-top:16px"><span class="lbl">꾸미기 설정 가져오기</span><div class="row"><select class="inp" id="copyFrom">${state.channels.filter((c) => c.id !== ch.id).map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select><button class="btn small" id="copySettings">‘${esc(ch.name)}’에 똑같이 적용</button></div></div>` : ''}
      </div>
      <div class="card">
        <div class="card-head"><h2>${ic('box')} 저장 공간 <span class="sub">무료 1GB</span></h2></div>
        <div id="storage" class="muted">계산하는 중…</div>
      </div>
      <div class="card bk-card">
        <div class="card-head"><h2>${ic('box')} 전체 백업 · 다른 계정으로 옮기기 <span class="sub">설정과 올린 사진·영상을 파일 하나로</span></h2></div>
        <p class="small-text" style="margin:0 0 12px">화면·세트·슬라이드·글자 공지·유튜브·꾸미기 설정·TV 이름과 <b>올린 사진·영상 파일까지</b> 모두 <b>.zip 파일 하나</b>에 담아요. 새 Cloudflare 계정에 앱을 설치한 뒤 그 계정의 관리 화면에서 이 파일을 넣으면 그대로 되살아나요.</p>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <button class="btn primary" id="bkExport">${ic('download')} 전체 백업 파일 내려받기</button>
          <label class="btn" for="bkFile">${ic('upload')} 백업 파일로 되살리기</label>
          <input type="file" id="bkFile" accept=".zip,application/zip" hidden>
        </div>
        <p class="note" style="margin-top:10px">되살리면 이 계정의 지금 내용이 <b>모두 백업 내용으로 바뀌어요</b>(지금 상태는 아래 ‘이전으로 되돌리기’에 남아요). TV는 화면 코드가 그대로라서 <b>새 주소/화면코드</b>로 열면 돼요. 사진·영상이 많으면 저장 공간(1GB)과 하루 저장 횟수(1,000번)를 확인해요.</p>
      </div>
      <div class="card">
        <div class="card-head"><h2>${ic('history')} 이전으로 되돌리기 <span class="sub">날짜별로 약 15일치 보관</span></h2></div>
        <div id="backups" class="list-plain"><span class="muted">불러오는 중…</span></div>
      </div>
      <div class="card">
        <div class="card-head"><h2>${ic('frame')} 관리 화면 디자인 <span class="sub">이 브라우저에만 적용돼요 · TV 화면은 바뀌지 않아요</span></h2></div>
        <div class="theme-pick">${THEMES.map(([k, n, d, sw]) => `<button type="button" data-theme-pick="${k}" aria-pressed="${curTheme() === k}"><span class="sw">${sw.map((c) => `<i style="background:${c}"></i>`).join('')}</span><b>${n}</b><small>${d}</small></button>`).join('')}</div>
        ${curTheme() === 'blocks' ? `<div class="accent-pick"><span class="lbl small-text">블록 색</span>${ACCENTS.map(([k, n, c]) => `<button type="button" data-accent-pick="${k}" aria-pressed="${curAccent() === k}"><i style="background:${c}"></i>${n}</button>`).join('')}</div>` : ''}
      </div>
      <div class="card">
        <div class="card-head"><h2>${ic('history')} 버전</h2></div>
        <div class="ver-line"><span class="ver-badge">v${S.APP_VERSION}</span><span class="small-text muted">지금 보고 있는 관리 화면 버전이에요. TV 화면은 새 버전이 배포되면 슬라이드가 넘어갈 때 저절로 바뀌어요. 바뀐 내용은 GitHub 저장소의 README ‘변경 내역’에 있어요.</span></div>
      </div>
      <div class="card">
        <div class="card-head"><h2>${ic('warn')} 비밀번호</h2></div>
        <p class="small-text muted" style="margin:0">비밀번호는 Cloudflare 설정의 <b>ADMIN_PASSWORD</b> 값이에요. 바꾸면 모든 PC에서 다시 로그인해야 해요. (설치 안내서 4단계)</p>
      </div>`;
    $('#addCh').onclick = addChannel;
    $('#bkExport').onclick = exportFull;
    $('#bkFile').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) importFull(f); };
    $$('[data-theme-pick]', p).forEach((b) => (b.onclick = () => { setTheme(b.dataset.themePick); renderPanel(); }));
    $$('[data-accent-pick]', p).forEach((b) => (b.onclick = () => { setAccent(b.dataset.accentPick); renderPanel(); }));
    $$('[data-chname]', p).forEach((inp) => inp.addEventListener('change', () => {
      const c = state.channels.find((x) => x.id === inp.closest('[data-ch]').dataset.ch);
      c.name = inp.value.trim() || c.name;
      changed({ header: true });
    }));
    p.querySelectorAll('[data-chgo]').forEach((b) => (b.onclick = () => { curId = b.closest('[data-ch]').dataset.ch; remember('sg-cur', curId); renderHeader(); renderPanel(); pushPreview(true); }));
    p.querySelectorAll('[data-chdup]').forEach((b) => (b.onclick = () => {
      const c = state.channels.find((x) => x.id === b.closest('[data-ch]').dataset.ch);
      const n = { ...clone(c), id: uid(), code: newCode(), name: c.name + ' 복사본', onSets: c.onSets.slice(), devices: {} };
      attachLib(n);
      state.channels.push(n);
      changed({ render: true, header: true });
      toast(`‘${n.name}’을 만들었어요. 새 코드 ${n.code}`);
    }));
    p.querySelectorAll('[data-chdel]').forEach((b) => (b.onclick = async () => {
      const c = state.channels.find((x) => x.id === b.closest('[data-ch]').dataset.ch);
      if (!(await ask({ title: `‘${c.name}’ 화면을 지울까요?`, text: `세트와 슬라이드는 그대로 남아요(다른 화면에서 계속 써요). 코드 <b>${c.code}</b>로 연결된 TV만 재생을 멈춰요. 하루 안이라면 아래 ‘이전으로 되돌리기’로 살릴 수 있어요.`, ok: '지우기', danger: true }))) return;
      state.channels = state.channels.filter((x) => x.id !== c.id);
      if (curId === c.id) curId = state.channels[0].id;
      changed({ render: true, header: true });
      pushPreview(true);
    }));
    const cs = $('#copySettings');
    if (cs) cs.onclick = async () => {
      const from = state.channels.find((x) => x.id === $('#copyFrom').value);
      if (!(await ask({ title: '꾸미기 설정을 가져올까요?', text: `‘${esc(from.name)}’의 시계·문구·로고·꺼짐 시간 등 모든 꾸미기 설정이 ‘${esc(ch.name)}’에 똑같이 들어가요. 슬라이드는 그대로예요.`, ok: '가져오기' }))) return;
      ch.settings = clone(from.settings);
      changed({ render: true });
      toast('가져왔어요.');
    };
    loadStorage();
    loadBackups();
  }
  async function loadStorage() {
    const box = $('#storage');
    try {
      const r = await api('/api/storage');
      const pct = Math.min(100, (r.total / SPACE) * 100);
      spaceUsed = r.total;
      const un = r.unused.reduce((a, x) => a + x.size, 0);
      box.className = '';
      box.innerHTML = `<div><b>${fmtSize(r.total)}</b> / 1GB 사용 중 <span class="muted">(파일 ${r.count}개 · 남은 공간 ${fmtSize(Math.max(0, SPACE - r.total))})</span></div>
        <div class="meter"><i style="width:${Math.max(1, pct)}%"></i></div>
        ${r.unused.length ? `<div class="row" style="justify-content:space-between"><span class="small-text">어느 화면에서도 쓰지 않는 파일 <b>${r.unused.length}개 (${fmtSize(un)})</b></span><button class="btn small" id="cleanup">정리하기</button></div>
          <p class="note">지운 슬라이드의 파일이에요. 정리하면 ‘되돌리기’로 그 슬라이드를 살려도 사진이 안 나와요.</p>` : '<p class="note">정리할 파일이 없어요.</p>'}`;
      const c = $('#cleanup');
      if (c) c.onclick = async () => {
        if (!(await ask({ title: '쓰지 않는 파일을 지울까요?', text: `${r.unused.length}개 파일(${fmtSize(un)})을 영구히 지워요. 방금(1시간 안) 올린 파일은 지우지 않아요.`, ok: '정리하기', danger: true }))) return;
        const x = await api('/api/storage/cleanup', { method: 'POST' });
        toast(`${x.removed}개 파일(${fmtSize(x.freed)})을 정리했어요.`);
        loadStorage();
      };
    } catch (e) { if (e.message !== 'AUTH') box.textContent = '불러오지 못했어요: ' + e.message; }
  }
  async function loadBackups() {
    const box = $('#backups');
    try {
      const r = await api('/api/backups');
      if (!r.backups.length) { box.innerHTML = '<span class="muted small-text">아직 백업이 없어요. 저장할 때마다 그날 마지막 내용이 남아요.</span>'; return; }
      const today = S.ymd(new Date());
      box.innerHTML = r.backups.map((b) => `<div><span>${b.date}${b.date === today ? ' <span class="muted small-text">(오늘 마지막 저장)</span>' : ''}</span><button class="btn small" data-restore="${b.date}">이때로 되돌리기</button></div>`).join('');
      $$('[data-restore]', box).forEach((b) => (b.onclick = async () => {
        const d = b.dataset.restore;
        const x = await api('/api/backups/' + d);
        const n = x.state.library ? (x.state.library.slides || []).length : x.state.channels.reduce((a, c) => a + (c.slides || []).length, 0);
        if (!(await ask({ title: `${d} 상태로 되돌릴까요?`, text: `그때의 화면 ${x.state.channels.length}개, 슬라이드 ${n}개로 모두 바뀌어요. 지금 상태는 오늘 날짜 백업으로 남아 있어요. ‘쓰지 않는 파일 정리’를 했다면 일부 사진이 안 나올 수 있어요.`, ok: '되돌리기', danger: true }))) return;
        state = x.state; normalize();
        changed({ header: true });
        renderAll();
        toast(`${d} 상태로 되돌렸어요.`);
      }));
    } catch (e) { if (e.message !== 'AUTH') box.textContent = '불러오지 못했어요: ' + e.message; }
  }

  /* ================= 시작 ================= */
  if (DEMO || token) start(); else showLogin();
})();
