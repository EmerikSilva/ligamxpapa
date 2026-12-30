/*
 * Las fechas y horas se guardan en hora del centro de México (UTC-6 todo el año)
 * y se muestran y editan en la zona horaria del navegador.
 */
const dos = n => String(n).padStart(2, '0')

/** Hora del centro → hora del navegador (la fecha puede cambiar de día). */
export function aLocal(fecha, hora) {
  if (!fecha || !hora) return { fecha: fecha || '', hora: hora || '' }
  const d = new Date(`${fecha}T${hora}:00-06:00`)
  if (isNaN(d)) return { fecha, hora }
  return {
    fecha: `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`,
    hora: `${dos(d.getHours())}:${dos(d.getMinutes())}`,
  }
}

/** Hora del navegador → hora del centro, para guardar. */
export function aCentro(fecha, hora) {
  if (!fecha || !hora) return { fecha: fecha || '', hora: hora || '' }
  const d = new Date(`${fecha}T${hora}:00`)
  if (isNaN(d)) return { fecha, hora }
  const iso = new Date(d.getTime() - 6 * 3600 * 1000).toISOString()
  return { fecha: iso.slice(0, 10), hora: iso.slice(11, 16) }
}

let reloj12 = false
export const usarReloj12 = v => { reloj12 = v }

/** Da formato a 'HH:MM' según el ajuste de 12 o 24 horas. */
export function fmtHora(hora) {
  if (!hora || !reloj12) return hora || ''
  const [h, m] = hora.split(':')
  return `${h % 12 || 12}:${m} ${h < 12 ? 'a.m.' : 'p.m.'}`
}

export function zonaHoraria() {
  const parte = new Intl.DateTimeFormat('es-MX', { timeZoneName: 'long' })
    .formatToParts(new Date()).find(p => p.type === 'timeZoneName')
  return parte?.value || Intl.DateTimeFormat().resolvedOptions().timeZone
}

export function fmtDate(fechaCentro, horaCentro) {
  if (!fechaCentro) return ''
  const { fecha, hora } = aLocal(fechaCentro, horaCentro)
  const dia = new Date(`${fecha}T12:00:00`).toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' })
  return hora ? `${dia}, ${fmtHora(hora)}` : dia
}

export function sortKey(p) {
  if (!p.fecha) return '9999-99-99T99:99'
  return `${p.fecha}T${p.hora || '00:00'}`
}
