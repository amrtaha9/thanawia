/* مذاكرتي — Service Worker
   - صفحة الموقع وملفات التطبيق (CSS/JS): الشبكة أولًا مع revalidation، ولو مفيش نت تتفتح من الكاش.
   - الأيقونات وPDF.js والملفات الثابتة التانية: من الكاش أولًا.
   - خط Cairo من Google Fonts: يتخزن بعد أول تحميل.
   - ماله علاقة ببياناتك: المهام في localStorage والملفات في IndexedDB ومش بيلمسهم.
   لو غيّرت الأيقونات أو الملفات الثابتة، غيّر رقم CACHE_VERSION. */
const CACHE_VERSION = 'v3';
const CACHE = 'mozakarty-' + CACHE_VERSION;
const APP_SHELL = [
  './styles.css',
  './app-01-core.js',
  './app-02-ui-helpers.js',
  './app-03-dates.js',
  './app-04-storage.js',
  './app-05-dialogs-pdf.js',
  './app-06-tasks-logic.js',
  './app-07-screens.js',
  './app-08-files.js',
  './app-09-settings-backup.js',
  './app-10-events-pwa.js',
  './app-11-init.js'
];
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './logo.png',
  './favicon.ico',
  './favicon-32.png',
  './favicon-16.png',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-192.png',
  './icon-maskable-512.png'
];
const NETWORK_FIRST_PATHS = new Set(
  ['./index.html'].concat(APP_SHELL).map(function (url) {
    return new URL(url, self.location.href).pathname;
  })
);

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) {
        // ملفات التطبيق الأساسية (CSS وJS): all-or-nothing عشان النسخة ماتتكسرش
        const requiredPromise = cache.addAll(APP_SHELL.map(function (url) {
          return new Request(url, { cache: 'no-cache' });
        }));
        // باقي الملفات والأيقونات: لو ملف فشل التثبيت يكمل عادي
        const optionalPromise = Promise.all(CORE.map(function (url) {
          return cache.add(url).catch(function () { });
        }));
        return Promise.all([requiredPromise, optionalPromise]);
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

  // الصفحة نفسها: الشبكة أولًا (revalidate) ثم الكاش
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' })
        .then(function (res) {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(function (c) { c.put('./index.html', copy); });
          }
          if (res && res.redirected) {
            return Response.redirect(res.url, 302);
          }
          return res;
        })
        .catch(function () {
          return caches.match('./index.html').then(function (r) { return r || caches.match('./'); });
        })
    );
    return;
  }

  // index.html وstyles.css وكل app-*.js: الشبكة أولًا (revalidate) ثم الكاش
  if (url.origin === self.location.origin && NETWORK_FIRST_PATHS.has(url.pathname)) {
    event.respondWith(
      fetch(new Request(req, { cache: 'no-cache' }))
        .then(function (res) {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(function (c) { c.put(req, copy); });
          }
          return res;
        })
        .catch(function () {
          return caches.match(req);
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

  // باقي الملفات من نفس الموقع (الأيقونات وPDF.js وغيرها): الكاش أولًا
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
