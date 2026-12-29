// 관리자 화면과 TV 화면이 함께 쓰는 기본값·계산
// ※ 이 파일을 고친 뒤에는 `npm run build:tv`로 public/shared.js를 다시 만들어야 합니다(옛 스마트TV 브라우저용 문법으로 바꿈).
(function (g) {
  const APP_VERSION = '2.0.0';

  const DEFAULTS = {
    interval: 10,            // 사진 한 장 보여 주는 시간(초)
    transition: 'fade',      // fade | slide | zoom | none
    transitionSec: 1,
    fit: 'contain',          // contain(전체 보이기) | cover(꽉 채우기)
    fitBg: 'blur',           // 전체 보이기일 때 남는 여백: blur | color
    bgColor: '#000000',
    shuffle: false,
    margin: 3,               // 화면 가장자리 여백(%) — TV가 가장자리를 자르면 늘리기
    tvTag: true,             // 왼쪽 위에 TV 이름·화면 코드를 작게 보이기
    video: { sound: false, volume: 70 },
    clock: { show: true, pos: 'tr', size: 72, h24: false, seconds: false, date: true, color: '#ffffff', box: true, boxOpacity: 40 },
    weather: { show: false, pos: 'tr', size: 40, place: '대전', lat: 36.3504, lon: 127.3845, color: '#ffffff', box: true, boxOpacity: 40, minmax: true },
    ticker: { show: false, text: '', mode: 'scroll', pos: 'bottom', align: 'center', speed: 3, size: 46, color: '#ffffff', bg: '#16325c', bgOpacity: 85 },
    logo: { show: false, key: null, w: 0, h: 0, pos: 'tl', size: 240, opacity: 100 },
    sleep: { enabled: false, days: [1, 2, 3, 4, 5], on: '07:30', off: '18:30', mode: 'black', imageKey: null, clock: true },
  };

  const POSITIONS = [
    ['tl', '왼쪽 위'], ['tc', '가운데 위'], ['tr', '오른쪽 위'],
    ['ml', '왼쪽 가운데'], ['mc', '정가운데'], ['mr', '오른쪽 가운데'],
    ['bl', '왼쪽 아래'], ['bc', '가운데 아래'], ['br', '오른쪽 아래'],
  ];

  const CITIES = [
    ['대전', 36.3504, 127.3845], ['세종', 36.4801, 127.2890], ['서울', 37.5665, 126.9780], ['인천', 37.4563, 126.7052],
    ['수원', 37.2636, 127.0286], ['청주', 36.6424, 127.4890], ['천안', 36.8151, 127.1139], ['공주', 36.4465, 127.1190],
    ['논산', 36.1872, 127.0987], ['대구', 35.8714, 128.6014], ['부산', 35.1796, 129.0756], ['울산', 35.5384, 129.3114],
    ['광주', 35.1595, 126.8526], ['전주', 35.8242, 127.1480], ['강릉', 37.7519, 128.8761], ['춘천', 37.8813, 127.7298],
    ['제주', 33.4996, 126.5312],
  ];

  const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
  function merge(base, over) {
    const out = Array.isArray(base) ? base.slice() : { ...base };
    if (!isObj(over)) return out;
    for (const k of Object.keys(over)) {
      if (isObj(base[k]) && isObj(over[k])) out[k] = merge(base[k], over[k]);
      else if (over[k] !== undefined) out[k] = over[k];
    }
    return out;
  }
  const settingsOf = (ch) => merge(DEFAULTS, ch?.settings || {});

  const pad = (n) => (n < 10 ? '0' : '') + n; // 옛 TV 브라우저에는 padStart가 없음
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const DAY = ['일', '월', '화', '수', '목', '금', '토'];

  // 시간 구간 안인가 (끝 시각이 시작보다 이르면 자정을 넘는 구간)
  function inTime(now, start, end) {
    if (!start && !end) return true;
    const t = hm(now), s = start || '00:00', e = end || '24:00';
    return s <= e ? t >= s && t < e : t >= s || t < e;
  }

  // 슬라이드 상태: playing | off | waiting(기간 전) | ended(기간 끝) | notToday | notNow
  // 세트: 화면마다 sets [{id, name, on}], 슬라이드마다 setId. 세트가 없는 옛 자료는 '기본' 세트 하나로 봄
  const DEFAULT_SETS = [{ id: '', name: '기본', on: true }];
  const setsOf = (ch) => (ch && ch.sets && ch.sets.length ? ch.sets : DEFAULT_SETS);
  function setFor(ch, s) {
    const ss = setsOf(ch);
    for (const x of ss) if (x.id === s.setId) return x;
    return ss[0];
  }
  // TV별 세트: ch.devices[기기ID].sets 가 배열이면 그 TV는 고른 세트만 켜진 것으로 봄 (없으면 화면 공통 켜기/끄기를 따름)
  function deviceSets(ch, deviceId) {
    const d = ch && ch.devices && deviceId ? ch.devices[deviceId] : null;
    return d && Array.isArray(d.sets) ? d.sets : null;
  }
  function forDevice(ch, deviceId) {
    if (!ch) return ch;
    const pick = deviceSets(ch, deviceId);
    let out = pick ? Object.assign({}, ch, { sets: setsOf(ch).map((x) => Object.assign({}, x, { on: pick.indexOf(x.id) >= 0 })) }) : ch;
    // TV별 한 줄 문구: devices[기기ID].tk 가 배열이면 그 문구(id)만 켬
    const d = ch.devices && deviceId ? ch.devices[deviceId] : null;
    const tk = out.settings && out.settings.ticker;
    if (d && Array.isArray(d.tk) && tk && Array.isArray(tk.items)) {
      const items = tk.items.map((x) => Object.assign({}, x, { on: d.tk.indexOf(x.id) >= 0 }));
      out = Object.assign({}, out, { settings: Object.assign({}, out.settings, { ticker: Object.assign({}, tk, { items: items }) }) });
    }
    return out;
  }

  // 세트 순서 → 세트 안 슬라이드 순서
  function orderedSlides(ch) {
    const out = [];
    for (const st of setsOf(ch)) for (const s of (ch && ch.slides) || []) if (setFor(ch, s) === st) out.push(s);
    return out;
  }

  // 기간·요일·시간 검사 (슬라이드·세트 함께 씀). 지금 보여 줄 때면 null
  function schedStatus(sc, now) {
    if (!sc) return null;
    const today = ymd(now);
    if (sc.to && today > sc.to) return { code: 'ended', label: '기간 끝남' };
    if (sc.from && today < sc.from) return { code: 'waiting', label: `${Number(sc.from.slice(5, 7))}/${Number(sc.from.slice(8))}부터` };
    if (sc.days && sc.days.length && sc.days.length < 7 && sc.days.indexOf(now.getDay()) < 0) return { code: 'notToday', label: '오늘은 쉼' };
    if (!inTime(now, sc.start, sc.end)) return { code: 'notNow', label: `${sc.start || '00:00'}~${sc.end || '24:00'}` };
    return null;
  }
  function slideStatus(s, now = new Date(), ch = null) {
    if (s.enabled === false) return { code: 'off', label: '꺼 둠' };
    const set = ch ? setFor(ch, s) : null;
    if (set && set.on === false) return { code: 'setOff', label: '세트 꺼짐' };
    const ss = set ? schedStatus(set.schedule, now) : null; // 세트에 정한 기간·요일·시간
    if (ss) return { code: ss.code, label: '세트 ' + ss.label, bySet: true };
    return schedStatus(s.schedule, now) || { code: 'playing', label: '재생 중' };
  }
  const isPlayable = (s, now, ch) => slideStatus(s, now || new Date(), ch).code === 'playing';

  function scheduleText(sc) {
    if (!sc) return '';
    const parts = [];
    const md = (x) => `${Number(x.slice(5, 7))}/${Number(x.slice(8))}`;
    if (sc.from && sc.from === sc.to) parts.push(md(sc.from));
    else if (sc.from || sc.to) parts.push(`${sc.from ? md(sc.from) : ''}~${sc.to ? md(sc.to) : ''}`);
    if (sc.days && sc.days.length && sc.days.length < 7) {
      const d = sc.days.slice().sort();
      parts.push(d.join() === '1,2,3,4,5' ? '평일' : d.join() === '0,6' ? '주말' : d.map((x) => DAY[x]).join(''));
    }
    if (sc.start || sc.end) parts.push(`${sc.start || '00:00'}~${sc.end || '24:00'}`);
    return parts.join(' · ');
  }

  // 지금 TV가 꺼짐 시간인가
  function isSleeping(sl, now = new Date()) {
    if (!sl || !sl.enabled) return false;
    if (!(sl.days || []).includes(now.getDay())) return true;
    return !inTime(now, sl.on, sl.off);
  }

  function weatherInfo(code, isDay = 1) {
    const c = Number(code);
    if (c === 0) return { text: '맑음', icon: isDay ? 'sun' : 'moon' };
    if (c === 1 || c === 2) return { text: '구름 조금', icon: isDay ? 'sunCloud' : 'cloud' };
    if (c === 3) return { text: '흐림', icon: 'cloud' };
    if (c === 45 || c === 48) return { text: '안개', icon: 'fog' };
    if (c >= 51 && c <= 57) return { text: '이슬비', icon: 'rain' };
    if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return { text: '비', icon: 'rain' };
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return { text: '눈', icon: 'snow' };
    if (c >= 95) return { text: '뇌우', icon: 'storm' };
    return { text: '', icon: 'cloud' };
  }
  const WICON = {
    sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    sunCloud: '<path d="M8 3v1.5M3.5 8H2M4.6 4.6l1 1M12.4 4.6l-1 1"/><path d="M5.5 10.5a3.5 3.5 0 0 1 6.3-2.5"/><path d="M8 20h9.5a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.6 1.3A2.9 2.9 0 0 0 8 20z"/>',
    cloud: '<path d="M7 19h10.5a4 4 0 0 0 .5-8 6 6 0 0 0-11.6 1.6A3.3 3.3 0 0 0 7 19z"/>',
    fog: '<path d="M4 9h16M3 13h18M5 17h14"/>',
    rain: '<path d="M7 15h10.5a4 4 0 0 0 .5-8 6 6 0 0 0-11.6 1.6A3.3 3.3 0 0 0 7 15z"/><path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3"/>',
    snow: '<path d="M7 14h10.5a4 4 0 0 0 .5-8 6 6 0 0 0-11.6 1.6A3.3 3.3 0 0 0 7 14z"/><path d="M8 18h.01M12 20h.01M16 18h.01M10 22h.01M14 22h.01"/>',
    storm: '<path d="M7 15h10.5a4 4 0 0 0 .5-8 6 6 0 0 0-11.6 1.6A3.3 3.3 0 0 0 7 15z"/><path d="M12 15l-2 4h3l-2 4"/>',
  };
  const weatherSvg = (name) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${WICON[name] || WICON.cloud}</svg>`;

  // 한 줄 문구 목록: items [{text, on}]가 있으면 켜진 것만, 없으면 예전처럼 text의 줄들
  function tickerLines(tk) {
    if (tk && Array.isArray(tk.items)) return tk.items.filter((x) => x && x.on !== false && String(x.text || '').trim()).map((x) => String(x.text).trim());
    return String((tk && tk.text) || '').split('\n').map((x) => x.trim()).filter(Boolean);
  }

  // ---------- 글자 공지 슬라이드 ----------
  const TEXT_THEMES = [
    ['navy', '남색'], ['white', '하양'], ['sky', '하늘'], ['yellow', '노랑'], ['green', '초록'], ['red', '빨강(긴급)'],
  ];
  const escT = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // 1920×1080 크기의 글자 슬라이드 HTML (TV·관리 화면 함께 씀)
  // 글자 크기(%) → 기본 크기(em)에 곱함. 100이면 기본
  function sizeStyle(pct, base) {
    const k = Number(pct);
    return k && k !== 100 ? ' style="font-size:' + (base * Math.max(40, Math.min(200, k)) / 100).toFixed(2) + 'em"' : '';
  }
  function textSlideHtml(s) {
    const t = (s && s.text) || {};
    const theme = t.theme || 'navy', align = t.align === 'left' ? 'left' : 'center';
    const body = escT(t.body).replace(/\r?\n/g, '<br>');
    return '<div class="ts ts-' + theme + ' ts-' + align + '"><div class="ts-box">' +
      (t.tag ? '<span class="ts-tag">' + escT(t.tag) + '</span>' : '') +
      '<div class="ts-title"' + sizeStyle(t.titleSize, 7.5) + '>' + (escT(t.title).replace(/\r?\n/g, '<br>') || '&nbsp;') + '</div>' +
      (t.body ? '<div class="ts-body"' + sizeStyle(t.bodySize, 3.6) + '>' + body + '</div>' : '') + '</div></div>';
  }
  // 글이 길면 화면에 들어갈 때까지 글자를 줄임 (el: .ts 요소)
  function fitText(el) {
    if (!el) return;
    const box = el.querySelector('.ts-box');
    if (!box) return;
    let k = 1;
    el.style.fontSize = '';
    for (let i = 0; i < 12 && (box.offsetHeight > 900 || box.scrollWidth > 1700) && k > 0.45; i++) {
      k -= 0.06;
      el.style.fontSize = (16 * k).toFixed(1) + 'px';
    }
  }
  const hasMedia = (s) => !!(s && (s.key || s.type === 'text' || (s.type === 'youtube' && s.yt && s.yt.id)));

  // ---------- 유튜브 ----------
  // 주소에서 영상 번호(11자리)와 시작 시각(초)을 뽑음. 못 찾으면 null
  // 예: youtu.be/ID?t=90, youtube.com/watch?v=ID&t=1m30s, /shorts/ID, /embed/ID, /live/ID
  function parseYouTube(text) {
    const t = String(text || '').trim();
    if (/^[A-Za-z0-9_-]{11}$/.test(t)) return { id: t, start: 0 };
    let m = t.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/|v\/))([A-Za-z0-9_-]{11})/i);
    if (!m) return null;
    const id = m[1];
    let start = 0;
    const q = t.match(/[?&#](?:t|start)=([0-9hms]+)/i);
    if (q) {
      const v = q[1];
      if (/^\d+$/.test(v)) start = Number(v);
      else { const h = v.match(/(\d+)h/), mi = v.match(/(\d+)m/), se = v.match(/(\d+)s/); start = (h ? h[1] * 3600 : 0) + (mi ? mi[1] * 60 : 0) + (se ? Number(se[1]) : 0); }
    }
    return { id: id, start: start };
  }
  const ytThumb = (id) => 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg';
  // 초 ↔ '1:30' 글자
  function secText(n) { n = Math.max(0, Math.round(Number(n) || 0)); const h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), x = n % 60; return (h ? h + ':' + pad(m) : m) + ':' + pad(x); }
  function parseSec(v) {
    v = String(v || '').trim();
    if (!v) return 0;
    if (/^\d+$/.test(v)) return Number(v);
    const p = v.split(':').map(Number);
    if (p.some(isNaN)) return NaN;
    return p.reduce((a, x) => a * 60 + x, 0);
  }

  // TV ID: 이 TV의 고유 번호(길고 복잡함)를 사람이 읽기 쉬운 4글자로 줄임. 헷갈리는 글자(0·O·1·I·L) 뺌
  function shortId(id) {
    if (!id) return '';
    if (/^tv[A-Z0-9]{2,8}$/.test(id)) return id.slice(2); // 전용 주소(/코드/ID)로 연 TV는 주소에 든 ID 그대로
    const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    let h = 2166136261;
    for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul ? Math.imul(h, 16777619) : (h * 16777619) | 0; }
    h = h >>> 0;
    let out = '';
    for (let i = 0; i < 4; i++) { out += abc[h % abc.length]; h = Math.floor(h / abc.length); }
    return out;
  }

  function clockText(now, st) {
    let h = now.getHours();
    const m = pad(now.getMinutes()), s = pad(now.getSeconds());
    let ampm = '';
    if (!st.h24) { ampm = h < 12 ? '오전' : '오후'; h = h % 12 || 12; }
    const time = `${st.h24 ? pad(h) : h}:${m}${st.seconds ? ':' + s : ''}`;
    const date = `${now.getMonth() + 1}월 ${now.getDate()}일 (${DAY[now.getDay()]})`;
    return { ampm, time, date };
  }

  function hexA(hex, opacityPct) {
    const h = (hex || '#000000').replace('#', '');
    const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16) || 0;
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(100, opacityPct)) / 100})`;
  }

  g.Signage = { parseYouTube, ytThumb, secText, parseSec, TEXT_THEMES, textSlideHtml, fitText, hasMedia, schedStatus, shortId, tickerLines, APP_VERSION, DEFAULTS, setsOf, setFor, orderedSlides, deviceSets, forDevice, POSITIONS, CITIES, DAY, merge, settingsOf, slideStatus, isPlayable, scheduleText, isSleeping, weatherInfo, weatherSvg, clockText, hexA, ymd, hm, pad };
})(window);
