/**
 * FishRoute Pro — Service Worker
 * Estrategia: Cache-First para assets estáticos, Network-First para API.
 * Permite uso offline con la última ruta y condiciones guardadas.
 */

const CACHE_NAME     = 'fishroute-v2';
const API_CACHE_NAME = 'fishroute-api-v1';

// Assets del app shell que siempre se cachean
const SHELL_ASSETS = [
  '/',
  '/index.html',
];

// Rutas de la API que se cachean para uso offline
const API_CACHE_PATTERNS = [
  '/api/v2/puertos',
  '/api/v2/historial',
  '/api/v2/embarcaciones',
  '/api/v2/estadisticas',
];

// ── Instalación: cachear app shell ──────────────────────────────────────────
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(SHELL_ASSETS))
  );
  self.skipWaiting();
});

// ── Activación: limpiar caches antiguos ─────────────────────────────────────
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k !== CACHE_NAME && k !== API_CACHE_NAME)
          .map(k => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

// ── Fetch: estrategia según tipo de recurso ─────────────────────────────────
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Solo interceptar GET — POST/PATCH/DELETE nunca se cachean
  if (event.request.method !== 'GET') return;

  // Tiles del mapa: cache-first con TTL implícito
  if (url.hostname.includes('arcgisonline.com') || url.hostname.includes('openseamap.org')) {
    event.respondWith(cacheFirst(event.request, CACHE_NAME));
    return;
  }

  // Llamadas API GET: network-first con fallback a cache
  if (url.pathname.startsWith('/api/v2/')) {
    event.respondWith(networkFirstWithCache(event.request));
    return;
  }

  // Navegación: network-first — si no, tras un deploy se seguiría viendo la versión vieja
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(async () =>
        (await caches.match('/index.html')) ||
        new Response('Offline — sin datos en caché', { status: 503 }))
    );
    return;
  }

  // Scripts y estilos (llevan hash en el nombre): cache-first
  if (event.request.destination === 'script'
      || event.request.destination === 'style') {
    event.respondWith(cacheFirst(event.request, CACHE_NAME));
    return;
  }
});

// ── Helpers ─────────────────────────────────────────────────────────────────

async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    return cached || new Response('Offline — sin datos en caché', { status: 503 });
  }
}

async function networkFirstWithCache(request) {
  const cache = await caches.open(API_CACHE_NAME);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) {
      // Inyectar header para que el cliente sepa que viene de caché
      const headers = new Headers(cached.headers);
      headers.set('X-From-SW-Cache', 'true');
      return new Response(cached.body, { status: cached.status, headers });
    }
    return new Response(JSON.stringify({ error: 'Sin conexión', offline: true }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
