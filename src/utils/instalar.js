let evento = null
export const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
// Los iPad se presentan como Mac, pero tienen pantalla táctil
export const enIphone = () => /iphone|ipad/i.test(navigator.userAgent) || (/mac/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
export const instalable = () => !!evento
export function escucharInstalacion() {
  const poner = e => { evento = e; window.dispatchEvent(new Event('instalable')) }
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); poner(e) })
  window.addEventListener('appinstalled', () => poner(null))
}
export async function instalar() {
  const e = evento
  evento = null
  await e?.prompt()
  window.dispatchEvent(new Event('instalable'))
}

const ua = () => navigator.userAgent
const enAndroid = () => /android/i.test(ua())
/** Páginas abiertas dentro de Instagram, Facebook y otras apps: no permiten instalar ni recibir avisos. */
export const dentroDeOtraApp = () => !instalada() && (
  /FBAN|FBAV|FB_IAB|Instagram|\bLine\/|MicroMessenger|musical_ly|Bytedance|TikTok|Twitter|Snapchat|Pinterest\/|LinkedInApp|WhatsApp\//i.test(ua())
  || (enAndroid() && /; wv\)/.test(ua())) || (enIphone() && /AppleWebKit/.test(ua()) && !/Safari\//.test(ua())))
/** En Android se puede pasar al navegador con un toque; en iPhone solo desde el menú de la otra app. */
export const enlaceAlNavegador = () => (enAndroid() ? `intent://${location.host}/${location.hash}#Intent;scheme=https;action=android.intent.action.VIEW;end` : null)

export function comoInstalar() {
  const u = ua()
  if (enIphone()) return /CriOS|FxiOS|EdgiOS|OPT\//.test(u) ? 'Toca Compartir y luego Agregar a inicio. Si no aparece, abre la página en Safari.' : 'En Safari toca Compartir y luego Agregar a inicio.'
  if (enAndroid()) {
    if (/SamsungBrowser/.test(u)) return 'Abre el menú de abajo, toca Agregar página a y elige Pantalla de inicio.'
    if (/Firefox/.test(u)) return 'Abre el menú de tres puntos y toca Instalar o Agregar a pantalla de inicio.'
    return 'Abre el menú del navegador y toca Instalar app o Agregar a pantalla de inicio.'
  }
  if (/Firefox/.test(u)) return 'Aquí funciona completa, pero Firefox de computadora no siempre permite instalarla. Para tenerla con su icono, ábrela en Chrome o Edge.'
  if (/Macintosh/.test(u) && /Version\/.*Safari/.test(u)) return 'En el menú Archivo elige Agregar al Dock.'
  return 'Búscala en el menú de tu navegador como Instalar app o Agregar a pantalla de inicio.'
}
