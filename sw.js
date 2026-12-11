/* مذاكرتي — Service Worker
   - صفحة الموقع: الشبكة أولًا (عشان التحديثات تظهر)، ولو مفيش نت تتفتح من الكاش.
   - الأيقونات والملفات الثابتة: من الكاش أولًا.
   - خط Cairo من Google Fonts: يتخزن بعد أول تحميل.
   - ماله علاقة ببياناتك: المهام في localStorage والملفات في IndexedDB ومش بيلمسهم.
   لو غيّرت الأيقونات أو الملفات الثابتة، غيّر رقم CACHE_VERSION. */
const CACHE_VERSION = 'v1';
const CACHE = 'mozakarty-' + CACHE_VERSION;
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './logo.png',
  './favicon.ico',
  './favicon-32.png',
  './favicon-16.png',
  './apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) {
        // لو ملف واحد فشل ما نبوّظش التثبيت كله
        return Promise.all(CORE.map(function (url) {
          return cache.add(url).catch(function () { });
        }));
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys
          .filter(function (k) { return k.indexOf('mozakarty-') === 0 && k !== CACHE; })
          .map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // الصفحة نفسها: الشبكة أولًا ثم الكاش
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(function (res) {
          const copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put('./index.html', copy); });
          return res;
        })
        .catch(function () {
          return caches.match('./index.html').then(function (r) { return r || caches.match('./'); });
        })
    );
    return;
  }

  // الخطوط: من الكاش وتتحدّث في الخلفية
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(CACHE).then(function (cache) {
        return cache.match(req).then(function (cached) {
          const fresh = fetch(req).then(function (res) {
            if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
            return res;
          }).catch(function () { return cached; });
          return cached || fresh;
        });
      })
    );
    return;
  }

  // باقي الملفات من نفس الموقع: الكاش أولًا
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req).then(function (cached) {
        if (cached) return cached;
        return fetch(req).then(function (res) {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(function (c) { c.put(req, copy); });
          }
          return res;
        });
      })
    );
  }
});
