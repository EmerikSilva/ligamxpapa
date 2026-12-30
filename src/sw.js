/* Service worker. ARCHIVOS y VERSION se escriben al compilar (vite.config.js). */
const VERSION = '__VERSION__'
const ARCHIVOS = __ARCHIVOS__
const APP = `app-${VERSION}`
const EXTERNOS = 'externos-1' // escudos y tipografía

self.addEventListener('install', e => e.waitUntil(caches.open(APP).then(c => c.addAll(ARCHIVOS))))
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== APP && k !== EXTERNOS) await caches.delete(k)
  await self.clients.claim()
})()))

const externo = u => /(^|\.)(espncdn\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(u.hostname)

self.addEventListener('fetch', e => {
  const { request } = e
  const url = new URL(request.url)
  if (request.method !== 'GET') return
  if (externo(url)) {
    e.respondWith(caches.open(EXTERNOS).then(async c => {
      const guardado = await c.match(request, { ignoreVary: true })
      const red = fetch(request).then(r => { if (r.ok || r.type === 'opaque') c.put(request, r.clone()); return r })
      if (guardado) { red.catch(() => {}); return guardado }
      return red
    }))
    return
  }
  // La API siempre va a la red: sin conexión, la app usa los datos del dispositivo
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return
  if (request.mode === 'navigate') e.respondWith(fetch(request).catch(() => caches.match('/index.html')))
  else e.respondWith(caches.match(request, { ignoreSearch: true, ignoreVary: true }).then(r => r || fetch(request)))
})

self.addEventListener('push', e => {
  let m = {}
  try { m = e.data.json() } catch { /* aviso sin contenido */ }
  self.navigator.setAppBadge?.().catch(() => {}) // punto en el icono hasta que se abra la app
  e.waitUntil(self.registration.showNotification(m.titulo || 'Liga MX by Eme', { body: m.texto || '', icon: '/icono-192.png', badge: '/icono-aviso.png', tag: m.id, data: { url: m.url || '/' } }))
})
self.addEventListener('notificationclick', e => {
  e.notification.close()
  const destino = new URL(e.notification.data?.url || '/', self.location.origin).href
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(async vs => {
    // Safari y Firefox pueden negarse a mover una ventana abierta
    if (vs[0]) try { await vs[0].focus(); return await vs[0].navigate(destino) } catch { /* se abre otra */ }
    return self.clients.openWindow(destino)
  }))
})
