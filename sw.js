// 離線支援:先用快取立即開啟,同時在背景更新,下次開啟就是新版。
const CACHE = 'guess-game-v9';
const FONT = 'fonts/round-black.woff2';
const FILES = [
  './', 'manifest.webmanifest', FONT, 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'css/base.css', 'css/screens.css', 'css/game.css', 'css/editor.css', 'css/tour.css', 'vendor/gsap.min.js',
  'js/main.js', 'js/audio.js', 'js/color.js', 'js/decks.js', 'js/custom-decks.js', 'js/deck-text.js', 'js/llm-prompt.js', 'js/share.js', 'js/device.js', 'js/fit-text.js', 'js/motion.js',
  'js/picker.js', 'js/session.js', 'js/settings.js', 'js/stage.js', 'js/storage.js', 'js/tilt.js', 'js/tour-content.js', 'js/tour-motion.js',
  'js/screens/deck-info.js', 'js/screens/editor.js', 'js/screens/game.js', 'js/screens/home.js', 'js/screens/results.js', 'js/screens/settings-screen.js', 'js/screens/tour.js',
  'dont/', 'css/dont.css', 'js/dont/main.js', 'js/dont/game.js', 'js/dont/hold.js', 'data/dont.json',
  'data/index.json',
];

async function install() {
  const cache = await caches.open(CACHE);
  await cache.addAll(FILES);
  const { decks } = await (await cache.match('data/index.json')).json();
  await cache.addAll(decks.map((id) => `data/${id}.json`));
  await self.skipWaiting();
}

async function activate() {
  const names = await caches.keys();
  const outdated = names.filter((name) => name.startsWith('guess-game-') && name !== CACHE);
  await Promise.all(outdated.map((name) => caches.delete(name)));
  await self.clients.claim();
}

async function refresh(request) {
  const response = await fetch(request.url, { cache: 'no-cache' });
  if (response.ok) await (await caches.open(CACHE)).put(request, response.clone());
  return response;
}

async function respond(event) {
  const cached = await caches.match(event.request, { ignoreSearch: true });
  if (!cached) return refresh(event.request);
  if (!event.request.url.endsWith(FONT)) {
    event.waitUntil(refresh(event.request).catch(() => console.info('離線中,使用快取')));
  }
  return cached;
}

self.addEventListener('install', (event) => event.waitUntil(install()));
self.addEventListener('activate', (event) => event.waitUntil(activate()));
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method === 'GET' && new URL(request.url).origin === location.origin) event.respondWith(respond(event));
});
