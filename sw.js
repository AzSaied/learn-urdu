// Keeps the app itself on the phone. The sound files are kept by speech.js, in their own store, so an update does not fetch them again.
const SHELL = 'urdu-app-3a86812d0a', FILES = ["./","answers.js","app.js","content.js","files.js","fonts/baloo.woff2","fonts/nastaliq.woff2","icons/icon-180.png","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png","iphone.css","manifest.webmanifest","practice.js","progress.js","questions.js","speech.js","start.js","style.css","tiles.js","voice-worker.js","voice/ort-glue-30ed0b5c.mjs"];
addEventListener('install', e => { skipWaiting(); e.waitUntil(caches.open(SHELL).then(c => Promise.all(FILES.map(async f => { const r = await fetch(f, { cache: 'reload' }); if (!r.ok) throw Error(f); await c.put(f, r); })))); });
addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('urdu-app-') && k !== SHELL).map(k => caches.delete(k)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const shell = await caches.open(SHELL), hit = await shell.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true });
    return hit || fetch(e.request);
  })());
});
