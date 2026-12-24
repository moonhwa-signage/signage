// 자동으로 만든 파일입니다. 고칠 때는 src-tv/shared.js를 고친 뒤 npm run build:tv
var __defProp = Object.defineProperty;
var __getOwnPropSymbols = Object.getOwnPropertySymbols;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __propIsEnum = Object.prototype.propertyIsEnumerable;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __spreadValues = (a, b) => {
  for (var prop in b || (b = {}))
    if (__hasOwnProp.call(b, prop))
      __defNormalProp(a, prop, b[prop]);
  if (__getOwnPropSymbols)
    for (var prop of __getOwnPropSymbols(b)) {
      if (__propIsEnum.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    }
  return a;
};
(function(g) {
  const APP_VERSION = "1.9.9";
  const DEFAULTS = {
    interval: 10,
    // 사진 한 장 보여 주는 시간(초)
    transition: "fade",
    // fade | slide | zoom | none
    transitionSec: 1,
    fit: "contain",
    // contain(전체 보이기) | cover(꽉 채우기)
    fitBg: "blur",
    // 전체 보이기일 때 남는 여백: blur | color
    bgColor: "#000000",
    shuffle: false,
    margin: 3,
    // 화면 가장자리 여백(%) — TV가 가장자리를 자르면 늘리기
    tvTag: true,
    // 왼쪽 위에 TV 이름·화면 코드를 작게 보이기
    video: { sound: false, volume: 70 },
    clock: { show: true, pos: "tr", size: 72, h24: false, seconds: false, date: true, color: "#ffffff", box: true, boxOpacity: 40 },
    weather: { show: false, pos: "tr", size: 40, place: "\uB300\uC804", lat: 36.3504, lon: 127.3845, color: "#ffffff", box: true, boxOpacity: 40, minmax: true },
    ticker: { show: false, text: "", mode: "scroll", pos: "bottom", align: "center", speed: 3, size: 46, color: "#ffffff", bg: "#16325c", bgOpacity: 85 },
    logo: { show: false, key: null, w: 0, h: 0, pos: "tl", size: 240, opacity: 100 },
    sleep: { enabled: false, days: [1, 2, 3, 4, 5], on: "07:30", off: "18:30", mode: "black", imageKey: null, clock: true }
  };
  const POSITIONS = [
    ["tl", "\uC67C\uCABD \uC704"],
    ["tc", "\uAC00\uC6B4\uB370 \uC704"],
    ["tr", "\uC624\uB978\uCABD \uC704"],
    ["ml", "\uC67C\uCABD \uAC00\uC6B4\uB370"],
    ["mc", "\uC815\uAC00\uC6B4\uB370"],
    ["mr", "\uC624\uB978\uCABD \uAC00\uC6B4\uB370"],
    ["bl", "\uC67C\uCABD \uC544\uB798"],
    ["bc", "\uAC00\uC6B4\uB370 \uC544\uB798"],
    ["br", "\uC624\uB978\uCABD \uC544\uB798"]
  ];
  const CITIES = [
    ["\uB300\uC804", 36.3504, 127.3845],
    ["\uC138\uC885", 36.4801, 127.289],
    ["\uC11C\uC6B8", 37.5665, 126.978],
    ["\uC778\uCC9C", 37.4563, 126.7052],
    ["\uC218\uC6D0", 37.2636, 127.0286],
    ["\uCCAD\uC8FC", 36.6424, 127.489],
    ["\uCC9C\uC548", 36.8151, 127.1139],
    ["\uACF5\uC8FC", 36.4465, 127.119],
    ["\uB17C\uC0B0", 36.1872, 127.0987],
    ["\uB300\uAD6C", 35.8714, 128.6014],
    ["\uBD80\uC0B0", 35.1796, 129.0756],
    ["\uC6B8\uC0B0", 35.5384, 129.3114],
    ["\uAD11\uC8FC", 35.1595, 126.8526],
    ["\uC804\uC8FC", 35.8242, 127.148],
    ["\uAC15\uB989", 37.7519, 128.8761],
    ["\uCD98\uCC9C", 37.8813, 127.7298],
    ["\uC81C\uC8FC", 33.4996, 126.5312]
  ];
  const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
  function merge(base, over) {
    const out = Array.isArray(base) ? base.slice() : __spreadValues({}, base);
    if (!isObj(over)) return out;
    for (const k of Object.keys(over)) {
      if (isObj(base[k]) && isObj(over[k])) out[k] = merge(base[k], over[k]);
      else if (over[k] !== void 0) out[k] = over[k];
    }
    return out;
  }
  const settingsOf = (ch) => merge(DEFAULTS, (ch == null ? void 0 : ch.settings) || {});
  const pad = (n) => (n < 10 ? "0" : "") + n;
  const ymd = (d) => "".concat(d.getFullYear(), "-").concat(pad(d.getMonth() + 1), "-").concat(pad(d.getDate()));
  const hm = (d) => "".concat(pad(d.getHours()), ":").concat(pad(d.getMinutes()));
  const DAY = ["\uC77C", "\uC6D4", "\uD654", "\uC218", "\uBAA9", "\uAE08", "\uD1A0"];
  function inTime(now, start, end) {
    if (!start && !end) return true;
    const t = hm(now), s = start || "00:00", e = end || "24:00";
    return s <= e ? t >= s && t < e : t >= s || t < e;
  }
  const DEFAULT_SETS = [{ id: "", name: "\uAE30\uBCF8", on: true }];
  const setsOf = (ch) => ch && ch.sets && ch.sets.length ? ch.sets : DEFAULT_SETS;
  function setFor(ch, s) {
    const ss = setsOf(ch);
    for (const x of ss) if (x.id === s.setId) return x;
    return ss[0];
  }
  function deviceSets(ch, deviceId) {
    const d = ch && ch.devices && deviceId ? ch.devices[deviceId] : null;
    return d && Array.isArray(d.sets) ? d.sets : null;
  }
  function forDevice(ch, deviceId) {
    if (!ch) return ch;
    const pick = deviceSets(ch, deviceId);
    let out = pick ? Object.assign({}, ch, { sets: setsOf(ch).map((x) => Object.assign({}, x, { on: pick.indexOf(x.id) >= 0 })) }) : ch;
    const d = ch.devices && deviceId ? ch.devices[deviceId] : null;
    const tk = out.settings && out.settings.ticker;
    if (d && Array.isArray(d.tk) && tk && Array.isArray(tk.items)) {
      const items = tk.items.map((x) => Object.assign({}, x, { on: d.tk.indexOf(x.id) >= 0 }));
      out = Object.assign({}, out, { settings: Object.assign({}, out.settings, { ticker: Object.assign({}, tk, { items }) }) });
    }
    return out;
  }
  function orderedSlides(ch) {
    const out = [];
    for (const st of setsOf(ch)) for (const s of ch && ch.slides || []) if (setFor(ch, s) === st) out.push(s);
    return out;
  }
  function schedStatus(sc, now) {
    if (!sc) return null;
    const today = ymd(now);
    if (sc.to && today > sc.to) return { code: "ended", label: "\uAE30\uAC04 \uB05D\uB0A8" };
    if (sc.from && today < sc.from) return { code: "waiting", label: "".concat(Number(sc.from.slice(5, 7)), "/").concat(Number(sc.from.slice(8)), "\uBD80\uD130") };
    if (sc.days && sc.days.length && sc.days.length < 7 && sc.days.indexOf(now.getDay()) < 0) return { code: "notToday", label: "\uC624\uB298\uC740 \uC27C" };
    if (!inTime(now, sc.start, sc.end)) return { code: "notNow", label: "".concat(sc.start || "00:00", "~").concat(sc.end || "24:00") };
    return null;
  }
  function slideStatus(s, now = /* @__PURE__ */ new Date(), ch = null) {
    if (s.enabled === false) return { code: "off", label: "\uAEBC \uB460" };
    const set = ch ? setFor(ch, s) : null;
    if (set && set.on === false) return { code: "setOff", label: "\uC138\uD2B8 \uAEBC\uC9D0" };
    const ss = set ? schedStatus(set.schedule, now) : null;
    if (ss) return { code: ss.code, label: "\uC138\uD2B8 " + ss.label, bySet: true };
    return schedStatus(s.schedule, now) || { code: "playing", label: "\uC7AC\uC0DD \uC911" };
  }
  const isPlayable = (s, now, ch) => slideStatus(s, now || /* @__PURE__ */ new Date(), ch).code === "playing";
  function scheduleText(sc) {
    if (!sc) return "";
    const parts = [];
    const md = (x) => "".concat(Number(x.slice(5, 7)), "/").concat(Number(x.slice(8)));
    if (sc.from && sc.from === sc.to) parts.push(md(sc.from));
    else if (sc.from || sc.to) parts.push("".concat(sc.from ? md(sc.from) : "", "~").concat(sc.to ? md(sc.to) : ""));
    if (sc.days && sc.days.length && sc.days.length < 7) {
      const d = sc.days.slice().sort();
      parts.push(d.join() === "1,2,3,4,5" ? "\uD3C9\uC77C" : d.join() === "0,6" ? "\uC8FC\uB9D0" : d.map((x) => DAY[x]).join(""));
    }
    if (sc.start || sc.end) parts.push("".concat(sc.start || "00:00", "~").concat(sc.end || "24:00"));
    return parts.join(" \xB7 ");
  }
  function isSleeping(sl, now = /* @__PURE__ */ new Date()) {
    if (!sl || !sl.enabled) return false;
    if (!(sl.days || []).includes(now.getDay())) return true;
    return !inTime(now, sl.on, sl.off);
  }
  function weatherInfo(code, isDay = 1) {
    const c = Number(code);
    if (c === 0) return { text: "\uB9D1\uC74C", icon: isDay ? "sun" : "moon" };
    if (c === 1 || c === 2) return { text: "\uAD6C\uB984 \uC870\uAE08", icon: isDay ? "sunCloud" : "cloud" };
    if (c === 3) return { text: "\uD750\uB9BC", icon: "cloud" };
    if (c === 45 || c === 48) return { text: "\uC548\uAC1C", icon: "fog" };
    if (c >= 51 && c <= 57) return { text: "\uC774\uC2AC\uBE44", icon: "rain" };
    if (c >= 61 && c <= 67 || c >= 80 && c <= 82) return { text: "\uBE44", icon: "rain" };
    if (c >= 71 && c <= 77 || c === 85 || c === 86) return { text: "\uB208", icon: "snow" };
    if (c >= 95) return { text: "\uB1CC\uC6B0", icon: "storm" };
    return { text: "", icon: "cloud" };
  }
  const WICON = {
    sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    sunCloud: '<path d="M8 3v1.5M3.5 8H2M4.6 4.6l1 1M12.4 4.6l-1 1"/><path d="M5.5 10.5a3.5 3.5 0 0 1 6.3-2.5"/><path d="M8 20h9.5a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.6 1.3A2.9 2.9 0 0 0 8 20z"/>',
    cloud: '<path d="M7 19h10.5a4 4 0 0 0 .5-8 6 6 0 0 0-11.6 1.6A3.3 3.3 0 0 0 7 19z"/>',
    fog: '<path d="M4 9h16M3 13h18M5 17h14"/>',
    rain: '<path d="M7 15h10.5a4 4 0 0 0 .5-8 6 6 0 0 0-11.6 1.6A3.3 3.3 0 0 0 7 15z"/><path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3"/>',
    snow: '<path d="M7 14h10.5a4 4 0 0 0 .5-8 6 6 0 0 0-11.6 1.6A3.3 3.3 0 0 0 7 14z"/><path d="M8 18h.01M12 20h.01M16 18h.01M10 22h.01M14 22h.01"/>',
    storm: '<path d="M7 15h10.5a4 4 0 0 0 .5-8 6 6 0 0 0-11.6 1.6A3.3 3.3 0 0 0 7 15z"/><path d="M12 15l-2 4h3l-2 4"/>'
  };
  const weatherSvg = (name) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'.concat(WICON[name] || WICON.cloud, "</svg>");
  function tickerLines(tk) {
    if (tk && Array.isArray(tk.items)) return tk.items.filter((x) => x && x.on !== false && String(x.text || "").trim()).map((x) => String(x.text).trim());
    return String(tk && tk.text || "").split("\n").map((x) => x.trim()).filter(Boolean);
  }
  const TEXT_THEMES = [
    ["navy", "\uB0A8\uC0C9"],
    ["white", "\uD558\uC591"],
    ["sky", "\uD558\uB298"],
    ["yellow", "\uB178\uB791"],
    ["green", "\uCD08\uB85D"],
    ["red", "\uBE68\uAC15(\uAE34\uAE09)"]
  ];
  const escT = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  function sizeStyle(pct, base) {
    const k = Number(pct);
    return k && k !== 100 ? ' style="font-size:' + (base * Math.max(40, Math.min(200, k)) / 100).toFixed(2) + 'em"' : "";
  }
  function textSlideHtml(s) {
    const t = s && s.text || {};
    const theme = t.theme || "navy", align = t.align === "left" ? "left" : "center";
    const body = escT(t.body).replace(/\r?\n/g, "<br>");
    return '<div class="ts ts-' + theme + " ts-" + align + '"><div class="ts-box">' + (t.tag ? '<span class="ts-tag">' + escT(t.tag) + "</span>" : "") + '<div class="ts-title"' + sizeStyle(t.titleSize, 7.5) + ">" + (escT(t.title).replace(/\r?\n/g, "<br>") || "&nbsp;") + "</div>" + (t.body ? '<div class="ts-body"' + sizeStyle(t.bodySize, 3.6) + ">" + body + "</div>" : "") + "</div></div>";
  }
  function fitText(el) {
    if (!el) return;
    const box = el.querySelector(".ts-box");
    if (!box) return;
    let k = 1;
    el.style.fontSize = "";
    for (let i = 0; i < 12 && (box.offsetHeight > 900 || box.scrollWidth > 1700) && k > 0.45; i++) {
      k -= 0.06;
      el.style.fontSize = (16 * k).toFixed(1) + "px";
    }
  }
  const hasMedia = (s) => !!(s && (s.key || s.type === "text" || s.type === "youtube" && s.yt && s.yt.id));
  function parseYouTube(text) {
    const t = String(text || "").trim();
    if (/^[A-Za-z0-9_-]{11}$/.test(t)) return { id: t, start: 0 };
    let m = t.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/|v\/))([A-Za-z0-9_-]{11})/i);
    if (!m) return null;
    const id = m[1];
    let start = 0;
    const q = t.match(/[?&#](?:t|start)=([0-9hms]+)/i);
    if (q) {
      const v = q[1];
      if (/^\d+$/.test(v)) start = Number(v);
      else {
        const h = v.match(/(\d+)h/), mi = v.match(/(\d+)m/), se = v.match(/(\d+)s/);
        start = (h ? h[1] * 3600 : 0) + (mi ? mi[1] * 60 : 0) + (se ? Number(se[1]) : 0);
      }
    }
    return { id, start };
  }
  const ytThumb = (id) => "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg";
  function secText(n) {
    n = Math.max(0, Math.round(Number(n) || 0));
    const h = Math.floor(n / 3600), m = Math.floor(n % 3600 / 60), x = n % 60;
    return (h ? h + ":" + pad(m) : m) + ":" + pad(x);
  }
  function parseSec(v) {
    v = String(v || "").trim();
    if (!v) return 0;
    if (/^\d+$/.test(v)) return Number(v);
    const p = v.split(":").map(Number);
    if (p.some(isNaN)) return NaN;
    return p.reduce((a, x) => a * 60 + x, 0);
  }
  function shortId(id) {
    if (!id) return "";
    if (/^tv[A-Z0-9]{2,8}$/.test(id)) return id.slice(2);
    const abc = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    let h = 2166136261;
    for (let i = 0; i < id.length; i++) {
      h ^= id.charCodeAt(i);
      h = Math.imul ? Math.imul(h, 16777619) : h * 16777619 | 0;
    }
    h = h >>> 0;
    let out = "";
    for (let i = 0; i < 4; i++) {
      out += abc[h % abc.length];
      h = Math.floor(h / abc.length);
    }
    return out;
  }
  function clockText(now, st) {
    let h = now.getHours();
    const m = pad(now.getMinutes()), s = pad(now.getSeconds());
    let ampm = "";
    if (!st.h24) {
      ampm = h < 12 ? "\uC624\uC804" : "\uC624\uD6C4";
      h = h % 12 || 12;
    }
    const time = "".concat(st.h24 ? pad(h) : h, ":").concat(m).concat(st.seconds ? ":" + s : "");
    const date = "".concat(now.getMonth() + 1, "\uC6D4 ").concat(now.getDate(), "\uC77C (").concat(DAY[now.getDay()], ")");
    return { ampm, time, date };
  }
  function hexA(hex, opacityPct) {
    const h = (hex || "#000000").replace("#", "");
    const n = parseInt(h.length === 3 ? h.replace(/./g, "$&$&") : h, 16) || 0;
    return "rgba(".concat(n >> 16 & 255, ",").concat(n >> 8 & 255, ",").concat(n & 255, ",").concat(Math.max(0, Math.min(100, opacityPct)) / 100, ")");
  }
  g.Signage = { parseYouTube, ytThumb, secText, parseSec, TEXT_THEMES, textSlideHtml, fitText, hasMedia, schedStatus, shortId, tickerLines, APP_VERSION, DEFAULTS, setsOf, setFor, orderedSlides, deviceSets, forDevice, POSITIONS, CITIES, DAY, merge, settingsOf, slideStatus, isPlayable, scheduleText, isSleeping, weatherInfo, weatherSvg, clockText, hexA, ymd, hm, pad };
})(window);
