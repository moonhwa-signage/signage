// 자동으로 만든 파일입니다. 고칠 때는 src-tv/tv.js를 고친 뒤 npm run build:tv
var __async = (__this, __arguments, generator) => {
  return new Promise((resolve, reject) => {
    var fulfilled = (value) => {
      try {
        step(generator.next(value));
      } catch (e) {
        reject(e);
      }
    };
    var rejected = (value) => {
      try {
        step(generator.throw(value));
      } catch (e) {
        reject(e);
      }
    };
    var step = (x) => x.done ? resolve(x.value) : Promise.resolve(x.value).then(fulfilled, rejected);
    step((generator = generator.apply(__this, __arguments)).next());
  });
};
const PRESS = "onpointerdown" in window ? "pointerdown" : "ontouchstart" in window ? "touchstart" : "mousedown";
const MOVE = "onpointermove" in window ? "pointermove" : "mousemove";
(() => {
  const S = window.Signage;
  const $ = (s) => document.querySelector(s);
  const qs = new URLSearchParams(location.search);
  const PREVIEW = qs.get("preview") === "1";
  const W = 1920, H = 1080;
  const POLL_MS = 30 * 1e3, PING_MS = 30 * 60 * 1e3;
  const MEDIA_CACHE = "signage-media-v1";
  let code = (qs.get("c") || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!PREVIEW) {
    try {
      if (code) localStorage.setItem("sg-code", code);
      else code = localStorage.getItem("sg-code") || "";
    } catch (e) {
    }
  }
  let channel = null, st = S.settingsOf(null), etag = null, serverAppVersion = null;
  let current = null;
  let advanceTimer = null, safetyTimer = null, retryTimer = null;
  let shuffleQueue = [];
  let audioUnlocked = false;
  let sleeping = false;
  let forcedSleepPreview = false;
  const startedAt = Date.now();
  const blobUrls = /* @__PURE__ */ new Map();
  const stage = $("#stage");
  function fit() {
    const vw = innerWidth, vh = innerHeight;
    const s = Math.min(vw / W, vh / H);
    stage.style.transform = "scale(".concat(s, ")");
    stage.style.left = (vw - W * s) / 2 + "px";
    stage.style.top = (vh - H * s) / 2 + "px";
  }
  addEventListener("resize", fit);
  fit();
  const netUrl = (key) => /^(\/|blob:|data:|https?:)/.test(key) ? key : "/media/" + key;
  function mediaUrl(key) {
    return __async(this, null, function* () {
      if (!key) return "";
      if (blobUrls.has(key)) return blobUrls.get(key);
      if (PREVIEW || !("caches" in window)) return netUrl(key);
      try {
        const c = yield caches.open(MEDIA_CACHE);
        const r = yield c.match(netUrl(key));
        if (r) {
          const u = URL.createObjectURL(yield r.blob());
          blobUrls.set(key, u);
          return u;
        }
      } catch (e) {
      }
      return netUrl(key);
    });
  }
  let prefetching = false;
  function prefetchAll() {
    return __async(this, null, function* () {
      var _a;
      if (PREVIEW || prefetching || !("caches" in window) || !channel) return;
      prefetching = true;
      try {
        const keys = neededKeys();
        const c = yield caches.open(MEDIA_CACHE);
        for (const key of keys) {
          if (yield c.match(netUrl(key))) continue;
          try {
            const r = yield fetch(netUrl(key), { cache: "no-store" });
            if (r.ok && r.status === 200) yield c.put(netUrl(key), r);
          } catch (e) {
            break;
          }
        }
        for (const req of yield c.keys()) {
          const key = decodeURIComponent(new URL(req.url).pathname.slice(7));
          if (!keys.has(key)) {
            yield c.delete(req);
            if (blobUrls.has(key) && ((_a = current == null ? void 0 : current.slide) == null ? void 0 : _a.key) !== key) {
              URL.revokeObjectURL(blobUrls.get(key));
              blobUrls.delete(key);
            }
          }
        }
      } finally {
        prefetching = false;
      }
    });
  }
  function neededKeys() {
    const keys = /* @__PURE__ */ new Set();
    for (const s of (channel == null ? void 0 : channel.slides) || []) if (s.key && s.enabled !== false) {
      const stt = S.slideStatus(s, /* @__PURE__ */ new Date(), channel).code;
      if (stt !== "ended") keys.add(s.key);
    }
    if (st.logo.show && st.logo.key) keys.add(st.logo.key);
    if (st.sleep.enabled && st.sleep.mode === "image" && st.sleep.imageKey) keys.add(st.sleep.imageKey);
    return keys;
  }
  function apply(ch) {
    channel = PREVIEW ? ch : S.forDevice(ch, deviceId());
    st = S.settingsOf(channel);
    stage.style.setProperty("--bg", st.bgColor);
    stage.style.setProperty("--t", (st.transition === "none" ? 0 : st.transitionSec) + "s");
    stage.style.setProperty("--mx", W * st.margin / 100 + "px");
    stage.style.setProperty("--my", H * st.margin / 100 + "px");
    stage.className = "tr-" + st.transition;
    renderTicker();
    renderCorners();
    renderTag();
    renderFlash();
    checkSleep();
    if (!sleeping) {
      if (!current) next();
      else if (!(channel.slides || []).some((s) => s.id === current.slide.id && S.isPlayable(s, /* @__PURE__ */ new Date(), channel))) next();
      else refreshCurrentLook();
    }
    prefetchAll();
  }
  function refreshCurrentLook() {
    if (!current) return;
    const s = (channel.slides || []).find((x) => x.id === current.slide.id) || current.slide;
    current.slide = s;
    const fitMode = s.fit || st.fit;
    current.layer.querySelectorAll(".media").forEach((m) => {
      m.className = "media fit-" + fitMode;
    });
    const bg = current.layer.querySelector(".blurbg");
    if (bg) bg.style.display = fitMode === "contain" && st.fitBg === "blur" ? "" : "none";
    if (current.video) setSound(current.video, s);
  }
  function playable() {
    const now = /* @__PURE__ */ new Date();
    return S.orderedSlides(channel).filter((s) => S.hasMedia(s) && S.isPlayable(s, now, channel));
  }
  let lastTried = null;
  function pickNext() {
    const list = playable();
    if (!list.length) return null;
    if (st.shuffle && list.length > 2) {
      shuffleQueue = shuffleQueue.filter((id2) => list.some((s) => s.id === id2));
      if (!shuffleQueue.length) {
        shuffleQueue = list.map((s) => s.id).sort(() => Math.random() - 0.5);
        if (current && shuffleQueue[0] === current.slide.id) shuffleQueue.push(shuffleQueue.shift());
      }
      const id = shuffleQueue.shift();
      return list.find((s) => s.id === id);
    }
    const ref = lastTried || current && current.slide.id;
    if (!ref) return list[0];
    const all = S.orderedSlides(channel);
    const pos = all.findIndex((s) => s.id === ref);
    for (let i = 1; i <= all.length; i++) {
      const s = all[(Math.max(pos, -1) + i + all.length) % all.length];
      if (list.includes(s)) return s;
    }
    return list[0];
  }
  function clearTimers() {
    clearTimeout(advanceTimer);
    clearTimeout(safetyTimer);
    clearTimeout(retryTimer);
  }
  function next() {
    return __async(this, null, function* () {
      clearTimers();
      if (sleeping) return;
      if (!PREVIEW && serverAppVersion && serverAppVersion !== S.APP_VERSION && navigator.onLine) {
        location.reload();
        return;
      }
      if (!PREVIEW && (/* @__PURE__ */ new Date()).getHours() === 3 && Date.now() - startedAt > 3 * 36e5 && navigator.onLine) {
        location.reload();
        return;
      }
      const s = pickNext();
      $("#empty").hidden = !!s || !channel;
      if (!s) {
        if (current) {
          hideLayer(current.layer);
          current = null;
        }
        retryTimer = setTimeout(next, 15e3);
        return;
      }
      lastTried = s.id;
      if (current && current.slide.id === s.id) {
        if (current.video) {
          current.video.currentTime = 0;
          current.video.play().catch(() => {
          });
          armVideo(current.video, s);
        } else advanceTimer = setTimeout(next, (s.seconds || st.interval) * 1e3);
        return;
      }
      yield show(s);
    });
  }
  const layers = [$("#layerA"), $("#layerB")];
  function freeLayer(layer) {
    if (layer._yt) {
      try {
        layer._yt.destroy();
      } catch (e) {
      }
      layer._yt = null;
    }
    layer.querySelectorAll("video").forEach((v) => {
      v.pause();
      v.removeAttribute("src");
      v.load();
    });
    layer.innerHTML = "";
    layer.className = "layer";
  }
  function hideLayer(layer) {
    layer.classList.remove("show");
    setTimeout(() => freeLayer(layer), 50);
  }
  function show(s) {
    return __async(this, null, function* () {
      const layer = (current == null ? void 0 : current.layer) === layers[0] ? layers[1] : layers[0];
      const old = current;
      freeLayer(layer);
      const url = s.type === "text" || s.type === "youtube" ? "" : yield mediaUrl(s.key);
      const fitMode = s.fit || st.fit;
      let el, video = null;
      let yt = null;
      if (s.type !== "text" && s.type !== "youtube" && fitMode === "contain" && st.fitBg === "blur") {
        const bgUrl = s.type === "video" ? s.thumbKey ? yield mediaUrl(s.thumbKey) : "" : url;
        if (bgUrl) {
          const bg = new Image();
          bg.className = "blurbg";
          bg.src = bgUrl;
          bg.alt = "";
          layer.appendChild(bg);
        }
      }
      if (s.type === "youtube") {
        if (navigator.onLine === false) {
          advanceTimer = setTimeout(next, 1500);
          return;
        }
        const box = document.createElement("div");
        box.className = "media yt";
        const holder = document.createElement("div");
        box.appendChild(holder);
        layer.appendChild(box);
        el = box;
        yt = yield makeYT(holder, layer, s);
        if (!yt) {
          console.warn("\uC720\uD29C\uBE0C \uC7AC\uC0DD \uC2E4\uD328", s.name);
          freeLayer(layer);
          advanceTimer = setTimeout(next, 1500);
          return;
        }
        startYT(yt, s);
      } else if (s.type === "text") {
        const box = document.createElement("div");
        box.className = "media";
        box.innerHTML = S.textSlideHtml(s);
        layer.appendChild(box);
        el = box;
        S.fitText(box.firstChild);
      } else if (s.type === "video") {
        video = document.createElement("video");
        video.className = "media fit-" + fitMode;
        video.playsInline = true;
        video.preload = "auto";
        video.setAttribute("playsinline", "");
        video.setAttribute("webkit-playsinline", "");
        setSound(video, s);
        video.src = url;
        el = video;
        layer.appendChild(video);
        const ok = yield waitFor(video, "canplay", 15e3);
        if (!ok) {
          console.warn("\uC601\uC0C1 \uC900\uBE44 \uC2E4\uD328", s.name);
          freeLayer(layer);
          advanceTimer = setTimeout(next, 1e3);
          return;
        }
        yield playVideo(video, s);
      } else {
        el = new Image();
        el.className = "media fit-" + fitMode;
        el.alt = "";
        el.decoding = "async";
        el.src = url;
        layer.appendChild(el);
        const ok = yield waitFor(el, "load", 15e3);
        if (!ok) {
          console.warn("\uC0AC\uC9C4 \uBD88\uB7EC\uC624\uAE30 \uC2E4\uD328", s.name);
          freeLayer(layer);
          advanceTimer = setTimeout(next, 1e3);
          return;
        }
        try {
          yield el.decode();
        } catch (e) {
        }
      }
      if (sleeping) {
        freeLayer(layer);
        return;
      }
      layer.classList.add("enter", "top");
      if (old) old.layer.classList.remove("top");
      void layer.offsetWidth;
      layer.classList.remove("enter");
      layer.classList.add("show");
      if (old) {
        if (st.transition === "slide") old.layer.classList.add("leave");
        old.layer.classList.remove("show");
        const t = st.transition === "none" ? 0 : st.transitionSec * 1e3 + 100;
        setTimeout(() => {
          if ((current == null ? void 0 : current.layer) !== old.layer) freeLayer(old.layer);
        }, t);
      }
      current = { slide: s, layer, el, video };
      $("#empty").hidden = true;
      if (video) armVideo(video, s);
      else if (yt) armYT(yt, s, layer);
      else advanceTimer = setTimeout(next, Math.max(2, s.seconds || st.interval) * 1e3);
    });
  }
  function armVideo(video, s) {
    clearTimeout(safetyTimer);
    video.onended = () => next();
    video.onerror = () => {
      clearTimers();
      advanceTimer = setTimeout(next, 1e3);
    };
    const d = isFinite(video.duration) && video.duration > 0 ? video.duration : s.dur || 600;
    safetyTimer = setTimeout(next, (d + 15) * 1e3);
  }
  function wantsSound(s) {
    var _a;
    return !PREVIEW && ((_a = s.sound) != null ? _a : st.video.sound) === true;
  }
  let ytApi = null;
  function loadYT() {
    if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
    if (ytApi) return ytApi;
    ytApi = new Promise((res, rej) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (prev) prev();
        res(window.YT);
      };
      const sc = document.createElement("script");
      sc.src = "https://www.youtube.com/iframe_api";
      sc.async = true;
      sc.onerror = () => {
        ytApi = null;
        rej(new Error("\uC720\uD29C\uBE0C\uC5D0 \uC5F0\uACB0\uD558\uC9C0 \uBABB\uD568"));
      };
      document.head.appendChild(sc);
      setTimeout(() => {
        if (!(window.YT && window.YT.Player)) {
          ytApi = null;
          rej(new Error("\uC720\uD29C\uBE0C \uC5F0\uACB0 \uC2DC\uAC04 \uCD08\uACFC"));
        }
      }, 15e3);
    });
    return ytApi;
  }
  function makeYT(holder, layer, s) {
    return __async(this, null, function* () {
      let YT;
      try {
        YT = yield loadYT();
      } catch (e) {
        console.warn(e.message);
        return null;
      }
      return new Promise((resolve) => {
        let done = false;
        const fin = (v) => {
          if (!done) {
            done = true;
            resolve(v);
          }
        };
        const y = s.yt || {};
        const pv = { autoplay: 1, mute: 1, controls: 0, rel: 0, playsinline: 1, modestbranding: 1, iv_load_policy: 3, disablekb: 1, fs: 0 };
        if (y.start) pv.start = y.start;
        if (y.end) pv.end = y.end;
        let player;
        try {
          player = new YT.Player(holder, {
            host: "https://www.youtube-nocookie.com",
            videoId: y.id,
            width: "100%",
            height: "100%",
            playerVars: pv,
            events: {
              onReady: () => fin(player),
              onError: (e) => {
                console.warn("\uC720\uD29C\uBE0C \uC624\uB958", e.data);
                if (!done) fin(null);
                else if (current && current.layer === layer) {
                  clearTimers();
                  advanceTimer = setTimeout(next, 1e3);
                }
              },
              onStateChange: (e) => {
                if (e.data === 0 && current && current.layer === layer) next();
              }
              // 0 = 끝남
            }
          });
        } catch (e) {
          fin(null);
          return;
        }
        layer._yt = player;
        setTimeout(() => fin(null), 15e3);
      });
    });
  }
  function startYT(p, s) {
    var _a;
    try {
      if (wantsSound(s) && audioUnlocked) {
        p.unMute();
        p.setVolume(Math.max(0, Math.min(100, (_a = st.video.volume) != null ? _a : 70)));
      } else if (wantsSound(s)) hint("\uC18C\uB9AC\uB97C \uCF1C\uB824\uBA74 \uD654\uBA74\uC744 \uD55C \uBC88 \uB20C\uB7EC \uC8FC\uC138\uC694", 1e4);
      p.playVideo();
    } catch (e) {
    }
  }
  function armYT(p, s, layer) {
    clearTimeout(safetyTimer);
    if (s.seconds) {
      advanceTimer = setTimeout(next, Math.max(5, s.seconds) * 1e3);
      return;
    }
    let d = 0;
    try {
      d = p.getDuration() || 0;
    } catch (e) {
    }
    const y = s.yt || {};
    const len = d ? (y.end || d) - (y.start || 0) : 0;
    safetyTimer = setTimeout(next, ((len > 0 ? len : 900) + 20) * 1e3);
    setTimeout(() => {
      if (!current || current.layer !== layer) return;
      let stt = -1;
      try {
        stt = p.getPlayerState();
      } catch (e) {
      }
      if (stt === 1 || stt === 3 || stt === 0) return;
      try {
        p.mute();
        p.playVideo();
      } catch (e) {
      }
      setTimeout(() => {
        if (!current || current.layer !== layer) return;
        let s2 = -1;
        try {
          s2 = p.getPlayerState();
        } catch (e) {
        }
        if (s2 !== 1 && s2 !== 3 && s2 !== 0) {
          clearTimers();
          next();
        }
      }, 6e3);
    }, 5e3);
  }
  function setSound(video, s) {
    var _a;
    const want = wantsSound(s);
    video.volume = Math.max(0, Math.min(1, ((_a = st.video.volume) != null ? _a : 70) / 100));
    video.muted = !(want && audioUnlocked);
    video.dataset.wantSound = want ? "1" : "";
  }
  function playVideo(video, s) {
    return __async(this, null, function* () {
      const want = wantsSound(s);
      if (want && !audioUnlocked) {
        video.muted = false;
        try {
          yield video.play();
          audioUnlocked = true;
          return;
        } catch (e) {
          video.muted = true;
          hint("\uC18C\uB9AC\uB97C \uCF1C\uB824\uBA74 \uD654\uBA74\uC744 \uD55C \uBC88 \uB20C\uB7EC \uC8FC\uC138\uC694", 1e4);
        }
      }
      try {
        yield video.play();
      } catch (e) {
        console.warn("\uC7AC\uC0DD \uC2E4\uD328", e);
      }
    });
  }
  function waitFor(el, ev, ms) {
    return new Promise((res) => {
      if (ev === "load" && el.complete && el.naturalWidth) return res(true);
      if (ev === "canplay" && el.readyState >= 3) return res(true);
      const t = setTimeout(() => done(false), ms);
      const done = (v) => {
        clearTimeout(t);
        el.removeEventListener(ev, ok);
        el.removeEventListener("error", bad);
        res(v);
      };
      const ok = () => done(true), bad = () => done(false);
      el.addEventListener(ev, ok);
      el.addEventListener("error", bad);
    });
  }
  let clockEls = [], weatherEl = null, weatherData = null, weatherKey = "";
  function renderCorners() {
    return __async(this, null, function* () {
      const box = $("#corners");
      box.innerHTML = "";
      const corners = {};
      const corner = (pos) => {
        if (!corners[pos]) {
          const d = document.createElement("div");
          d.className = "corner";
          d.dataset.pos = pos;
          if (st.ticker.show && S.tickerLines(st.ticker).length) {
            if (st.ticker.pos === "top" && pos[0] === "t") d.classList.add("under-ticker");
            if (st.ticker.pos === "bottom" && pos[0] === "b") d.classList.add("over-ticker");
          }
          box.appendChild(d);
          corners[pos] = d;
        }
        return corners[pos];
      };
      clockEls = [];
      weatherEl = null;
      if (st.logo.show && st.logo.key) {
        const img = new Image();
        img.className = "logo";
        img.alt = "";
        img.style.width = st.logo.size + "px";
        img.style.opacity = st.logo.opacity / 100;
        corner(st.logo.pos).appendChild(img);
        img.src = yield mediaUrl(st.logo.key);
      }
      if (st.clock.show) {
        const c = document.createElement("div");
        c.className = "widget clock" + (st.clock.box ? " boxed" : "");
        styleWidget(c, st.clock);
        corner(st.clock.pos).appendChild(c);
        clockEls.push(c);
        tickClock();
      }
      if (st.weather.show) {
        weatherEl = document.createElement("div");
        weatherEl.className = "widget weather" + (st.weather.box ? " boxed" : "");
        styleWidget(weatherEl, st.weather);
        corner(st.weather.pos).appendChild(weatherEl);
        const k = st.weather.lat + "," + st.weather.lon;
        if (k !== weatherKey) {
          weatherKey = k;
          weatherData = null;
          loadWeather();
        } else drawWeather();
      }
    });
  }
  function styleWidget(el, o) {
    el.style.fontSize = o.size + "px";
    el.style.color = o.color;
    el.style.background = o.box ? S.hexA("#000000", o.boxOpacity) : "transparent";
  }
  function tickClock() {
    const now = /* @__PURE__ */ new Date();
    if (clockEls.length) {
      const t = S.clockText(now, st.clock);
      const html = '<div class="time">'.concat(t.ampm ? '<span class="ampm">'.concat(t.ampm, "</span>") : "").concat(t.time, "</div>").concat(st.clock.date ? '<div class="date">'.concat(t.date, "</div>") : "");
      for (const el of clockEls) if (el.innerHTML !== html) el.innerHTML = html;
    }
    const sc = $("#sleepClock");
    if (sleeping && st.sleep.clock) sc.textContent = S.clockText(now, { h24: st.clock.h24 }).ampm + " " + S.clockText(now, { h24: st.clock.h24 }).time;
  }
  setInterval(tickClock, 1e3);
  function loadWeather() {
    return __async(this, null, function* () {
      if (!st.weather.show) return;
      try {
        const r = yield fetch("/api/weather?lat=".concat(st.weather.lat, "&lon=").concat(st.weather.lon));
        if (r.ok) weatherData = yield r.json();
      } catch (e) {
      }
      drawWeather();
    });
  }
  setInterval(loadWeather, 15 * 60 * 1e3);
  function drawWeather() {
    if (!weatherEl) return;
    if (!weatherData || weatherData.temp == null) {
      weatherEl.style.display = "none";
      return;
    }
    weatherEl.style.display = "";
    const w = S.weatherInfo(weatherData.code, weatherData.isDay);
    const r = (n) => Math.round(n);
    weatherEl.innerHTML = "".concat(S.weatherSvg(w.icon), '<span class="w-temp">').concat(r(weatherData.temp), '\xB0</span><span class="w-sub">').concat(st.weather.place, " ").concat(w.text).concat(st.weather.minmax && weatherData.max != null ? "<br>\uCD5C\uC800 ".concat(r(weatherData.min), "\xB0 \xB7 \uCD5C\uACE0 ").concat(r(weatherData.max), "\xB0") : "", "</span>");
  }
  let previewName = "", previewId = "";
  function renderTag() {
    const el = $("#tvTag");
    if (!channel || st.tvTag === false) {
      el.hidden = true;
      return;
    }
    const dev = !PREVIEW && channel.devices ? channel.devices[deviceId()] : null;
    const name = PREVIEW ? previewName : dev && dev.name;
    const sid = PREVIEW ? previewId : S.shortId(deviceId());
    el.innerHTML = "";
    if (sid) {
      const b = document.createElement("b");
      b.textContent = "TV " + sid;
      el.appendChild(b);
    }
    el.appendChild(document.createTextNode((name ? name + " \xB7 " : "") + (channel.code || code)));
    el.classList.toggle("under-ticker", !!(st.ticker.show && S.tickerLines(st.ticker).length && st.ticker.pos === "top"));
    el.hidden = false;
  }
  let tickerSig = "", tickerRotate = null, tickerAnim = null;
  function renderTicker() {
    const tk = st.ticker;
    const el = $("#ticker"), inner = el.querySelector(".ticker-in");
    const lines = S.tickerLines(tk);
    const on = tk.show && lines.length;
    const height = Math.round(tk.size * 1.75);
    stage.style.setProperty("--tk", on ? height + "px" : "0px");
    el.hidden = !on;
    const sig = JSON.stringify([on, tk, st.margin]);
    if (sig === tickerSig) return;
    tickerSig = sig;
    clearInterval(tickerRotate);
    if (tickerAnim) {
      tickerAnim.cancel();
      tickerAnim = null;
    }
    if (!on) return;
    el.className = "pos-".concat(tk.pos, " ").concat(tk.mode);
    el.style.height = height + "px";
    el.style.background = S.hexA(tk.bg, tk.bgOpacity);
    inner.style.fontSize = tk.size + "px";
    inner.style.color = tk.color;
    if (tk.mode === "scroll") {
      inner.style.textAlign = "";
      const esc = (t) => t.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
      inner.innerHTML = lines.map(esc).join('<span class="sep">\u25C6</span>') + '<span class="sep">\u25C6</span>';
      requestAnimationFrame(() => {
        const tw = inner.scrollWidth;
        const pxs = [0, 70, 110, 160, 220, 300][Math.max(1, Math.min(5, tk.speed))];
        tickerAnim = inner.animate([{ transform: "translateX(".concat(W, "px)") }, { transform: "translateX(".concat(-tw, "px)") }], { duration: (W + tw) / pxs * 1e3, iterations: Infinity });
      });
    } else {
      inner.style.textAlign = tk.align;
      let i = 0;
      inner.textContent = lines[0];
      if (lines.length > 1) {
        tickerRotate = setInterval(() => {
          inner.style.opacity = 0;
          setTimeout(() => {
            i = (i + 1) % lines.length;
            inner.textContent = lines[i];
            inner.style.opacity = 1;
          }, 500);
        }, 8e3);
      }
    }
  }
  function checkSleep() {
    return __async(this, null, function* () {
      const now = /* @__PURE__ */ new Date();
      const should = forcedSleepPreview || !PREVIEW && S.isSleeping(st.sleep, now);
      const el = $("#sleep");
      if (should !== sleeping) {
        sleeping = should;
        el.hidden = !sleeping;
        if (sleeping) {
          clearTimers();
          if (current) {
            hideLayer(current.layer);
            current = null;
          }
        } else {
          next();
        }
      }
      if (sleeping) {
        const img = $("#sleepImg");
        if (st.sleep.mode === "image" && st.sleep.imageKey) {
          img.src = yield mediaUrl(st.sleep.imageKey);
          img.style.display = "block";
        } else {
          img.style.display = "none";
          img.removeAttribute("src");
        }
        const sc = $("#sleepClock");
        sc.style.display = st.sleep.clock && st.sleep.mode === "black" ? "" : "none";
        sc.style.left = 160 + Math.floor(now.getMinutes() * 37 % 1300) + "px";
        sc.style.top = 120 + Math.floor(now.getMinutes() * 53 % 760) + "px";
        tickClock();
      }
    });
  }
  setInterval(checkSleep, 30 * 1e3);
  let flashT = null;
  function renderFlash() {
    const el = $("#idFlash");
    if (!el || PREVIEW || !channel) return;
    const dev = channel.devices ? channel.devices[deviceId()] : null;
    const left = dev && dev.flash ? new Date(dev.flash).getTime() - Date.now() : 0;
    clearTimeout(flashT);
    if (left > 0 && left < 10 * 6e4) {
      $("#idFlashId").textContent = S.shortId(deviceId());
      $("#idFlashName").textContent = (dev.name ? dev.name + " \xB7 " : "") + "\uD654\uBA74 \uCF54\uB4DC " + (channel.code || code);
      el.hidden = false;
      flashT = setTimeout(renderFlash, left + 200);
    } else el.hidden = true;
  }
  let myId = "";
  const PIN = (qs.get("tv") || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  function readCookie(k) {
    const m = document.cookie.match(new RegExp("(?:^|; )" + k + "=([^;]*)"));
    return m ? decodeURIComponent(m[1]) : "";
  }
  function deviceId() {
    if (myId) return myId;
    if (PIN.length >= 2) myId = "tv" + PIN;
    else {
      try {
        myId = localStorage.getItem("sg-device") || "";
      } catch (e) {
      }
      if (!myId) myId = readCookie("sg-device");
      if (!myId) myId = Math.random().toString(36).slice(2, 12);
    }
    try {
      localStorage.setItem("sg-device", myId);
    } catch (e) {
    }
    try {
      document.cookie = "sg-device=" + encodeURIComponent(myId) + "; max-age=34560000; path=/; samesite=lax";
    } catch (e) {
    }
    return myId;
  }
  const cacheKey = () => "sg-data:" + code;
  const isDemo = (c) => /^DEMO0[12]$/.test(c || "");
  function demoChannel(c) {
    return __async(this, null, function* () {
      const st2 = yield (yield fetch("/demo/state.json", { cache: "no-store" })).json();
      const ch = st2.channels.filter((x) => x.code === c)[0];
      const on = ch.onSets || [];
      return Object.assign({}, ch, { sets: st2.library.sets.map((x) => ({ id: x.id, name: x.name, schedule: x.schedule, on: on.indexOf(x.id) >= 0 })), slides: st2.library.slides });
    });
  }
  function poll() {
    return __async(this, null, function* () {
      if (!code) return;
      if (isDemo(code)) {
        if (!channel) try {
          apply(yield demoChannel(code));
        } catch (e) {
        }
        return;
      }
      try {
        const r = yield fetch("/api/play/" + code, { headers: etag ? { "if-none-match": etag } : {}, cache: "no-store" });
        if (r.status === 304) return;
        if (r.status === 404) {
          const j2 = yield r.json().catch(() => ({}));
          if (!channel) showSetup(j2.error || "\uD654\uBA74 \uCF54\uB4DC\uB97C \uCC3E\uC744 \uC218 \uC5C6\uC5B4\uC694.");
          return;
        }
        if (!r.ok) return;
        etag = r.headers.get("etag");
        const j = yield r.json();
        serverAppVersion = j.appVersion;
        try {
          localStorage.setItem(cacheKey(), JSON.stringify(j.channel));
        } catch (e) {
        }
        apply(j.channel);
      } catch (e) {
      }
    });
  }
  function ping() {
    return __async(this, null, function* () {
      var _a;
      if (!code || PREVIEW || isDemo(code)) return;
      const id = deviceId();
      fetch("/api/ping/" + code, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ deviceId: id, screen: "".concat(screen.width, "x").concat(screen.height), app: S.APP_VERSION, slide: ((_a = current == null ? void 0 : current.slide) == null ? void 0 : _a.name) || "", sleeping })
      }).catch(() => {
      });
    });
  }
  function showSetup(msg) {
    $("#setup").hidden = false;
    const sid = $("#setupId");
    if (sid) sid.textContent = "TV ID " + S.shortId(deviceId());
    $("#setupErr").textContent = msg || "";
    const inp = $("#codeInput");
    inp.value = code || "";
    setTimeout(() => inp.focus(), 50);
  }
  $("#setupForm").addEventListener("submit", (e) => __async(null, null, function* () {
    e.preventDefault();
    const v = $("#codeInput").value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (v.length < 4) {
      $("#setupErr").textContent = "\uCF54\uB4DC\uB97C \uB05D\uAE4C\uC9C0 \uB123\uC5B4 \uC8FC\uC138\uC694.";
      return;
    }
    $("#setupErr").textContent = "\uD655\uC778\uD558\uB294 \uC911\u2026";
    if (isDemo(v)) {
      try {
        localStorage.setItem("sg-code", v);
      } catch (e2) {
      }
      location.replace("/tv?c=" + v + (PIN ? "&tv=" + PIN : ""));
      return;
    }
    try {
      const r = yield fetch("/api/play/" + v, { cache: "no-store" });
      if (!r.ok) {
        $("#setupErr").textContent = (yield r.json().catch(() => ({}))).error || "\uC5F0\uACB0\uD558\uC9C0 \uBABB\uD588\uC5B4\uC694.";
        return;
      }
      try {
        localStorage.setItem("sg-code", v);
      } catch (e2) {
      }
      location.replace("/tv?c=" + v + (PIN ? "&tv=" + PIN : ""));
    } catch (e2) {
      $("#setupErr").textContent = "\uC778\uD130\uB137 \uC5F0\uACB0\uC744 \uD655\uC778\uD574 \uC8FC\uC138\uC694.";
    }
  }));
  let hintTimer;
  function hint(text, ms = 6e3) {
    if (PREVIEW) return;
    const h = $("#hint");
    h.textContent = text;
    h.hidden = false;
    h.classList.remove("fade");
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => {
      h.classList.add("fade");
      setTimeout(() => h.hidden = true, 700);
    }, ms);
  }
  function unlock() {
    var _a, _b;
    if (PREVIEW) return;
    audioUnlocked = true;
    if ((current == null ? void 0 : current.video) && current.video.dataset.wantSound) {
      current.video.muted = false;
      current.video.play().catch(() => {
      });
    }
    if (((_a = current == null ? void 0 : current.layer) == null ? void 0 : _a._yt) && current.slide && wantsSound(current.slide)) {
      try {
        current.layer._yt.unMute();
        current.layer._yt.setVolume(Math.max(0, Math.min(100, (_b = st.video.volume) != null ? _b : 70)));
      } catch (e) {
      }
    }
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {
    });
  }
  addEventListener(PRESS, unlock);
  addEventListener("keydown", (e) => {
    if (e.key === "f" || e.key === "F" || e.key === "Enter") unlock();
  });
  let taps = [];
  $("#tap-zone").addEventListener(PRESS, () => {
    const t = Date.now();
    taps = taps.filter((x) => t - x < 2e3).concat(t);
    if (taps.length >= 5) {
      taps = [];
      showSetup("\uB2E4\uB978 \uD654\uBA74 \uCF54\uB4DC\uB85C \uBC14\uAFB8\uB824\uBA74 \uC0C8 \uCF54\uB4DC\uB97C \uB123\uC5B4 \uC8FC\uC138\uC694.");
    }
  });
  let idleT;
  addEventListener(MOVE, () => {
    document.body.classList.remove("idle");
    clearTimeout(idleT);
    idleT = setTimeout(() => document.body.classList.add("idle"), 3e3);
  });
  document.body.classList.add("idle");
  let wakeLock = null;
  function keepAwake() {
    return __async(this, null, function* () {
      var _a;
      try {
        wakeLock = yield (_a = navigator.wakeLock) == null ? void 0 : _a.request("screen");
      } catch (e) {
      }
    });
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") keepAwake();
  });
  if (PREVIEW) {
    document.body.classList.remove("idle");
    $("#tap-zone").remove();
    addEventListener("message", (e) => {
      if (e.origin !== location.origin) return;
      const d = e.data || {};
      if (d.type === "channel") {
        forcedSleepPreview = !!d.sleepPreview;
        previewName = d.deviceName || "";
        previewId = d.deviceId ? S.shortId(d.deviceId) : "";
        apply(d.channel);
      }
      if (d.type === "goto") {
        const s = ((channel == null ? void 0 : channel.slides) || []).find((x) => x.id === d.id);
        if (s && !sleeping) {
          clearTimers();
          show(s);
        }
      }
    });
    parent.postMessage({ type: "preview-ready" }, location.origin);
    return;
  }
  if (!code) {
    showSetup();
    return;
  }
  try {
    const cached = JSON.parse(localStorage.getItem(cacheKey()) || "null");
    if (cached) apply(cached);
  } catch (e) {
  }
  poll();
  setInterval(poll, POLL_MS);
  setTimeout(ping, 5e3);
  setInterval(ping, PING_MS);
  keepAwake();
  if (!document.fullscreenElement) hint("\uD654\uBA74\uC744 \uD55C \uBC88 \uB204\uB974\uBA74 \uC804\uCCB4 \uD654\uBA74\uC774 \uB3FC\uC694", 8e3);
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {
  });
})();
