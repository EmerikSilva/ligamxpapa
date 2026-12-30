process.env.TZ = 'America/Hermosillo'
import { partido, torneo } from './ayuda.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { preparar } from '../../src/utils/publicados.js'
import { calculateStandings, tablaAlterna } from '../../src/utils/standings.js'
import { aCentro, aLocal } from '../../src/utils/datetime.js'
import { agruparPorDia } from '../../src/utils/calendario.js'
import { estadisticas, golesDe } from '../../src/utils/estadisticas.js'
import { conSupuestos, dificultad, fuerza, queNecesita, simular } from '../../src/utils/proyeccion.js'
import { balance, comenzo, logros } from '../../src/utils/pronosticos.js'
import { resumenJornada } from '../../src/utils/resumen.js'
import { LIGA_MX_TEAMS } from '../../src/data/teams.js'

const clausura = () => preparar({ torneos: [] }).torneos[0]

test('Clausura 2027: 17 jornadas de 9 partidos, cada equipo una vez por jornada', () => {
  const t = clausura()
  assert.equal(t.jornadas.length, 17)
  t.jornadas.forEach(j => assert.equal(new Set(j.partidos.flatMap(p => [p.localId, p.visitanteId])).size, 18))
  assert.equal(new Set(t.jornadas.flatMap(j => j.partidos.map(p => [p.localId, p.visitanteId].sort().join()))).size, 153)
})
test('horarios: del centro a la hora local y de regreso, aunque cambie el día', () => {
  assert.deepEqual(aLocal('2027-01-08', '19:00'), { fecha: '2027-01-08', hora: '18:00' })
  assert.deepEqual(aLocal('2027-01-09', '00:30'), { fecha: '2027-01-08', hora: '23:30' })
  assert.deepEqual(aCentro('2027-01-08', '23:30'), { fecha: '2027-01-09', hora: '00:30' })
  assert.equal(agruparPorDia(clausura(), 'liga', '')['2027-01-08'].liga[0].hora, '18:00')
})
test('tabla: puntos, desempates y versiones alternas', () => {
  const t = torneo([[partido(1, 'america', 'tigres', 3, 0), partido(2, 'leon', 'pumas', 1, 0)], [partido(3, 'tigres', 'america', 1, 1)]])
  const g = calculateStandings(t.jornadas)
  assert.deepEqual(g.slice(0, 3).map(s => [s.team.id, s.pts]), [['america', 4], ['leon', 3], ['tigres', 1]])
  const de = (id, e) => tablaAlterna(t.jornadas, id).find(s => s.team.id === e)
  assert.equal(de('local', 'america').pts, 3); assert.equal(de('visitante', 'america').pts, 1)
  assert.equal(de('mitad1', 'america').pj, 1); assert.equal(de('mitad2', 'america').pj, 1); assert.equal(de('ultimas', 'america').pj, 2)
})
test('goleo, autogoles y suspendidos', () => {
  const a = (tipo, jugador, equipo = 'america', mas = {}) => ({ tipo, jugador, equipo, ...mas })
  const inc = [a('gol', 'Zendejas', 'america', { asistencia: 'Valdés' }), a('penal', ' zendejas '), a('autogol', 'Pérez', 'tigres')]
  assert.deepEqual(golesDe(inc, 'america'), { local: 3, visitante: 0 })
  const t = torneo([...Array.from({ length: 5 }, (_, i) => [partido(i + 1, 'america', 'tigres', 3, 0, { incidencias: [a('amarilla', 'Reyes'), ...(i === 4 ? inc : []), ...(i === 3 ? [a('roja', 'Lora')] : [])] })]), [partido(9, 'america', 'leon')]])
  const e = estadisticas(t)
  assert.equal(e.goleo[0].goles, 2); assert.equal(e.goleo.length, 1); assert.equal(e.asistencias[0].jugador, 'Valdés')
  assert.deepEqual(e.suspendidos.map(s => s.jugador), ['Reyes']) // Lora ya cumplió
})
test('fuerza: suma constante y premia vencer al favorito', () => {
  const t = torneo([[partido(1, 'america', 'puebla', 4, 0)], [partido(2, 'puebla', 'america', 1, 0)]])
  assert.ok(Math.abs(fuerza(t).reduce((s, f) => s + f.valor, 0) - 1500 * 18) <= 2)
  assert.equal(dificultad(calculateStandings([]), 'america', true), null)
  const tabla = calculateStandings(t.jornadas)
  assert.equal(dificultad(tabla, tabla[0].team.id, false).nivel, 'dificil'); assert.equal(dificultad(tabla, tabla[17].team.id, true).nivel, 'facil')
})
test('simulación: suma 800%, es repetible y no toca los datos', () => {
  const t = clausura(), antes = JSON.stringify(t)
  t.jornadas.slice(0, 5).forEach(j => j.partidos.forEach(p => Object.assign(p, { jugado: true, golesLocal: p.localId === 'america' ? 4 : 1, golesVisitante: p.visitanteId === 'america' ? 4 : 1 })))
  const copia = JSON.stringify(t)
  const s = simular(t, { veces: 800, equipo: 'america' }), s2 = simular(t, { veces: 800, equipo: 'america' })
  assert.ok(Math.abs(s.equipos.reduce((n, e) => n + e.entra, 0) - 800) < 1e-6)
  assert.deepEqual(s.equipos, s2.equipos); assert.equal(s.equipos[0].team.id, 'america'); assert.equal(JSON.stringify(t), copia)
  assert.match(queNecesita(t, 'america', s).frase, /América/)
  assert.notEqual(antes, copia)
  const c = conSupuestos(t.jornadas, { [t.jornadas[5].partidos[0].id]: [2, 0], [t.jornadas[0].partidos[0].id]: [9, 9] })
  assert.equal(c[5].partidos[0].golesLocal, 2); assert.notEqual(c[0].partidos[0].golesLocal, 9); assert.equal(JSON.stringify(t), copia)
})
test('qué necesita: clasificado y eliminado', () => {
  const ids = LIGA_MX_TEAMS.map(t => t.id)
  // 9 equipos ganan todo contra otros 9 durante 8 jornadas; falta una
  const js = Array.from({ length: 9 }, (_, r) => ids.slice(0, 9).map((l, i) => partido(r * 9 + i + 1, l, ids[9 + (i + r) % 9], ...(r < 8 ? [2, 0] : []))))
  const t = torneo(js), sim = simular(t, { veces: 200, equipo: ids[17] })
  assert.match(queNecesita(t, ids[17], sim).frase, /ya no puede/)
})
test('pronósticos: puntos, rachas y cierre', () => {
  const t = torneo([[partido(1, 'america', 'tigres', 2, 1), partido(2, 'leon', 'pumas', 0, 0), partido(3, 'atlas', 'puebla', 0, 3)]], { pronosticos: { 1: { l: 2, v: 1 }, 2: { l: 1, v: 1 }, 3: { l: 1, v: 0 } } })
  const b = balance(t)
  assert.deepEqual([b.puntos, b.exactos, b.aciertos, b.mejor, b.racha], [4, 1, 2, 2, 0])
  assert.ok(logros(b).find(l => l.nombre === 'Jornada completa').listo)
  const p = partido(9, 'a', 'b')
  assert.equal(comenzo(p, Date.parse('2027-01-08T18:59:00-06:00')), false); assert.equal(comenzo(p, Date.parse('2027-01-08T19:00:00-06:00')), true)
})
test('resumen de la jornada', () => {
  const t = torneo([[partido(1, 'america', 'tigres', 4, 0), partido(2, 'leon', 'pumas', 0, 1)]])
  const r = resumenJornada(t, 1)
  assert.match(r, /América 4-0 Tigres/); assert.match(r, /goleada fue de América/); assert.match(r, /Pumas UNAM ganó de visita/)
  assert.equal(resumenJornada(torneo([[partido(1, 'leon', 'atlas')]]), 1), '')
})
