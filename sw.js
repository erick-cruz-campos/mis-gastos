/* Service worker de PixelWallet.
   Las actualizaciones NO se aplican solas: la versión nueva se descarga en segundo plano
   y espera hasta que el usuario toca "Actualizar". Los datos (localStorage) nunca se tocan aquí. */
const VERSION = '1.22.0';
const C = 'mis-gastos-' + VERSION;
const FILES = ['./', 'index.html', 'app.js', 'nube.js', 'avisos.js', 'manifest.webmanifest', 'manifest-ios.webmanifest', 'vendor/jspdf.umd.min.js', 'vendor/jspdf.plugin.autotable.min.js', 'vendor/xlsx.full.min.js', 'vendor/qrcode.js', 'icons/icon-192.png', 'icons/cartera.png', 'icons/fondo-tarjetas.svg', 'icons/fondo-grafica.svg', 'icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))); });
self.addEventListener('message', e => { if (e.data === 'actualizar') self.skipWaiting(); if (e.data === 'version' && e.source) e.source.postMessage({ version: VERSION }); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('mis-gastos-') && k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('/sw.js')) return;
  // Primero la copia instalada (versión aceptada); si falta, la red.
  e.respondWith(caches.open(C).then(c => c.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(n => { if (n.ok) c.put(e.request, n.clone()); return n; }).catch(() => c.match('index.html')))));
});
// Aviso enviado por el servidor: llega aunque la app esté cerrada
self.addEventListener('push', e => {
  let m = {}; try { m = e.data.json(); } catch (x) {}
  e.waitUntil(self.registration.showNotification(m.t || 'PixelWallet: avisos', { body: m.b || 'Tienes pagos o tareas próximas. Abre la app para verlas.', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: m.g || 'mis-gastos-avisos', renotify: true, data: { url: m.u || './#inicio' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const u = (e.notification.data && e.notification.data.url) || './#inicio';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => { const c = cs.find(x => 'focus' in x); if (c) return c.focus().then(x => x && x.navigate ? x.navigate(u) : x).catch(() => {}); return self.clients.openWindow(u); }));
});
