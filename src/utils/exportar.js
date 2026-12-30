import { getTeamById } from '../data/teams'
import { crearICS } from './ics'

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

export function descargarICS(torneo, equipo) {
  const { total, texto } = crearICS(torneo, equipo)
  if (total) descargar(`${(equipo ? `${nombre(equipo)} ` : '')}${torneo.nombre}.ics`, texto, 'text/calendar;charset=utf-8')
  return total
}
