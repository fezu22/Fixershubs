// service-worker.js — FixerHub PWA service worker
const CACHE_NAME    = 'fixerhub-v2';
const STATIC_ASSETS = ['/', '/index.html', '/manifest.json'];
const API_CACHE     = 'fixerhub-api-v2';
const API_BASE      = '/api';

// ── Install: cache app shell ──────────────────────────────────────
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

// ── Activate: clean old caches ───────────────────────────────────
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME && k !== API_CACHE).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// ── Fetch: serve from cache, fallback to network ─────────────────
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Skip non-GET and non-same-origin
  if (event.request.method !== 'GET') return;
  if (url.origin !== location.origin) return;

  // API: network first, cache fallback (short TTL)
  if (url.pathname.startsWith(API_BASE)) {
    event.respondWith(
      fetch(event.request)
        .then(async res => {
          if (res.ok) {
            const clone = res.clone();
            const cache = await caches.open(API_CACHE);
            cache.put(event.request, clone);
          }
          return res;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // Static: cache first, network fallback
  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(async res => {
        if (res.ok) {
          const cache = await caches.open(CACHE_NAME);
          cache.put(event.request, res.clone());
        }
        return res;
      });
    }).catch(() => caches.match('/index.html'))
  );
});

// ── Push notification handler ─────────────────────────────────────
self.addEventListener('push', (event) => {
  if (!event.data) return;
  const data = event.data.json();
  event.waitUntil(
    self.registration.showNotification(data.notification?.title || 'FixerHub', {
      body:    data.notification?.body || '',
      icon:    '/icons/icon-192x192.png',
      badge:   '/icons/badge-72x72.png',
      vibrate: [200, 100, 200],
      tag:     data.data?.type || 'general',
      data:    data.data || {},
      actions: [
        { action:'view', title:'View', icon:'/icons/action-view.png' },
        { action:'dismiss', title:'Dismiss' },
      ],
    })
  );
});

// ── Notification click ────────────────────────────────────────────
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  let url    = '/';
  if (data.type === 'booking')      url = `/bookings/${data.booking_id || ''}`;
  if (data.type === 'message')      url = `/bookings/${data.booking_id || ''}`;
  if (data.type === 'instant_job')  url = '/instant-jobs';
  if (data.type === 'payment')      url = '/earnings';
  if (data.type === 'subscription') url = '/subscriptions';

  event.waitUntil(clients.openWindow(url));
});
