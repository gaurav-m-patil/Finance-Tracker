const CACHE_NAME = 'fin-center-v4';
const ASSETS = [
    './',
    './index.html',
    './css/app.css',
    './manifest.json',
    './vendor/firebase-app-compat.js',
    './vendor/firebase-firestore-compat.js',
    './data/seed-data.json'
];

// Install and immediately take over
self.addEventListener('install', event => {
    self.skipWaiting();
    event.waitUntil(
        caches.open(CACHE_NAME)
        .then(cache => cache.addAll(ASSETS))
        .catch(err => console.warn('Cache prefetch notice:', err))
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

// Network-First Strategy with immediate bypass for Cloud APIs & Firestore
self.addEventListener('fetch', event => {
    const url = event.request.url;

    // Direct network pass-through for Firestore, Google APIs, and CDN dependencies
    if (url.includes('firestore.googleapis.com') ||
        url.includes('firebaseinstallations.googleapis.com') ||
        url.includes('identitytoolkit.googleapis.com') ||
        url.includes('script.google.com')) {
        return;
    }

    event.respondWith(
        fetch(event.request)
        .then(response => {
            if (response && response.status === 200 && response.type === 'basic') {
                const responseClone = response.clone();
                caches.open(CACHE_NAME).then(cache => cache.put(event.request, responseClone));
            }
            return response;
        })
        .catch(() => {
            // Serve from cache if offline
            return caches.match(event.request);
        })
    );
});
