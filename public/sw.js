// TV 화면 파일을 기기에 받아 두어, 인터넷이 끊긴 채 다시 켜져도 열리게 합니다.
const SHELL = 'signage-shell-v1.8.0';
const FILES = ['/tv', '/tv.css?v=1.8.0', '/textslide.css?v=1.8.0', '/tv.js?v=1.8.0', '/shared.js?v=1.8.0', '/fonts/PretendardVariable.woff2'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('signage-shell-') && k !== SHELL) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/media/')) return; // 이건 화면이 직접 처리
  if (url.pathname === '/tv' || url.pathname === '/tv.html') {
    // 화면 파일: 인터넷 먼저, 안 되면 받아 둔 것
    e.respondWith(fetch(e.request).catch(() => caches.match('/tv')));
    return;
  }
  e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
});
