const CACHE_NAME = 'fin-center-v22';
const ASSETS = [
    './',
    './index.html',
    './manifest.json',
    './vendor/firebase-app-compat.js',
    './vendor/firebase-firestore-compat.js'
];

// Install and immediately take over
self.addEventListener('install', event => {
    self.skipWaiting();
    event.waitUntil(
        caches.open(CACHE_NAME)
        .then(cache => cache.addAll(ASSETS))
    );
});

// Clean up old caches automatically
self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(keys => Promise.all(
            keys.map(key => {
                if (key !== CACHE_NAME) return caches.delete(key);
            })
        ))
    );
    self.clients.claim();
});

// Network-First Strategy (bypass HTTP cache for same-origin updates, fallback to cache offline)
self.addEventListener('fetch', event => {
    if (event.request.method !== 'GET' || event.request.url.includes('firestore.googleapis.com') || event.request.url.includes('firebase')) return;

    const isSameOrigin = event.request.url.startsWith(self.location.origin);
    const networkRequest = isSameOrigin
        ? new Request(event.request.url, { method: 'GET', cache: 'no-cache' })
        : event.request;

    event.respondWith(
        fetch(networkRequest)
        .then(response => {
            if (response && response.ok) {
                const responseClone = response.clone();
                caches.open(CACHE_NAME).then(cache => cache.put(event.request, responseClone));
            }
            return response;
        })
        .catch(() => {
            return caches.match(event.request);
        })
    );
});
