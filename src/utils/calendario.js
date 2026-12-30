import { aLocal } from './datetime.js'

/* Fechas como 'YYYY-MM-DD'; los cálculos van en UTC para no depender de la zona horaria. */
const aDate = f => new Date(`${f}T12:00:00Z`)
const aTexto = d => d.toISOString().slice(0, 10)

export function hoy() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function sumarDias(f, n) {
  const d = aDate(f)
  d.setUTCDate(d.getUTCDate() + n)
  return aTexto(d)
}

// Se posiciona en el día 1 para que "31 de enero + 1 mes" no salte a marzo
export function sumarMeses(f, n) {
  const d = aDate(`${f.slice(0, 7)}-01`)
  d.setUTCMonth(d.getUTCMonth() + n)
  return aTexto(d)
}

export function diaSemana(f) { return (aDate(f).getUTCDay() + 6) % 7 } // 0 = lunes
export function inicioSemana(f) { return sumarDias(f, -diaSemana(f)) }

export function semanaDe(f) {
  const ini = inicioSemana(f)
  return Array.from({ length: 7 }, (_, i) => sumarDias(ini, i))
}

/** Semanas completas (lunes a domingo) que cubren el mes de la fecha. */
export function semanasDelMes(f) {
  const mes = f.slice(0, 7)
  const semanas = []
  for (let ini = inicioSemana(`${mes}-01`); ini.slice(0, 7) <= mes; ini = sumarDias(ini, 7)) semanas.push(semanaDe(ini))
  return semanas
}

export function fmt(f, opciones) {
  return aDate(f).toLocaleDateString('es-MX', { timeZone: 'UTC', ...opciones })
}

const jugadoPrimero = (a, b) => (a.hora || '99').localeCompare(b.hora || '99')

/** Partido con fecha y hora en la zona del navegador; conserva la hora de la sede si se conoce. */
const enZonaLocal = (p, horaSede) => ({ ...p, ...aLocal(p.fecha, p.hora), horaSede })

// Sedes de Concacaf fuera de la hora del centro de México
const ZONAS_SEDE = [[/Calgary/, 'America/Edmonton'], [/Ottawa|Hamilton/, 'America/Toronto'], [/Kingston/, 'America/Jamaica']]

function horaEnSede({ fecha, hora, estadio }) {
  if (!estadio || !hora) return ''
  const zona = ZONAS_SEDE.find(([sede]) => sede.test(estadio))?.[1]
  if (!zona) return hora
  return new Date(`${fecha}T${hora}:00-06:00`).toLocaleTimeString('es-MX', { timeZone: zona, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
}

export const partidosConcacaf = torneo => (torneo?.concacaf || []).map(p => enZonaLocal(p, horaEnSede(p)))

/**
 * Junta partidos de liga, partidos de Concacaf y eventos en un mapa por día.
 * filtro: 'todo' | 'liga' | 'concacaf' | 'seleccion'; equipo: id o ''.
 */
export function agruparPorDia(torneo, filtro, equipo) {
  const dias = {}
  const dia = f => (dias[f] ||= { liga: [], concacaf: [], eventos: [], jornadas: [] })

  if (filtro === 'todo' || filtro === 'liga') {
    ;(torneo?.jornadas || []).forEach(j => j.partidos.forEach(p => {
      if (!p.fecha || (equipo && p.localId !== equipo && p.visitanteId !== equipo)) return
      const x = enZonaLocal(p, p.horaLocal || p.hora)
      const d = dia(x.fecha)
      d.liga.push({ ...x, jornadaId: j.id, numero: j.numero })
      if (!d.jornadas.includes(j.numero)) d.jornadas.push(j.numero)
    }))
  }
  if (filtro === 'todo' || filtro === 'concacaf') {
    partidosConcacaf(torneo).forEach(p => {
      if (equipo && !p.equipos.includes(equipo)) return
      dia(p.fecha).concacaf.push(p)
    })
  }
  ;(torneo?.eventos || []).forEach(e => {
    if (filtro !== 'todo' && filtro !== (e.tipo === 'liguilla' ? 'liga' : e.tipo)) return
    for (let f = e.desde; f <= e.hasta; f = sumarDias(f, 1)) dia(f).eventos.push(e)
  })

  Object.values(dias).forEach(d => {
    d.liga.sort(jugadoPrimero)
    d.concacaf.sort(jugadoPrimero)
    d.jornadas.sort((a, b) => a - b)
  })
  return dias
}
