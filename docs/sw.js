// Cambia VERSIONE a ogni pubblicazione che deve buttare la cache vecchia.
const VERSIONE = 'trono-2';
const LIBRERIE = 'trono-lib-1'; // Firebase e caratteri: indirizzi con versione, non cambiano
const ATTESA = 3000;
const BASE = ['./', 'scarica.html', 'manifest.webmanifest', 'icons/icon-192.png',
  ...['base', 'app', 'onboarding', 'home', 'logsheet', 'classifica', 'persona', 'diario', 'profilo', 'installa'].map(x => `css/${x}.css`),
  ...['app', 'ui', 'badges', 'photo', 'logic', 'config', 'stats', 'store', 'store-demo', 'store-firebase', 'crypto', 'tema', 'installa', 'scarica'].map(x => `js/${x}.js`),
  ...['onboarding', 'home', 'logsheet', 'classifica', 'persona', 'diario', 'profilo'].map(x => `js/views/${x}.js`)];

self.addEventListener('install', e => {
  self.skipWaiting();
  // Uno alla volta: se un file manca, gli altri si salvano lo stesso.
  e.waitUntil(caches.open(VERSIONE).then(c => Promise.allSettled(BASE.map(u => c.add(new Request(u, { cache: 'no-cache' }))))));
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('trono-') && k !== VERSIONE && k !== LIBRERIE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.pathname.endsWith('.apk')) return;
  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith(new URL(self.registration.scope).pathname)) e.respondWith(primaRete(e));
  } else if ((url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(primaCache(request));
  } // tutto il resto (Firestore, Auth) passa senza essere toccato
});

async function primaRete(e) {
  const { request } = e, cache = await caches.open(VERSIONE), radice = new URL(self.registration.scope).pathname, qui = new URL(request.url).pathname;
  const pagina = request.mode === 'navigate' && (qui === radice || qui === radice + 'index.html');
  const rete = fetch(request, { cache: 'no-cache' }).then(async r => {
    if (r.ok && r.status === 200) await cache.put(pagina ? './' : request, r.clone());
    return r;
  });
  e.waitUntil(rete.catch(() => {}));
  const salvata = () => cache.match(pagina ? './' : request, { ignoreSearch: true });
  let t;
  const scaduta = new Promise(ok => { t = setTimeout(ok, ATTESA); });
  try {
    const r = await Promise.race([rete, scaduta]);
    if (r && r.status < 500) return r;
    return (await salvata()) || r || await rete;
  } catch (err) {
    const s = await salvata();
    if (s) return s;
    throw err;
  } finally { clearTimeout(t); }
}
async function primaCache(request) {
  const cache = await caches.open(LIBRERIE), c = await cache.match(request);
  if (c) return c;
  const r = await fetch(request);
  if (r.ok) cache.put(request, r.clone()).catch(() => {});
  return r;
}
