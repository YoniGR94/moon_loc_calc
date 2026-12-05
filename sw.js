// שנה את מספר הגרסה (למשל v2, v3) בכל פעם שאתה מעדכן את הקוד ב-GitHub
const CACHE_NAME = 'moon-calc-v1';

const CORE_ASSETS = [
    './',
    './index.html',
    './manifest.json',
    './icon-192.png',
    './icon-512.png'
];

const CDN_ASSETS = [
    'https://cdn.jsdelivr.net/npm/chart.js@4.4.8/dist/chart.umd.min.js'
];

// התקנה: שמירת קבצי הליבה והגרפים בזיכרון המכשיר
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(async (cache) => {
            await Promise.all(
                CORE_ASSETS.map((url) =>
                    fetch(new Request(url, { cache: 'reload' }))
                        .then((res) => (res.ok ? cache.put(url, res) : null))
                        .catch(() => null)
                )
            );
            await Promise.all(
                CDN_ASSETS.map((url) =>
                    cache.add(url).catch(() => null)
                )
            );
        })
    );
    self.skipWaiting();
});

// הפעלה: מחיקת גרסאות ישנות מהזיכרון
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(
                keys
                    .filter((key) => key !== CACHE_NAME)
                    .map((key) => caches.delete(key))
            )
        )
    );
    self.clients.claim();
});

// שליפה: הגשה מהירה מהמטמון (Offline-first), ושמירה דינמית של גופנים/ספריות
self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') return;

    const url = new URL(event.request.url);

    // אריחי מפה חיים דורשים רשת ולא נשמרים במטמון הקבוע
    if (url.hostname.includes('arcgisonline.com')) return;

    event.respondWith(
        caches.match(event.request).then((cachedResponse) => {
            if (cachedResponse) return cachedResponse;

            return fetch(event.request)
                .then((networkResponse) => {
                    const isSameOrigin = url.origin === self.location.origin;
                    const isAllowedCdn =
                        url.hostname.includes('jsdelivr.net') ||
                        url.hostname.includes('cdnjs.cloudflare.com') ||
                        url.hostname.includes('googleapis.com') ||
                        url.hostname.includes('gstatic.com');

                    if (networkResponse && networkResponse.status === 200 && (isSameOrigin || isAllowedCdn)) {
                        const copy = networkResponse.clone();
                        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
                    }
                    return networkResponse;
                })
                .catch(() => {
                    if (event.request.mode === 'navigate') {
                        return caches.match('./index.html');
                    }
                });
        })
    );
});
