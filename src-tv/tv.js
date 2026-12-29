// 사이니지(TV) 화면 — 슬라이드만 재생합니다.
// ※ 이 파일을 고친 뒤에는 `npm run build:tv`로 public/tv.js를 다시 만들어야 합니다(옛 스마트TV 브라우저용 문법으로 바꿈).
// 옛 TV 브라우저(크로미움 53~)에는 포인터 이벤트가 없을 수 있어 마우스·터치로 대신함
const PRESS = 'onpointerdown' in window ? 'pointerdown' : 'ontouchstart' in window ? 'touchstart' : 'mousedown';
const MOVE = 'onpointermove' in window ? 'pointermove' : 'mousemove';
(() => {
  const S = window.Signage;
  const $ = (s) => document.querySelector(s);
  const qs = new URLSearchParams(location.search);
  const PREVIEW = qs.get('preview') === '1';
  const W = 1920, H = 1080;
  const POLL_MS = 30 * 1000, PING_MS = 30 * 60 * 1000; // 신호는 30분마다 (KV 하루 쓰기 1,000번 한도 아끼기)
  const MEDIA_CACHE = 'signage-media-v1';

  let code = (qs.get('c') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!PREVIEW) {
    try {
      if (code) localStorage.setItem('sg-code', code);
      else code = localStorage.getItem('sg-code') || '';
    } catch {}
  }

  let channel = null, st = S.settingsOf(null), etag = null, serverAppVersion = null;
  let current = null;             // { slide, layer, el, video }
  let advanceTimer = null, safetyTimer = null, retryTimer = null;
  let shuffleQueue = [];
  let audioUnlocked = false;
  let sleeping = false;
  let forcedSleepPreview = false;
  const startedAt = Date.now();
  const blobUrls = new Map();     // key -> objectURL (기기에 받아 둔 파일)

  /* ---------- 16:9 무대 크기 맞추기 ---------- */
  const stage = $('#stage');
  function fit() {
    const vw = innerWidth, vh = innerHeight;
    const s = Math.min(vw / W, vh / H);
    stage.style.transform = `scale(${s})`;
    stage.style.left = (vw - W * s) / 2 + 'px';
    stage.style.top = (vh - H * s) / 2 + 'px';
  }
  addEventListener('resize', fit);
  fit();

  /* ---------- 미디어 주소 (받아 둔 파일이 있으면 그것 사용 → 인터넷이 끊겨도 재생) ---------- */
  const netUrl = (key) => (/^(\/|blob:|data:|https?:)/.test(key) ? key : '/media/' + key); // 체험용 예시 파일(/demo/…)·체험 중 올린 파일(blob:)은 그대로
  async function mediaUrl(key) {
    if (!key) return '';
    if (blobUrls.has(key)) return blobUrls.get(key);
    if (PREVIEW || !('caches' in window)) return netUrl(key);
    try {
      const c = await caches.open(MEDIA_CACHE);
      const r = await c.match(netUrl(key));
      if (r) {
        const u = URL.createObjectURL(await r.blob());
        blobUrls.set(key, u);
        return u;
      }
    } catch {}
    return netUrl(key);
  }
  let prefetching = false;
  async function prefetchAll() {
    if (PREVIEW || prefetching || !('caches' in window) || !channel) return;
    prefetching = true;
    try {
      const keys = neededKeys();
      const c = await caches.open(MEDIA_CACHE);
      for (const key of keys) {
        if (await c.match(netUrl(key))) continue;
        try {
          const r = await fetch(netUrl(key), { cache: 'no-store' });
          if (r.ok && r.status === 200) await c.put(netUrl(key), r);
        } catch { break; } // 인터넷이 끊기면 다음 기회에
      }
      // 더 이상 쓰지 않는 파일은 기기에서 지움
      for (const req of await c.keys()) {
        const key = decodeURIComponent(new URL(req.url).pathname.slice(7));
        if (!keys.has(key)) {
          await c.delete(req);
          if (blobUrls.has(key) && current?.slide?.key !== key) { URL.revokeObjectURL(blobUrls.get(key)); blobUrls.delete(key); }
        }
      }
    } finally { prefetching = false; }
  }
  function neededKeys() {
    const keys = new Set();
    for (const s of channel?.slides || []) if (s.key && s.enabled !== false) {
      const stt = S.slideStatus(s, new Date(), channel).code;
      if (stt !== 'ended') keys.add(s.key);
    }
    if (st.logo.show && st.logo.key) keys.add(st.logo.key);
    if (st.sleep.enabled && st.sleep.mode === 'image' && st.sleep.imageKey) keys.add(st.sleep.imageKey);
    return keys;
  }

  /* ---------- 받은 설정 적용 ---------- */
  function apply(ch) {
    channel = PREVIEW ? ch : S.forDevice(ch, deviceId()); // 이 TV만 따로 고른 세트가 있으면 반영
    st = S.settingsOf(channel); // TV별 문구까지 반영된 설정
    stage.style.setProperty('--bg', st.bgColor);
    stage.style.setProperty('--t', (st.transition === 'none' ? 0 : st.transitionSec) + 's');
    stage.style.setProperty('--mx', (W * st.margin) / 100 + 'px');
    stage.style.setProperty('--my', (H * st.margin) / 100 + 'px');
    stage.className = 'tr-' + st.transition;
    renderTicker();
    renderCorners();
    renderTag();
    renderFlash();
    checkSleep();
    if (!sleeping) {
      if (!current) next();
      else if (!(channel.slides || []).some((s) => s.id === current.slide.id && S.isPlayable(s, new Date(), channel))) next();
      else refreshCurrentLook();
    }
    prefetchAll();
  }

  // 지금 보이는 슬라이드의 맞춤/소리 설정이 바뀌면 바로 반영
  function refreshCurrentLook() {
    if (!current) return;
    const s = (channel.slides || []).find((x) => x.id === current.slide.id) || current.slide;
    current.slide = s;
    const fitMode = s.fit || st.fit;
    current.layer.querySelectorAll('.media').forEach((m) => { m.className = 'media fit-' + fitMode; });
    const bg = current.layer.querySelector('.blurbg');
    if (bg) bg.style.display = fitMode === 'contain' && st.fitBg === 'blur' ? '' : 'none';
    if (current.video) setSound(current.video, s);
  }

  /* ---------- 재생 순서 ---------- */
  function playable() {
    const now = new Date();
    return S.orderedSlides(channel).filter((s) => S.hasMedia(s) && S.isPlayable(s, now, channel));
  }
  let lastTried = null;
  function pickNext() {
    const list = playable();
    if (!list.length) return null;
    if (st.shuffle && list.length > 2) {
      shuffleQueue = shuffleQueue.filter((id) => list.some((s) => s.id === id));
      if (!shuffleQueue.length) {
        shuffleQueue = list.map((s) => s.id).sort(() => Math.random() - 0.5);
        if (current && shuffleQueue[0] === current.slide.id) shuffleQueue.push(shuffleQueue.shift());
      }
      const id = shuffleQueue.shift();
      return list.find((s) => s.id === id);
    }
    // 마지막으로 '보여 주려고 했던' 슬라이드의 다음 것. 불러오기에 실패한 슬라이드를 다시 고르며 멈추지 않게
    const ref = lastTried || (current && current.slide.id);
    if (!ref) return list[0];
    const all = S.orderedSlides(channel); // 세트 순서대로 (꺼진 것은 건너뜀)
    const pos = all.findIndex((s) => s.id === ref);
    for (let i = 1; i <= all.length; i++) {
      const s = all[(Math.max(pos, -1) + i + all.length) % all.length];
      if (list.includes(s)) return s;
    }
    return list[0];
  }

  function clearTimers() { clearTimeout(advanceTimer); clearTimeout(safetyTimer); clearTimeout(retryTimer); }

  async function next() {
    clearTimers();
    if (sleeping) return;
    // 새 버전이 나왔으면 슬라이드가 바뀌는 때에 새로고침
    if (!PREVIEW && serverAppVersion && serverAppVersion !== S.APP_VERSION && navigator.onLine) { location.reload(); return; }
    if (!PREVIEW && new Date().getHours() === 3 && Date.now() - startedAt > 3 * 3600e3 && navigator.onLine) { location.reload(); return; } // 하루 한 번 새로 시작(메모리 정리)
    const s = pickNext();
    $('#empty').hidden = !!s || !channel;
    if (!s) {
      if (current) { hideLayer(current.layer); current = null; }
      retryTimer = setTimeout(next, 15000);
      return;
    }
    lastTried = s.id;
    if (current && current.slide.id === s.id) { // 한 개뿐일 때
      if (current.video) { current.video.currentTime = 0; current.video.play().catch(() => {}); armVideo(current.video, s); }
      else advanceTimer = setTimeout(next, (s.seconds || st.interval) * 1000);
      return;
    }
    await show(s);
  }

  const layers = [$('#layerA'), $('#layerB')];
  function freeLayer(layer) {
    if (layer._yt) { try { layer._yt.destroy(); } catch (e) {} layer._yt = null; }
    layer.querySelectorAll('video').forEach((v) => { v.pause(); v.removeAttribute('src'); v.load(); });
    layer.innerHTML = '';
    layer.className = 'layer';
  }
  function hideLayer(layer) { layer.classList.remove('show'); setTimeout(() => freeLayer(layer), 50); }

  async function show(s) {
    const layer = current?.layer === layers[0] ? layers[1] : layers[0];
    const old = current;
    freeLayer(layer);
    const url = s.type === 'text' || s.type === 'youtube' ? '' : await mediaUrl(s.key);
    const fitMode = s.fit || st.fit;
    let el, video = null;
    let yt = null;
    if (s.type !== 'text' && s.type !== 'youtube' && fitMode === 'contain' && st.fitBg === 'blur') {
      const bgUrl = s.type === 'video' ? (s.thumbKey ? await mediaUrl(s.thumbKey) : '') : url;
      if (bgUrl) { const bg = new Image(); bg.className = 'blurbg'; bg.src = bgUrl; bg.alt = ''; layer.appendChild(bg); }
    }
    if (s.type === 'youtube') {
      // 유튜브: 인터넷이 있어야 재생됨. 안 되면(인터넷 끊김, 퍼가기 막힌 영상 등) 건너뜀
      if (navigator.onLine === false) { advanceTimer = setTimeout(next, 1500); return; }
      const box = document.createElement('div');
      box.className = 'media yt';
      const holder = document.createElement('div');
      box.appendChild(holder);
      layer.appendChild(box);
      el = box;
      yt = await makeYT(holder, layer, s);
      if (!yt) { console.warn('유튜브 재생 실패', s.name); freeLayer(layer); advanceTimer = setTimeout(next, 1500); return; }
      startYT(yt, s);
    } else if (s.type === 'text') {
      const box = document.createElement('div');
      box.className = 'media';
      box.innerHTML = S.textSlideHtml(s);
      layer.appendChild(box);
      el = box;
      S.fitText(box.firstChild);
    } else if (s.type === 'video') {
      video = document.createElement('video');
      video.className = 'media fit-' + fitMode;
      video.playsInline = true; video.preload = 'auto';
      video.setAttribute('playsinline', ''); video.setAttribute('webkit-playsinline', '');
      setSound(video, s);
      video.src = url;
      el = video;
      layer.appendChild(video);
      const ok = await waitFor(video, 'canplay', 15000);
      if (!ok) { console.warn('영상 준비 실패', s.name); freeLayer(layer); advanceTimer = setTimeout(next, 1000); return; }
      await playVideo(video, s);
    } else {
      el = new Image();
      el.className = 'media fit-' + fitMode;
      el.alt = '';
      el.decoding = 'async';
      el.src = url;
      layer.appendChild(el);
      const ok = await waitFor(el, 'load', 15000);
      if (!ok) { console.warn('사진 불러오기 실패', s.name); freeLayer(layer); advanceTimer = setTimeout(next, 1000); return; }
      try { await el.decode(); } catch {}
    }
    if (sleeping) { freeLayer(layer); return; }
    // 전환
    layer.classList.add('enter', 'top');
    if (old) old.layer.classList.remove('top');
    void layer.offsetWidth;
    layer.classList.remove('enter');
    layer.classList.add('show');
    if (old) {
      if (st.transition === 'slide') old.layer.classList.add('leave');
      old.layer.classList.remove('show');
      const t = st.transition === 'none' ? 0 : st.transitionSec * 1000 + 100;
      setTimeout(() => { if (current?.layer !== old.layer) freeLayer(old.layer); }, t);
    }
    current = { slide: s, layer, el, video };
    $('#empty').hidden = true;
    if (video) armVideo(video, s);
    else if (yt) armYT(yt, s, layer);
    else advanceTimer = setTimeout(next, Math.max(2, s.seconds || st.interval) * 1000);
  }

  function armVideo(video, s) {
    clearTimeout(safetyTimer);
    video.onended = () => next();
    video.onerror = () => { clearTimers(); advanceTimer = setTimeout(next, 1000); };
    const d = isFinite(video.duration) && video.duration > 0 ? video.duration : s.dur || 600;
    safetyTimer = setTimeout(next, (d + 15) * 1000); // 끝 신호를 놓쳐도 멈추지 않게
  }

  function wantsSound(s) { return !PREVIEW && (s.sound ?? st.video.sound) === true; }
  /* ---------- 유튜브 ---------- */
  let ytApi = null;
  function loadYT() {
    if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
    if (ytApi) return ytApi;
    ytApi = new Promise((res, rej) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { if (prev) prev(); res(window.YT); };
      const sc = document.createElement('script');
      sc.src = 'https://www.youtube.com/iframe_api';
      sc.async = true;
      sc.onerror = () => { ytApi = null; rej(new Error('유튜브에 연결하지 못함')); };
      document.head.appendChild(sc);
      setTimeout(() => { if (!(window.YT && window.YT.Player)) { ytApi = null; rej(new Error('유튜브 연결 시간 초과')); } }, 15000);
    });
    return ytApi;
  }
  // 플레이어를 만들고 준비될 때까지 기다림 (15초). 실패하면 null
  async function makeYT(holder, layer, s) {
    let YT;
    try { YT = await loadYT(); } catch (e) { console.warn(e.message); return null; }
    return new Promise((resolve) => {
      let done = false;
      const fin = (v) => { if (!done) { done = true; resolve(v); } };
      const y = s.yt || {};
      const pv = { autoplay: 1, mute: 1, controls: 0, rel: 0, playsinline: 1, modestbranding: 1, iv_load_policy: 3, disablekb: 1, fs: 0 };
      if (y.start) pv.start = y.start;
      if (y.end) pv.end = y.end;
      let player;
      try {
        player = new YT.Player(holder, {
          host: 'https://www.youtube-nocookie.com', videoId: y.id, width: '100%', height: '100%', playerVars: pv,
          events: {
            onReady: () => fin(player),
            onError: (e) => { console.warn('유튜브 오류', e.data); if (!done) fin(null); else if (current && current.layer === layer) { clearTimers(); advanceTimer = setTimeout(next, 1000); } },
            onStateChange: (e) => { if (e.data === 0 && current && current.layer === layer) next(); }, // 0 = 끝남
          },
        });
      } catch (e) { fin(null); return; }
      layer._yt = player;
      setTimeout(() => fin(null), 15000);
    });
  }
  function startYT(p, s) {
    try {
      if (wantsSound(s) && audioUnlocked) { p.unMute(); p.setVolume(Math.max(0, Math.min(100, st.video.volume ?? 70))); }
      else if (wantsSound(s)) hint('소리를 켜려면 화면을 한 번 눌러 주세요', 10000);
      p.playVideo();
    } catch (e) {}
  }
  function armYT(p, s, layer) {
    clearTimeout(safetyTimer);
    if (s.seconds) { advanceTimer = setTimeout(next, Math.max(5, s.seconds) * 1000); return; } // 정해 둔 시간만 재생
    let d = 0;
    try { d = p.getDuration() || 0; } catch (e) {}
    const y = s.yt || {};
    const len = d ? (y.end || d) - (y.start || 0) : 0;
    safetyTimer = setTimeout(next, ((len > 0 ? len : 900) + 20) * 1000); // 끝 신호를 놓쳐도 멈추지 않게 (길이를 모르면 15분)
    // 자동 재생이 막혀 멈춰 있으면 소리 끄고 다시, 그래도 안 되면 건너뜀
    setTimeout(() => {
      if (!current || current.layer !== layer) return;
      let stt = -1; try { stt = p.getPlayerState(); } catch (e) {}
      if (stt === 1 || stt === 3 || stt === 0) return;
      try { p.mute(); p.playVideo(); } catch (e) {}
      setTimeout(() => {
        if (!current || current.layer !== layer) return;
        let s2 = -1; try { s2 = p.getPlayerState(); } catch (e) {}
        if (s2 !== 1 && s2 !== 3 && s2 !== 0) { clearTimers(); next(); }
      }, 6000);
    }, 5000);
  }

  function setSound(video, s) {
    const want = wantsSound(s);
    video.volume = Math.max(0, Math.min(1, (st.video.volume ?? 70) / 100));
    video.muted = !(want && audioUnlocked);
    video.dataset.wantSound = want ? '1' : '';
  }
  async function playVideo(video, s) {
    const want = wantsSound(s);
    if (want && !audioUnlocked) {
      // 브라우저는 사람이 한 번 누르기 전에는 소리 있는 자동 재생을 막는 경우가 많음 → 먼저 시도
      video.muted = false;
      try { await video.play(); audioUnlocked = true; return; }
      catch { video.muted = true; hint('소리를 켜려면 화면을 한 번 눌러 주세요', 10000); }
    }
    try { await video.play(); } catch (e) { console.warn('재생 실패', e); }
  }

  function waitFor(el, ev, ms) {
    return new Promise((res) => {
      if (ev === 'load' && el.complete && el.naturalWidth) return res(true);
      if (ev === 'canplay' && el.readyState >= 3) return res(true);
      const t = setTimeout(() => done(false), ms);
      const done = (v) => { clearTimeout(t); el.removeEventListener(ev, ok); el.removeEventListener('error', bad); res(v); };
      const ok = () => done(true), bad = () => done(false);
      el.addEventListener(ev, ok);
      el.addEventListener('error', bad);
    });
  }

  /* ---------- 시계·날씨·로고 ---------- */
  let clockEls = [], weatherEl = null, weatherData = null, weatherKey = '';
  async function renderCorners() {
    const box = $('#corners');
    box.innerHTML = '';
    const corners = {};
    const corner = (pos) => {
      if (!corners[pos]) {
        const d = document.createElement('div');
        d.className = 'corner';
        d.dataset.pos = pos;
        if (st.ticker.show && S.tickerLines(st.ticker).length) {
          if (st.ticker.pos === 'top' && pos[0] === 't') d.classList.add('under-ticker');
          if (st.ticker.pos === 'bottom' && pos[0] === 'b') d.classList.add('over-ticker');
        }
        box.appendChild(d);
        corners[pos] = d;
      }
      return corners[pos];
    };
    clockEls = []; weatherEl = null;
    if (st.logo.show && st.logo.key) {
      const img = new Image();
      img.className = 'logo';
      img.alt = '';
      img.style.width = st.logo.size + 'px';
      img.style.opacity = st.logo.opacity / 100;
      corner(st.logo.pos).appendChild(img);
      img.src = await mediaUrl(st.logo.key);
    }
    if (st.clock.show) {
      const c = document.createElement('div');
      c.className = 'widget clock' + (st.clock.box ? ' boxed' : '');
      styleWidget(c, st.clock);
      corner(st.clock.pos).appendChild(c);
      clockEls.push(c);
      tickClock();
    }
    if (st.weather.show) {
      weatherEl = document.createElement('div');
      weatherEl.className = 'widget weather' + (st.weather.box ? ' boxed' : '');
      styleWidget(weatherEl, st.weather);
      corner(st.weather.pos).appendChild(weatherEl);
      const k = st.weather.lat + ',' + st.weather.lon;
      if (k !== weatherKey) { weatherKey = k; weatherData = null; loadWeather(); }
      else drawWeather();
    }
  }
  function styleWidget(el, o) {
    el.style.fontSize = o.size + 'px';
    el.style.color = o.color;
    el.style.background = o.box ? S.hexA('#000000', o.boxOpacity) : 'transparent';
  }
  function tickClock() {
    const now = new Date();
    if (clockEls.length) {
      const t = S.clockText(now, st.clock);
      const html = `<div class="time">${t.ampm ? `<span class="ampm">${t.ampm}</span>` : ''}${t.time}</div>${st.clock.date ? `<div class="date">${t.date}</div>` : ''}`;
      for (const el of clockEls) if (el.innerHTML !== html) el.innerHTML = html;
    }
    const sc = $('#sleepClock');
    if (sleeping && st.sleep.clock) sc.textContent = S.clockText(now, { h24: st.clock.h24 }).ampm + ' ' + S.clockText(now, { h24: st.clock.h24 }).time;
  }
  setInterval(tickClock, 1000);

  async function loadWeather() {
    if (!st.weather.show) return;
    try {
      const r = await fetch(`/api/weather?lat=${st.weather.lat}&lon=${st.weather.lon}`);
      if (r.ok) weatherData = await r.json();
    } catch {}
    drawWeather();
  }
  setInterval(loadWeather, 15 * 60 * 1000);
  function drawWeather() {
    if (!weatherEl) return;
    if (!weatherData || weatherData.temp == null) { weatherEl.style.display = 'none'; return; }
    weatherEl.style.display = '';
    const w = S.weatherInfo(weatherData.code, weatherData.isDay);
    const r = (n) => Math.round(n);
    weatherEl.innerHTML = `${S.weatherSvg(w.icon)}<span class="w-temp">${r(weatherData.temp)}°</span><span class="w-sub">${st.weather.place} ${w.text}${st.weather.minmax && weatherData.max != null ? `<br>최저 ${r(weatherData.min)}° · 최고 ${r(weatherData.max)}°` : ''}</span>`;
  }

  /* ---------- 왼쪽 위 TV 이름·코드 ---------- */
  let previewName = '', previewId = '';
  function renderTag() {
    const el = $('#tvTag');
    if (!channel || st.tvTag === false) { el.hidden = true; return; }
    const dev = !PREVIEW && channel.devices ? channel.devices[deviceId()] : null;
    const name = PREVIEW ? previewName : dev && dev.name;
    const sid = PREVIEW ? previewId : S.shortId(deviceId());
    el.innerHTML = '';
    if (sid) { const b = document.createElement('b'); b.textContent = 'TV ' + sid; el.appendChild(b); }
    el.appendChild(document.createTextNode((name ? name + ' · ' : '') + (channel.code || code)));
    el.classList.toggle('under-ticker', !!(st.ticker.show && S.tickerLines(st.ticker).length && st.ticker.pos === 'top'));
    el.hidden = false;
  }

  /* ---------- 한 줄 문구 ---------- */
  let tickerSig = '', tickerRotate = null, tickerAnim = null;
  function renderTicker() {
    const tk = st.ticker;
    const el = $('#ticker'), inner = el.querySelector('.ticker-in');
    const lines = S.tickerLines(tk);
    const on = tk.show && lines.length;
    const height = Math.round(tk.size * 1.75);
    stage.style.setProperty('--tk', on ? height + 'px' : '0px');
    el.hidden = !on;
    const sig = JSON.stringify([on, tk, st.margin]);
    if (sig === tickerSig) return;
    tickerSig = sig;
    clearInterval(tickerRotate);
    if (tickerAnim) { tickerAnim.cancel(); tickerAnim = null; }
    if (!on) return;
    el.className = `pos-${tk.pos} ${tk.mode}`;
    el.style.height = height + 'px';
    el.style.background = S.hexA(tk.bg, tk.bgOpacity);
    inner.style.fontSize = tk.size + 'px';
    inner.style.color = tk.color;
    if (tk.mode === 'scroll') {
      inner.style.textAlign = '';
      const esc = (t) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
      inner.innerHTML = lines.map(esc).join('<span class="sep">◆</span>') + '<span class="sep">◆</span>';
      requestAnimationFrame(() => {
        const tw = inner.scrollWidth;
        const pxs = [0, 70, 110, 160, 220, 300][Math.max(1, Math.min(5, tk.speed))];
        tickerAnim = inner.animate([{ transform: `translateX(${W}px)` }, { transform: `translateX(${-tw}px)` }], { duration: ((W + tw) / pxs) * 1000, iterations: Infinity });
      });
    } else {
      inner.style.textAlign = tk.align;
      let i = 0;
      inner.textContent = lines[0];
      if (lines.length > 1) {
        tickerRotate = setInterval(() => {
          inner.style.opacity = 0;
          setTimeout(() => { i = (i + 1) % lines.length; inner.textContent = lines[i]; inner.style.opacity = 1; }, 500);
        }, 8000);
      }
    }
  }

  /* ---------- 꺼짐 시간 ---------- */
  async function checkSleep() {
    const now = new Date();
    const should = forcedSleepPreview || (!PREVIEW && S.isSleeping(st.sleep, now));
    const el = $('#sleep');
    if (should !== sleeping) {
      sleeping = should;
      el.hidden = !sleeping;
      if (sleeping) {
        clearTimers();
        if (current) { hideLayer(current.layer); current = null; }
      } else {
        next();
      }
    }
    if (sleeping) {
      const img = $('#sleepImg');
      if (st.sleep.mode === 'image' && st.sleep.imageKey) { img.src = await mediaUrl(st.sleep.imageKey); img.style.display = 'block'; }
      else { img.style.display = 'none'; img.removeAttribute('src'); }
      const sc = $('#sleepClock');
      sc.style.display = st.sleep.clock && st.sleep.mode === 'black' ? '' : 'none';
      // 화면 자국(번인)을 막으려고 시계 위치를 조금씩 옮김
      sc.style.left = 160 + Math.floor((now.getMinutes() * 37) % 1300) + 'px';
      sc.style.top = 120 + Math.floor((now.getMinutes() * 53) % 760) + 'px';
      tickClock();
    }
  }
  setInterval(checkSleep, 30 * 1000);

  /* ---------- 관리 화면에서 [TV에 크게 띄우기]를 누르면 이 TV의 ID를 화면 가득 보여 줌 ---------- */
  let flashT = null;
  function renderFlash() {
    const el = $('#idFlash');
    if (!el || PREVIEW || !channel) return;
    const dev = channel.devices ? channel.devices[deviceId()] : null;
    const left = dev && dev.flash ? new Date(dev.flash).getTime() - Date.now() : 0;
    clearTimeout(flashT);
    if (left > 0 && left < 10 * 60e3) {
      $('#idFlashId').textContent = S.shortId(deviceId());
      $('#idFlashName').textContent = (dev.name ? dev.name + ' · ' : '') + '화면 코드 ' + (channel.code || code);
      el.hidden = false;
      flashT = setTimeout(renderFlash, left + 200);
    } else el.hidden = true;
  }

  /* ---------- 이 TV의 고유 번호 (관리 화면 [TV 연결]에서 TV마다 세트를 고를 때 씀) ---------- */
  let myId = '';
  // 이 TV의 고유 번호.
  // 1) 전용 주소(/화면코드/TVID → ?tv=TVID)로 열었으면 주소에 든 ID를 씀 → 브라우저가 저장소를 지워도 바뀌지 않음
  // 2) 아니면 브라우저 저장소 → 쿠키 순서로 찾고, 없으면 새로 만듦 (둘 다에 적어 둠)
  const PIN = (qs.get('tv') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  function readCookie(k) { const m = document.cookie.match(new RegExp('(?:^|; )' + k + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : ''; }
  function deviceId() {
    if (myId) return myId;
    if (PIN.length >= 2) myId = 'tv' + PIN;
    else {
      try { myId = localStorage.getItem('sg-device') || ''; } catch (e) {}
      if (!myId) myId = readCookie('sg-device');
      if (!myId) myId = Math.random().toString(36).slice(2, 12);
    }
    try { localStorage.setItem('sg-device', myId); } catch (e) {}
    try { document.cookie = 'sg-device=' + encodeURIComponent(myId) + '; max-age=34560000; path=/; samesite=lax'; } catch (e) {}
    return myId;
  }

  /* ---------- 서버에서 받기 ---------- */
  const cacheKey = () => 'sg-data:' + code;
  // 체험용 화면 코드(DEMO01·DEMO02): 서버 대신 예시 자료(/demo/state.json)를 보여 줌
  const isDemo = (c) => /^DEMO0[12]$/.test(c || '');
  async function demoChannel(c) {
    const st = await (await fetch('/demo/state.json', { cache: 'no-store' })).json();
    const ch = st.channels.filter((x) => x.code === c)[0];
    const on = ch.onSets || [];
    return Object.assign({}, ch, { sets: st.library.sets.map((x) => ({ id: x.id, name: x.name, schedule: x.schedule, on: on.indexOf(x.id) >= 0 })), slides: st.library.slides });
  }
  async function poll() {
    if (!code) return;
    if (isDemo(code)) { if (!channel) try { apply(await demoChannel(code)); } catch {} return; }
    try {
      const r = await fetch('/api/play/' + code, { headers: etag ? { 'if-none-match': etag } : {}, cache: 'no-store' });
      if (r.status === 304) return;
      if (r.status === 404) {
        const j = await r.json().catch(() => ({}));
        if (!channel) showSetup(j.error || '화면 코드를 찾을 수 없어요.');
        return;
      }
      if (!r.ok) return;
      etag = r.headers.get('etag');
      const j = await r.json();
      serverAppVersion = j.appVersion;
      try { localStorage.setItem(cacheKey(), JSON.stringify(j.channel)); } catch {}
      apply(j.channel);
    } catch { /* 인터넷이 끊김 → 받아 둔 내용으로 계속 재생 */ }
  }
  async function ping() {
    if (!code || PREVIEW || isDemo(code)) return;
    const id = deviceId();
    fetch('/api/ping/' + code, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ deviceId: id, screen: `${screen.width}x${screen.height}`, app: S.APP_VERSION, slide: current?.slide?.name || '', sleeping }),
    }).catch(() => {});
  }

  /* ---------- 처음 연결 화면 ---------- */
  function showSetup(msg) {
    $('#setup').hidden = false;
    const sid = $('#setupId'); if (sid) sid.textContent = 'TV ID ' + S.shortId(deviceId());
    $('#setupErr').textContent = msg || '';
    const inp = $('#codeInput');
    inp.value = code || '';
    setTimeout(() => inp.focus(), 50);
  }
  $('#setupForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = $('#codeInput').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (v.length < 4) { $('#setupErr').textContent = '코드를 끝까지 넣어 주세요.'; return; }
    $('#setupErr').textContent = '확인하는 중…';
    if (isDemo(v)) { try { localStorage.setItem('sg-code', v); } catch {} location.replace('/tv?c=' + v + (PIN ? '&tv=' + PIN : '')); return; }
    try {
      const r = await fetch('/api/play/' + v, { cache: 'no-store' });
      if (!r.ok) { $('#setupErr').textContent = (await r.json().catch(() => ({}))).error || '연결하지 못했어요.'; return; }
      try { localStorage.setItem('sg-code', v); } catch {}
      location.replace('/tv?c=' + v + (PIN ? '&tv=' + PIN : ''));
    } catch { $('#setupErr').textContent = '인터넷 연결을 확인해 주세요.'; }
  });

  /* ---------- 안내·전체 화면·소리 ---------- */
  let hintTimer;
  function hint(text, ms = 6000) {
    if (PREVIEW) return;
    const h = $('#hint');
    h.textContent = text; h.hidden = false; h.classList.remove('fade');
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => { h.classList.add('fade'); setTimeout(() => (h.hidden = true), 700); }, ms);
  }
  function unlock() {
    if (PREVIEW) return;
    audioUnlocked = true;
    if (current?.video && current.video.dataset.wantSound) { current.video.muted = false; current.video.play().catch(() => {}); }
    if (current?.layer?._yt && current.slide && wantsSound(current.slide)) { try { current.layer._yt.unMute(); current.layer._yt.setVolume(Math.max(0, Math.min(100, st.video.volume ?? 70))); } catch (e) {} }
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
  }
  addEventListener(PRESS, unlock);
  addEventListener('keydown', (e) => { if (e.key === 'f' || e.key === 'F' || e.key === 'Enter') unlock(); });

  // 왼쪽 위 모서리를 2초 안에 5번 누르면 화면 코드 바꾸기
  let taps = [];
  $('#tap-zone').addEventListener(PRESS, () => {
    const t = Date.now();
    taps = taps.filter((x) => t - x < 2000).concat(t);
    if (taps.length >= 5) { taps = []; showSetup('다른 화면 코드로 바꾸려면 새 코드를 넣어 주세요.'); }
  });

  // 마우스 커서 숨기기
  let idleT;
  addEventListener(MOVE, () => { document.body.classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(() => document.body.classList.add('idle'), 3000); });
  document.body.classList.add('idle');

  // 화면 꺼짐(절전) 막기
  let wakeLock = null;
  async function keepAwake() { try { wakeLock = await navigator.wakeLock?.request('screen'); } catch {} }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') keepAwake(); });

  /* ---------- 관리자 미리보기 ---------- */
  if (PREVIEW) {
    document.body.classList.remove('idle');
    $('#tap-zone').remove();
    addEventListener('message', (e) => {
      if (e.origin !== location.origin) return;
      const d = e.data || {};
      if (d.type === 'channel') { forcedSleepPreview = !!d.sleepPreview; previewName = d.deviceName || ''; previewId = d.deviceId ? S.shortId(d.deviceId) : ''; apply(d.channel); }
      if (d.type === 'goto') {
        const s = (channel?.slides || []).find((x) => x.id === d.id);
        if (s && !sleeping) { clearTimers(); show(s); }
      }
    });
    parent.postMessage({ type: 'preview-ready' }, location.origin);
    return;
  }

  /* ---------- 시작 ---------- */
  if (!code) { showSetup(); return; }
  try {
    const cached = JSON.parse(localStorage.getItem(cacheKey()) || 'null');
    if (cached) apply(cached);
  } catch {}
  poll();
  setInterval(poll, POLL_MS);
  setTimeout(ping, 5000);
  setInterval(ping, PING_MS);
  keepAwake();
  if (!document.fullscreenElement) hint('화면을 한 번 누르면 전체 화면이 돼요', 8000);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
})();
