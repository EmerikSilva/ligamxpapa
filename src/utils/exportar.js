import { getTeamById } from '../data/teams'

function descargar(nombre, contenido, tipo) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }))
  const a = Object.assign(document.createElement('a'), { href: url, download: nombre })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function descargarRespaldo(data) {
  descargar(`liga-mx-respaldo-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data, null, 2), 'application/json')
}

const nombre = x => getTeamById(x)?.name || x
const limpio = s => String(s).replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, ' ')
const utc = ms => `${new Date(ms).toISOString().slice(0, 19).replace(/[-:]/g, '')}Z`

/** Partidos con fecha y hora en formato iCalendar (Google, Apple y Outlook). */
export function crearICS(torneo, equipo) {
  const partidos = [
    ...torneo.jornadas.flatMap(j => j.partidos.map(p => ({ ...p, uid: `j${j.numero}-${p.localId}-${p.visitanteId}`, local: p.localId, visitante: p.visitanteId, nota: `Jornada ${j.numero}`, equipos: [p.localId, p.visitanteId] }))),
    ...(torneo.concacaf || []).map(p => ({ ...p, uid: p.id, nota: `Concacaf, ${p.ronda}, ${p.leg}` })),
  ].filter(p => p.fecha && p.hora && (!equipo || p.equipos.includes(equipo)))
  const eventos = partidos.flatMap(p => {
    const ini = Date.parse(`${p.fecha}T${p.hora}:00-06:00`)
    return ['BEGIN:VEVENT', `UID:${torneo.id}-${p.uid}@liga-mx-by-eme`, `DTSTAMP:${utc(Date.now())}`, `DTSTART:${utc(ini)}`, `DTEND:${utc(ini + 2 * 3600e3)}`,
      `SUMMARY:${limpio(`${nombre(p.local)} vs ${nombre(p.visitante)}`)}`, `LOCATION:${limpio(p.estadio || '')}`, `DESCRIPTION:${limpio(p.nota)}`, 'END:VEVENT']
  })
  return { total: partidos.length, texto: ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Liga MX by Eme//ES', 'CALSCALE:GREGORIAN', ...eventos, 'END:VCALENDAR', ''].join('\r\n') }
}

export function descargarICS(torneo, equipo) {
  const { total, texto } = crearICS(torneo, equipo)
  if (total) descargar(`${(equipo ? `${nombre(equipo)} ` : '')}${torneo.nombre}.ics`, texto, 'text/calendar;charset=utf-8')
  return total
}
