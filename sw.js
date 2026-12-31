/* =====================================================
   LCU FindMe — Service Worker (PWA)
   Fast caching, offline support, and app shell resilience.
   ===================================================== */

const CACHE_NAME = 'lcu-findme-cache-v6.3';
const STATIC_ASSETS = [
  './',
  './favicon.ico',
  './favicon-48x48.png',
  './index.html',
  './cinematicIntro.css',
  './cinematicIntro.js',
  './dashboard.html',
  './staff.html',
  './report.html',
  './emergency.html',
  './emergency-case.html',
  './item.html',
  './claim-next-steps.html',
  './admin.html',
  './slip.html',
  './style.css',
  './dashboard.css',
  './app.js',
  './facultyCatalog.js',
  './chat.js',
  './historyExport.js',
  './myReportsTracker.js',
  './logoLoader.js',
  './verificationPass.js',
  './custodyTimeline.js',
  './emergency.js',
  './dashboard.js',
  './staff.js',
  './report.js',
  './item.js',
  './admin.js',
  './qrGenerator.js',
  './manifest.json',
  './logo.png',
  './logo-shield.png',
  './icon-192.png',
  './icon-512.png',
  './senate-bg.jpg',
  './assets/faculties/college-of-medicine.jpg',
  './assets/faculties/faculty-of-nursing.jpg',
  './assets/faculties/faculty-of-dentistry.jpg',
  './assets/faculties/faculty-of-natural-applied-sciences.jpg',
  './assets/faculties/faculty-of-social-sciences.jpg',
  './assets/faculties/faculty-of-law.jpg',
  './assets/faculties/faculty-of-arts-education.jpg',
  './assets/faculties/faculty-of-environmental-design.jpg'
];

// Install: Pre-cache core app shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch((err) => {
        console.warn('Some static assets could not be cached immediately:', err);
      });
    }).then(() => self.skipWaiting())
  );
});

// Activate: Clean up outdated caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((name) => {
          if (name !== CACHE_NAME) {
            return caches.delete(name);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch: Stale-While-Revalidate for static assets, Network-First for API calls
self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);

  // If API call: Network First, no long-term caching to keep listings live
  if (url.pathname.includes('/api/')) {
    event.respondWith(
      fetch(req).catch(() => {
        return new Response(
          JSON.stringify({
            message: 'You are currently offline. Please check your network connection.',
            offline: true
          }),
          {
            headers: { 'Content-Type': 'application/json' },
            status: 503
          }
        );
      })
    );
    return;
  }

  // HTML navigations, JS, and CSS: Network-First so mobile users immediately see pushed updates
  const isCodeOrDoc = req.mode === 'navigate' ||
    /\.(html|js|css)$/i.test(url.pathname) ||
    url.pathname === '/' ||
    url.pathname.endsWith('/');

  if (isCodeOrDoc) {
    event.respondWith(
      fetch(req).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, responseToCache));
        }
        return networkResponse;
      }).catch(() => {
        return caches.match(req).then((cached) => {
          if (cached) return cached;
          if (req.mode === 'navigate') {
            return caches.match('./dashboard.html') || caches.match('./index.html');
          }
        });
      })
    );
    return;
  }

  // Binary static assets (logos, icons, background images): Cache First with background update
  event.respondWith(
    caches.match(req).then((cachedResponse) => {
      if (cachedResponse) {
        fetch(req).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(req, networkResponse.clone());
            });
          }
        }).catch(() => { });
        return cachedResponse;
      }

      return fetch(req).then((networkResponse) => {
        if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
          return networkResponse;
        }
        const responseToCache = networkResponse.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(req, responseToCache);
        });
        return networkResponse;
      });
    })
  );
});
