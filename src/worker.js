// 사이니지 서버 (Cloudflare Workers + R2)
// - 관리자 API: 로그인, 상태 읽기/저장(충돌 방지·날짜별 백업), 분할 업로드, 파일 정리
// - TV API: 재생 목록, 접속 기록, 날씨
// - /media/<key>: 사진·영상 제공 (영상 건너뛰기용 Range 지원)

const APP_VERSION = '1.0.0';
const STATE_KEY = 'state.json';
const BACKUP_KEEP = 14; // 날짜별 백업 보관 개수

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
  if (good.length !== sig.length) return false;
  let diff = 0;
  for (let i = 0; i < good.length; i++) diff |= good.charCodeAt(i) ^ sig.charCodeAt(i);
  if (diff) return false;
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

/* ---------- 상태(state.json) ---------- */
function defaultState() {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    channels: [{ id: 'ch1', code: randomCode(), name: '기본 화면', settings: {}, slides: [] }],
  };
}
function randomCode(len = 6) {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const r = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(r, (n) => abc[n % abc.length]).join('');
}
async function readState(env) {
  const obj = await env.BUCKET.get(STATE_KEY);
  if (!obj) return { state: defaultState(), etag: null };
  return { state: await obj.json(), etag: obj.etag };
}
function referencedKeys(state) {
  const keys = new Set();
  for (const ch of state.channels || []) {
    for (const s of ch.slides || []) {
      if (s.key) keys.add(s.key);
      if (s.thumbKey) keys.add(s.thumbKey);
    }
    const st = ch.settings || {};
    if (st.logo?.key) keys.add(st.logo.key);
    if (st.sleep?.imageKey) keys.add(st.sleep.imageKey);
  }
  return keys;
}
function kstDate(d = new Date()) {
  return new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 10);
}

/* ---------- 미디어 제공 ---------- */
async function serveMedia(req, env, key) {
  const range = req.headers.get('range');
  const obj = await env.BUCKET.get(key, range ? { range: req.headers } : {});
  if (!obj) return new Response('파일이 없어요', { status: 404 });
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('etag', obj.httpEtag);
  headers.set('accept-ranges', 'bytes');
  headers.set('cache-control', 'public, max-age=31536000, immutable'); // 파일 이름이 매번 새로 만들어져서 바뀌지 않음
  headers.set('access-control-allow-origin', '*');
  if (range && obj.range) {
    const { offset = 0, length } = obj.range;
    const end = offset + (length ?? obj.size - offset) - 1;
    headers.set('content-range', `bytes ${offset}-${end}/${obj.size}`);
    headers.set('content-length', String(end - offset + 1));
    return new Response(obj.body, { status: 206, headers });
  }
  headers.set('content-length', String(obj.size));
  return new Response(obj.body, { status: 200, headers });
}

/* ---------- 날씨 (Open-Meteo, 키 필요 없음) ---------- */
async function weather(req, url, ctx) {
  const lat = Number(url.searchParams.get('lat')), lon = Number(url.searchParams.get('lon'));
  if (!isFinite(lat) || !isFinite(lon)) return err('위치가 잘못됐어요');
  const api =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}` +
    `&current=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FSeoul&forecast_days=1`;
  const cache = caches.default;
  const ck = new Request(api);
  let res = await cache.match(ck);
  if (!res) {
    let r;
    try { r = await fetch(api); } catch { return err('날씨를 받아오지 못했어요', 502); }
    if (!r.ok) return err('날씨를 받아오지 못했어요', 502);
    const d = await r.json();
    const out = {
      temp: d.current?.temperature_2m,
      code: d.current?.weather_code,
      isDay: d.current?.is_day,
      max: d.daily?.temperature_2m_max?.[0],
      min: d.daily?.temperature_2m_min?.[0],
      rain: d.daily?.precipitation_probability_max?.[0],
      at: new Date().toISOString(),
    };
    res = json(out, 200, { 'cache-control': 'public, max-age=900' });
    ctx.waitUntil(cache.put(ck, res.clone()));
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
      if (!env.BUCKET) return err('저장소(R2)가 연결되지 않았어요. 설치 안내서 3단계를 확인해 주세요.', 500);

      if (p.startsWith('/media/')) {
        if (m !== 'GET' && m !== 'HEAD') return err('잘못된 요청', 405);
        return serveMedia(req, env, decodeURIComponent(p.slice('/media/'.length)));
      }
      if (p === '/api/version') return json({ version: APP_VERSION });

      /* ---- TV(사이니지) ---- */
      let mt = p.match(/^\/api\/play\/([A-Za-z0-9]{4,12})$/);
      if (mt && m === 'GET') {
        const code = mt[1].toUpperCase();
        const { state } = await readState(env);
        const ch = state.channels.find((c) => c.code === code);
        if (!ch) return err('이 화면 코드를 찾을 수 없어요. 관리자 화면의 [TV 연결]에서 코드를 확인해 주세요.', 404);
        const body = JSON.stringify({ appVersion: APP_VERSION, channel: { id: ch.id, code: ch.code, name: ch.name, settings: ch.settings || {}, slides: ch.slides || [] } });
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
        const rec = {
          deviceId: dev, code, at: new Date().toISOString(),
          screen: String(b.screen || '').slice(0, 20), ua: String(req.headers.get('user-agent') || '').slice(0, 200),
          app: String(b.app || '').slice(0, 12), slide: String(b.slide || '').slice(0, 80), sleeping: !!b.sleeping,
        };
        await env.BUCKET.put(`status/${code}/${dev}.json`, JSON.stringify(rec), { httpMetadata: { contentType: 'application/json' } });
        return json({ ok: true });
      }
      if (p === '/api/weather' && m === 'GET') return weather(req, url, ctx);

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
      if (p.startsWith('/api/')) {
        if (!(await checkToken(env, req))) return err('다시 로그인해 주세요.', 401, { code: 'AUTH' });
      }

      if (p === '/api/state' && m === 'GET') {
        const { state, etag } = await readState(env);
        return json({ state, etag, appVersion: APP_VERSION });
      }
      if (p === '/api/state' && m === 'PUT') {
        const b = await req.json();
        if (!b.state || !Array.isArray(b.state.channels)) return err('저장할 내용이 잘못됐어요');
        b.state.updatedAt = new Date().toISOString();
        const opts = { httpMetadata: { contentType: 'application/json' } };
        const cur = await env.BUCKET.head(STATE_KEY);
        if (cur && cur.etag !== b.etag) return err('다른 곳(다른 PC나 창)에서 먼저 바뀌었어요.', 409, { code: 'CONFLICT' });
        if (!cur && b.etag) return err('저장된 내용이 사라졌어요. 새로고침해 주세요.', 409, { code: 'CONFLICT' });
        const put = cur
          ? await env.BUCKET.put(STATE_KEY, JSON.stringify(b.state), { ...opts, onlyIf: { etagMatches: cur.etag } })
          : await env.BUCKET.put(STATE_KEY, JSON.stringify(b.state), opts);
        if (!put) return err('다른 곳에서 먼저 바뀌었어요.', 409, { code: 'CONFLICT' });
        // 날짜별 백업 (하루에 하나, 그날 마지막 저장)
        ctx.waitUntil((async () => {
          await env.BUCKET.put(`backups/${kstDate()}.json`, JSON.stringify(b.state), opts);
          const list = await env.BUCKET.list({ prefix: 'backups/' });
          const old = list.objects.map((o) => o.key).sort().slice(0, -BACKUP_KEEP);
          if (old.length) await env.BUCKET.delete(old);
        })());
        return json({ etag: put.etag, updatedAt: b.state.updatedAt });
      }
      if (p === '/api/backups' && m === 'GET') {
        const list = await env.BUCKET.list({ prefix: 'backups/' });
        return json({ backups: list.objects.map((o) => ({ date: o.key.slice(8, 18), size: o.size })).sort((a, b) => b.date.localeCompare(a.date)) });
      }
      mt = p.match(/^\/api\/backups\/(\d{4}-\d{2}-\d{2})$/);
      if (mt && m === 'GET') {
        const obj = await env.BUCKET.get(`backups/${mt[1]}.json`);
        if (!obj) return err('백업이 없어요', 404);
        return json({ state: await obj.json() });
      }
      if (p === '/api/status' && m === 'GET') {
        const list = await env.BUCKET.list({ prefix: 'status/' });
        const items = await Promise.all(list.objects.slice(0, 100).map(async (o) => {
          const x = await env.BUCKET.get(o.key);
          return x ? x.json() : null;
        }));
        return json({ devices: items.filter(Boolean), now: new Date().toISOString() });
      }
      if (p === '/api/status' && m === 'DELETE') {
        const key = `status/${url.searchParams.get('code')}/${url.searchParams.get('device')}.json`;
        await env.BUCKET.delete(key);
        return json({ ok: true });
      }

      /* ---- 업로드 (조각으로 나눠 올림: 큰 영상도 가능) ---- */
      if (p === '/api/upload/start' && m === 'POST') {
        const b = await req.json();
        const ext = (String(b.name || '').match(/\.([a-zA-Z0-9]{2,5})$/)?.[1] || 'bin').toLowerCase();
        const key = `media/${Date.now().toString(36)}-${randomCode(8).toLowerCase()}.${ext}`;
        const up = await env.BUCKET.createMultipartUpload(key, { httpMetadata: { contentType: String(b.type || 'application/octet-stream') } });
        return json({ key, uploadId: up.uploadId });
      }
      if (p === '/api/upload/part' && m === 'PUT') {
        const key = url.searchParams.get('key'), uploadId = url.searchParams.get('uploadId');
        const n = Number(url.searchParams.get('part'));
        if (!key?.startsWith('media/') || !uploadId || !(n >= 1)) return err('업로드 정보가 잘못됐어요');
        const up = env.BUCKET.resumeMultipartUpload(key, uploadId);
        const part = await up.uploadPart(n, req.body);
        return json({ partNumber: part.partNumber, etag: part.etag });
      }
      if (p === '/api/upload/complete' && m === 'POST') {
        const b = await req.json();
        const up = env.BUCKET.resumeMultipartUpload(b.key, b.uploadId);
        const obj = await up.complete(b.parts);
        return json({ key: b.key, size: obj.size });
      }
      if (p === '/api/upload/abort' && m === 'POST') {
        const b = await req.json();
        try { await env.BUCKET.resumeMultipartUpload(b.key, b.uploadId).abort(); } catch {}
        return json({ ok: true });
      }

      /* ---- 저장공간 ---- */
      if (p === '/api/storage' && m === 'GET') {
        const { state } = await readState(env);
        const used = referencedKeys(state);
        let cursor, total = 0, count = 0;
        const unused = [];
        do {
          const l = await env.BUCKET.list({ prefix: 'media/', cursor });
          for (const o of l.objects) {
            total += o.size; count++;
            if (!used.has(o.key)) unused.push({ key: o.key, size: o.size, uploaded: o.uploaded });
          }
          cursor = l.truncated ? l.cursor : null;
        } while (cursor);
        return json({ total, count, unused });
      }
      if (p === '/api/storage/cleanup' && m === 'POST') {
        // 지금 어느 화면에서도 쓰지 않고, 올린 지 1시간 넘은 파일만 지움 (방금 올리는 중인 파일 보호)
        const { state } = await readState(env);
        const used = referencedKeys(state);
        let cursor, removed = 0, freed = 0;
        do {
          const l = await env.BUCKET.list({ prefix: 'media/', cursor });
          const del = l.objects.filter((o) => !used.has(o.key) && Date.now() - new Date(o.uploaded).getTime() > 3600e3);
          if (del.length) { await env.BUCKET.delete(del.map((o) => o.key)); removed += del.length; freed += del.reduce((a, o) => a + o.size, 0); }
          cursor = l.truncated ? l.cursor : null;
        } while (cursor);
        return json({ removed, freed });
      }

      if (p.startsWith('/api/')) return err('없는 주소예요', 404);
      return env.ASSETS ? env.ASSETS.fetch(req) : new Response('Not found', { status: 404 });
    } catch (e) {
      return err('서버 오류: ' + (e?.message || e), 500);
    }
  },
};
