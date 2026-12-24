// 사이니지 서버 (Cloudflare Workers + KV) — 결제 수단 없이 쓰는 무료 플랜용
// - 관리자 API: 로그인, 상태 읽기/저장(충돌 방지·날짜별 백업), 조각 업로드, 파일 정리
// - TV API: 재생 목록, 접속 기록, 날씨
// - /media/<key>: 사진·영상 제공 (20MB 조각을 이어서 보냄, 영상 건너뛰기용 Range 지원)
//
// KV 무료 한도: 저장 1GB, 읽기 하루 10만, 쓰기·삭제·목록 각각 하루 1,000 → 쓰기를 아끼도록 설계
// KV 키
//   state                      전체 설정(JSON, rev 번호로 충돌 확인)
//   backup:YYYY-MM-DD          날짜별 백업(1시간에 한 번까지만 씀, 16일 뒤 저절로 지워짐)
//   status:<코드>:<기기>        TV 접속 기록(값은 비우고 메타데이터에 담음, 30일 뒤 저절로 지워짐)
//   meta:<파일키>              파일 정보(크기·종류·조각 수)
//   chunk:<파일키>:<n>         파일 조각(최대 20MB)

const APP_VERSION = '1.9.9';
const CHUNK_MAX = 25 * 1024 * 1024 - 1024; // KV 값 최대 25MiB
const BACKUP_DAYS = 16;
const BACKUP_EVERY_MS = 60 * 60 * 1000;

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });
const err = (message, status = 400, extra = {}) => json({ error: message, ...extra }, status);

/* ---------- 비밀번호 토큰 (HMAC) ---------- */
const enc = new TextEncoder();
const b64url = (buf) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function hmacKey(secret) {
  return crypto.subtle.importKey('raw', enc.encode('signage:' + secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
}
async function makeToken(env, days = 30) {
  const payload = b64url(enc.encode(JSON.stringify({ exp: Date.now() + days * 864e5 })));
  const sig = b64url(await crypto.subtle.sign('HMAC', await hmacKey(env.ADMIN_PASSWORD), enc.encode(payload)));
  return payload + '.' + sig;
}
async function checkToken(env, req) {
  if (!env.ADMIN_PASSWORD) return false;
  const h = req.headers.get('authorization') || '';
  const t = h.startsWith('Bearer ') ? h.slice(7) : '';
  const [payload, sig] = t.split('.');
  if (!payload || !sig) return false;
  const good = b64url(await crypto.subtle.sign('HMAC', await hmacKey(env.ADMIN_PASSWORD), enc.encode(payload)));
  if (!sameText(good, sig)) return false;
  try {
    const p = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
    return p.exp > Date.now();
  } catch { return false; }
}
function sameText(a, b) {
  const x = enc.encode(a), y = enc.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0;
}

/* ---------- 상태 ---------- */
function randomCode(len = 6) {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const r = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(r, (n) => abc[n % abc.length]).join('');
}
function defaultState() {
  return { rev: 0, updatedAt: new Date().toISOString(), channels: [{ id: 'ch1', code: randomCode(), name: '기본 화면', settings: {}, slides: [] }] };
}
async function readState(env) {
  const s = await env.KV.get('state', { type: 'json', cacheTtl: 30 });
  return s || defaultState();
}
// 세트·슬라이드는 모든 화면이 함께 쓰는 보관함(state.library)에 있음. 화면은 onSets(켤 세트)만 가짐.
// 예전 자료(화면마다 sets·slides)도 그대로 읽을 수 있게 둘 다 처리
function channelView(state, ch) {
  const base = { id: ch.id, code: ch.code, name: ch.name, settings: ch.settings || {}, devices: ch.devices || {} };
  if (state.library) {
    const on = new Set(ch.onSets || []);
    return { ...base, sets: (state.library.sets || []).map((x) => ({ id: x.id, name: x.name, schedule: x.schedule, on: on.has(x.id) })), slides: state.library.slides || [] };
  }
  return { ...base, sets: ch.sets || [], slides: ch.slides || [] };
}
function referencedKeys(state) {
  const keys = new Set();
  const all = [...((state.library && state.library.slides) || [])];
  for (const ch of state.channels || []) all.push(...(ch.slides || []));
  for (const s of all) { if (s.key) keys.add(s.key); if (s.thumbKey) keys.add(s.thumbKey); }
  for (const ch of state.channels || []) {
    const st = ch.settings || {};
    if (st.logo?.key) keys.add(st.logo.key);
    if (st.sleep?.imageKey) keys.add(st.sleep.imageKey);
  }
  return keys;
}
const kstDate = (d = new Date()) => new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 10);
const validKey = (k) => typeof k === 'string' && /^media\/[a-z0-9-]+\.[a-z0-9]{2,5}$/.test(k);

async function listAll(env, prefix) {
  const out = [];
  let cursor;
  do {
    const l = await env.KV.list({ prefix, cursor });
    out.push(...l.keys);
    cursor = l.list_complete ? null : l.cursor;
  } while (cursor);
  return out;
}

/* ---------- 미디어 제공 ---------- */
async function serveMedia(req, env, ctx, key) {
  if (!validKey(key)) return new Response('잘못된 주소', { status: 404 });
  const meta = await env.KV.get('meta:' + key, { type: 'json', cacheTtl: 86400 });
  if (!meta) return new Response('파일이 없어요', { status: 404 });
  const { s: size, t: type, p: parts, c: chunk } = meta;
  const headers = new Headers({
    'content-type': type || 'application/octet-stream',
    'accept-ranges': 'bytes',
    'cache-control': 'public, max-age=31536000, immutable', // 파일 이름이 매번 새로 만들어져서 바뀌지 않음
    etag: '"' + key.replace(/\W/g, '') + '"',
  });
  const range = req.headers.get('range');
  const m = range && range.match(/^bytes=(\d*)-(\d*)$/);
  if (m && (m[1] || m[2])) {
    let start, end;
    if (m[1] === '') { start = Math.max(0, size - Number(m[2])); end = size - 1; }
    else { start = Number(m[1]); end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1; }
    if (start >= size || start > end) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
    // 한 번에 한 조각 안쪽만 보냄 (브라우저가 나머지를 이어서 요청함)
    const n = Math.floor(start / chunk) + 1;
    const off = start - (n - 1) * chunk;
    end = Math.min(end, n * chunk - 1);
    const buf = await env.KV.get(`chunk:${key}:${n}`, { type: 'arrayBuffer', cacheTtl: 86400 });
    if (!buf) return new Response('파일 조각이 없어요', { status: 404 });
    headers.set('content-range', `bytes ${start}-${end}/${size}`);
    headers.set('content-length', String(end - start + 1));
    return new Response(req.method === 'HEAD' ? null : new Uint8Array(buf, off, end - start + 1), { status: 206, headers });
  }
  headers.set('content-length', String(size));
  if (req.method === 'HEAD') return new Response(null, { headers });
  if (parts === 1) {
    const st = await env.KV.get(`chunk:${key}:1`, { type: 'stream', cacheTtl: 86400 });
    if (!st) return new Response('파일 조각이 없어요', { status: 404 });
    return new Response(st, { headers });
  }
  const { readable, writable } = new TransformStream();
  ctx.waitUntil((async () => {
    try {
      for (let n = 1; n <= parts; n++) {
        const st = await env.KV.get(`chunk:${key}:${n}`, { type: 'stream', cacheTtl: 86400 });
        if (!st) throw new Error('missing chunk');
        await st.pipeTo(writable, { preventClose: true });
      }
      await writable.close();
    } catch (e) { try { await writable.abort(e); } catch {} }
  })());
  return new Response(readable, { headers });
}

/* ---------- 날씨 (Open-Meteo, 키 필요 없음) ---------- */
async function weather(url, ctx) {
  const lat = Number(url.searchParams.get('lat')), lon = Number(url.searchParams.get('lon'));
  if (!isFinite(lat) || !isFinite(lon)) return err('위치가 잘못됐어요');
  const api =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}` +
    `&current=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FSeoul&forecast_days=1`;
  const cache = caches.default;
  const ck = new Request(api);
  let res = await cache.match(ck).catch(() => null);
  if (!res) {
    let r;
    try { r = await fetch(api); } catch { return err('날씨를 받아오지 못했어요', 502); }
    if (!r.ok) return err('날씨를 받아오지 못했어요', 502);
    const d = await r.json();
    res = json({
      temp: d.current?.temperature_2m, code: d.current?.weather_code, isDay: d.current?.is_day,
      max: d.daily?.temperature_2m_max?.[0], min: d.daily?.temperature_2m_min?.[0], rain: d.daily?.precipitation_probability_max?.[0],
      at: new Date().toISOString(),
    }, 200, { 'cache-control': 'public, max-age=900' });
    ctx.waitUntil(cache.put(ck, res.clone()).catch(() => {}));
  }
  return res;
}

/* ---------- 유튜브 영상 정보 (제목, 다른 곳에 넣기 허용 여부) ----------
   유튜브 oEmbed: 퍼가기를 막은 영상은 401, 없는(지워진·비공개) 영상은 404를 돌려줌. 하루 동안 저장해 둠 */
async function ytInfo(url, ctx) {
  const id = url.searchParams.get('id') || '';
  if (!/^[A-Za-z0-9_-]{11}$/.test(id)) return err('유튜브 주소가 잘못됐어요');
  const api = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + id)}`;
  const cache = caches.default;
  const ck = new Request(api);
  let res = await cache.match(ck).catch(() => null);
  if (!res) {
    let r;
    try { r = await fetch(api, { headers: { 'user-agent': 'Mozilla/5.0 signage' } }); } catch { return json({ ok: false, reason: 'net' }); }
    if (r.status === 401 || r.status === 403) res = json({ ok: false, reason: 'noembed' }, 200, { 'cache-control': 'public, max-age=3600' });
    else if (r.status === 404 || r.status === 400) res = json({ ok: false, reason: 'notfound' }, 200, { 'cache-control': 'public, max-age=3600' });
    else if (!r.ok) return json({ ok: false, reason: 'net' });
    else {
      const d = await r.json().catch(() => ({}));
      res = json({ ok: true, title: d.title || '', author: d.author_name || '' }, 200, { 'cache-control': 'public, max-age=86400' });
    }
    ctx.waitUntil(cache.put(ck, res.clone()).catch(() => {}));
  }
  return res;
}

/* ---------- 라우터 ---------- */
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const p = url.pathname;
    const m = req.method;
    try {
      if (!env.KV) return err('저장소(KV)가 연결되지 않았어요. 설치 안내서 2단계(KV 만들기·ID 넣기)를 확인해 주세요.', 500);

      if (p.startsWith('/media/')) {
        if (m !== 'GET' && m !== 'HEAD') return err('잘못된 요청', 405);
        return serveMedia(req, env, ctx, decodeURIComponent(p.slice('/media/'.length)));
      }
      if (p === '/api/version') return json({ version: APP_VERSION });

      /* ---- TV(사이니지) ---- */
      let mt = p.match(/^\/api\/play\/([A-Za-z0-9]{4,12})$/);
      if (mt && m === 'GET') {
        const code = mt[1].toUpperCase();
        const state = await readState(env);
        const ch = state.channels.find((c) => c.code === code);
        if (!ch) return err('이 화면 코드를 찾을 수 없어요. 관리자 화면의 [TV 연결]에서 코드를 확인해 주세요.', 404);
        const body = JSON.stringify({ appVersion: APP_VERSION, channel: channelView(state, ch) });
        const etag = '"' + b64url(await crypto.subtle.digest('SHA-256', enc.encode(body))).slice(0, 20) + '"';
        if (req.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers: { etag } });
        return new Response(body, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-cache', etag } });
      }
      mt = p.match(/^\/api\/ping\/([A-Za-z0-9]{4,12})$/);
      if (mt && m === 'POST') {
        const code = mt[1].toUpperCase();
        const b = await req.json().catch(() => ({}));
        const dev = String(b.deviceId || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 24);
        if (!dev) return err('기기 정보가 없어요');
        const meta = {
          d: dev, c: code, at: new Date().toISOString(), sc: String(b.screen || '').slice(0, 20),
          ua: String(req.headers.get('user-agent') || '').slice(0, 300), v: String(b.app || '').slice(0, 12),
          sl: String(b.slide || '').slice(0, 60), z: !!b.sleeping,
        };
        while (JSON.stringify(meta).length > 1000) meta.ua = meta.ua.slice(0, meta.ua.length - 40);
        await env.KV.put(`status:${code}:${dev}`, '', { metadata: meta, expirationTtl: 30 * 86400 });
        return json({ ok: true });
      }
      if (p === '/api/weather' && m === 'GET') return weather(url, ctx);
      if (p === '/api/yt' && m === 'GET') return ytInfo(url, ctx);

      /* ---- 로그인 ---- */
      if (p === '/api/login' && m === 'POST') {
        if (!env.ADMIN_PASSWORD) return err('관리자 비밀번호가 아직 설정되지 않았어요. Cloudflare 설정에서 ADMIN_PASSWORD를 추가해 주세요(설치 안내서 4단계).', 503, { code: 'NO_PASSWORD' });
        const b = await req.json().catch(() => ({}));
        if (!sameText(String(b.password || ''), env.ADMIN_PASSWORD)) {
          await new Promise((r) => setTimeout(r, 600));
          return err('비밀번호가 맞지 않아요.', 401);
        }
        return json({ token: await makeToken(env) });
      }

      /* ---- 여기부터 관리자 전용 ---- */
      if (p.startsWith('/api/') && !(await checkToken(env, req))) return err('다시 로그인해 주세요.', 401, { code: 'AUTH' });

      if (p === '/api/state' && m === 'GET') {
        const state = await readState(env);
        return json({ state, rev: state.rev || 0, appVersion: APP_VERSION });
      }
      if (p === '/api/state' && m === 'PUT') {
        const b = await req.json();
        if (!b.state || !Array.isArray(b.state.channels)) return err('저장할 내용이 잘못됐어요');
        const cur = await readState(env);
        const base = Number(b.rev) || 0;
        // KV는 바뀐 내용이 퍼지는 데 1분쯤 걸려서, '내가 알던 번호보다 큰 번호'가 있을 때만 충돌로 봄
        if ((cur.rev || 0) > base && !b.force) return err('다른 곳(다른 PC나 창)에서 먼저 바뀌었어요.', 409, { code: 'CONFLICT', rev: cur.rev });
        const st = b.state;
        st.rev = Math.max(cur.rev || 0, base) + 1;
        st.updatedAt = new Date().toISOString();
        let backup = false;
        if (!st.backupAt || Date.now() - new Date(st.backupAt).getTime() > BACKUP_EVERY_MS || kstDate(new Date(st.backupAt)) !== kstDate()) {
          st.backupAt = st.updatedAt;
          backup = true;
        }
        const text = JSON.stringify(st);
        await env.KV.put('state', text);
        if (backup) ctx.waitUntil(env.KV.put(`backup:${kstDate()}`, text, { expirationTtl: BACKUP_DAYS * 86400 }));
        return json({ rev: st.rev, updatedAt: st.updatedAt, backupAt: st.backupAt });
      }
      if (p === '/api/backups' && m === 'GET') {
        const keys = await listAll(env, 'backup:');
        return json({ backups: keys.map((k) => ({ date: k.name.slice(7) })).sort((a, b) => b.date.localeCompare(a.date)) });
      }
      mt = p.match(/^\/api\/backups\/(\d{4}-\d{2}-\d{2})$/);
      if (mt && m === 'GET') {
        const s = await env.KV.get(`backup:${mt[1]}`, { type: 'json' });
        if (!s) return err('백업이 없어요', 404);
        return json({ state: s });
      }
      if (p === '/api/status' && m === 'GET') {
        const keys = await listAll(env, 'status:');
        const devices = keys.filter((k) => k.metadata).map(({ metadata: x }) => ({ deviceId: x.d, code: x.c, at: x.at, screen: x.sc, ua: x.ua, app: x.v, slide: x.sl, sleeping: x.z }));
        return json({ devices, now: new Date().toISOString() });
      }
      if (p === '/api/status' && m === 'DELETE') {
        await env.KV.delete(`status:${url.searchParams.get('code')}:${url.searchParams.get('device')}`);
        return json({ ok: true });
      }

      /* ---- 업로드 (20MB 조각으로 나눠 KV에 저장) ---- */
      if (p === '/api/upload/start' && m === 'POST') {
        const b = await req.json();
        const ext = (String(b.name || '').match(/\.([a-zA-Z0-9]{2,5})$/)?.[1] || 'bin').toLowerCase();
        const key = `media/${Date.now().toString(36)}-${randomCode(8).toLowerCase()}.${ext}`;
        return json({ key, uploadId: randomCode(10) });
      }
      if (p === '/api/upload/part' && m === 'PUT') {
        const key = url.searchParams.get('key');
        const n = Number(url.searchParams.get('part'));
        const len = Number(req.headers.get('content-length') || 0);
        if (!validKey(key) || !(n >= 1 && n <= 60)) return err('업로드 정보가 잘못됐어요');
        if (!len || len > CHUNK_MAX) return err('조각 크기가 너무 커요(최대 25MB)', 413);
        const buf = await req.arrayBuffer();
        await env.KV.put(`chunk:${key}:${n}`, buf);
        return json({ partNumber: n, size: buf.byteLength });
      }
      if (p === '/api/upload/complete' && m === 'POST') {
        const b = await req.json();
        if (!validKey(b.key)) return err('업로드 정보가 잘못됐어요');
        const meta = { s: Number(b.size) || 0, t: String(b.type || 'application/octet-stream').slice(0, 60), p: Number(b.parts) || 1, c: Number(b.chunk) || CHUNK_MAX, u: Date.now() };
        await env.KV.put('meta:' + b.key, JSON.stringify(meta), { metadata: meta });
        return json({ key: b.key, size: meta.s });
      }
      if (p === '/api/upload/abort' && m === 'POST') {
        const b = await req.json();
        if (validKey(b.key)) for (let n = 1; n <= (Number(b.parts) || 0); n++) await env.KV.delete(`chunk:${b.key}:${n}`);
        return json({ ok: true });
      }

      /* ---- 저장공간 ---- */
      if (p === '/api/storage' && m === 'GET') {
        const state = await readState(env);
        const used = referencedKeys(state);
        const metas = await listAll(env, 'meta:');
        let total = 0;
        const unused = [];
        for (const k of metas) {
          const key = k.name.slice(5), s = k.metadata?.s || 0;
          total += s;
          if (!used.has(key)) unused.push({ key, size: s, uploaded: k.metadata?.u || 0 });
        }
        return json({ total, count: metas.length, unused, limit: 1e9 });
      }
      if (p === '/api/storage/cleanup' && m === 'POST') {
        // 지금 어느 화면에서도 쓰지 않고, 올린 지 1시간 넘은 파일만 지움 (방금 올리는 중인 파일 보호)
        const state = await readState(env);
        const used = referencedKeys(state);
        const metas = await listAll(env, 'meta:');
        let removed = 0, freed = 0, ops = 0;
        for (const k of metas) {
          const key = k.name.slice(5), md = k.metadata || {};
          if (used.has(key) || Date.now() - (md.u || 0) < 3600e3) continue;
          const parts = md.p || 1;
          if (ops + parts + 1 > 700) break; // 하루 삭제 한도(1,000) 보호
          for (let n = 1; n <= parts; n++) await env.KV.delete(`chunk:${key}:${n}`);
          await env.KV.delete(k.name);
          ops += parts + 1; removed++; freed += md.s || 0;
        }
        return json({ removed, freed });
      }

      if (p.startsWith('/api/')) return err('없는 주소예요', 404);
      // 짧은 TV 주소: /ABC123 (화면 코드 6자리) → /tv?c=ABC123. 소문자로 쳐도 됨
      // (사이트에 있는 파일 주소가 먼저라서, 파일이 없는 주소만 여기까지 옴)
      // 전용 주소: /ABC123/KEKN → 그 TV의 ID(KEKN)를 주소에 담아 열기 (껐다 켜도 ID가 바뀌지 않게)
      const short = p.match(/^\/([A-Za-z0-9]{6})(?:\/([A-Za-z0-9]{2,8}))?\/?$/);
      if (short) return Response.redirect(url.origin + '/tv?c=' + short[1].toUpperCase() + (short[2] ? '&tv=' + short[2].toUpperCase() : ''), 302);
      return env.ASSETS ? env.ASSETS.fetch(req) : new Response('Not found', { status: 404 });
    } catch (e) {
      return err('서버 오류: ' + (e?.message || e), 500);
    }
  },
};
