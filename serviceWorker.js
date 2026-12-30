const CACHE_NAME = 'music-manager-cache-v13';
const FILES = ['./', './index.html', './style.css?v=6', './script.js?v=16', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(FILES)));
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(caches.keys().then((names) =>
        Promise.all(names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n)))));
    self.clients.claim();
});

// cache থেকে সাথে সাথে দেখাবে, পেছনে নতুন ফাইল নামাবে। ফায়ারবেস ডেটা cache হবে না।
self.addEventListener('fetch', (event) => {
    const req = event.request;
    const url = new URL(req.url);
    const isStatic = url.origin === self.location.origin ||
        ['www.gstatic.com', 'cdnjs.cloudflare.com', 'cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com', 'unpkg.com'].includes(url.hostname);
    if (req.method !== 'GET' || !isStatic) return;

    event.respondWith(caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(req);
        const fresh = fetch(req).then((res) => {
            if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
            return res;
        });
        if (cached) {
            event.waitUntil(fresh.catch(() => {}));
            return cached;
        }
        return fresh;
    }));
});
