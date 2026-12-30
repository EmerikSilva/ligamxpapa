let evento = null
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
