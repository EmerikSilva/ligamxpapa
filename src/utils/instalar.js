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
