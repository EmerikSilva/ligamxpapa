import { partido, torneo } from './ayuda.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { combinar } from '../../src/utils/combinar.js'
import { deshacer, recortar, registrar } from '../../src/utils/historial.js'
import { aplicarPublicados, preparar } from '../../src/utils/publicados.js'

const copia = x => structuredClone(x)
const base = () => ({ torneoActualId: 't1', tema: 'cancha', torneos: [torneo([[partido(1, 'america', 'tigres'), partido(2, 'leon', 'pumas')], [partido(3, 'tigres', 'leon')]])] })
const poner = (d, id, l, v) => { const p = d.torneos[0].jornadas.flatMap(j => j.partidos).find(x => x.id === id); Object.assign(p, { jugado: true, golesLocal: l, golesVisitante: v }); return p }
const ver = (d, id) => d.torneos[0].jornadas.flatMap(j => j.partidos).find(x => x.id === id)

test('dos dispositivos capturan partidos distintos: se conservan los dos', () => {
  const b = base(), a = copia(b), r = copia(b)
  poner(a, 1, 2, 0); poner(r, 2, 1, 1); r.tema = 'rojo'
  const m = combinar(b, a, r)
  assert.equal(ver(m, 1).golesLocal, 2); assert.equal(ver(m, 2).golesLocal, 1); assert.equal(m.tema, 'rojo')
})
test('el mismo partido: gana lo local completo, sin mezclar goles, y conserva el horario remoto', () => {
  const b = base(), a = copia(b), r = copia(b)
  poner(a, 1, 3, 0); poner(r, 1, 0, 2).hora = '21:00'
  const m = ver(combinar(b, a, r), 1)
  assert.deepEqual([m.golesLocal, m.golesVisitante, m.hora], [3, 0, '21:00'])
})
test('borrar aquí y editar allá conserva la edición; borrar sin cambios allá, borra', () => {
  const b = base(), a = copia(b), r = copia(b)
  a.torneos[0].jornadas.splice(0, 1)
  assert.equal(combinar(b, a, r).torneos[0].jornadas.length, 1)
  poner(r, 1, 1, 0)
  assert.equal(combinar(b, a, r).torneos[0].jornadas.length, 2)
})
test('partidos nuevos con el mismo id en ambos lados no se pierden ni se repiten', () => {
  const b = base(), a = copia(b), r = copia(b)
  a.torneos[0].jornadas[1].partidos.push(partido(500, 'atlas', 'puebla', 1, 0)); a.torneos[0]._np = 501
  r.torneos[0].jornadas[1].partidos.push(partido(500, 'necaxa', 'toluca')); r.torneos[0]._np = 501
  const t = combinar(b, a, r).torneos[0]
  const ps = t.jornadas[1].partidos
  assert.equal(ps.length, 3); assert.equal(new Set(ps.map(p => p.id)).size, 3)
  assert.ok(ps.find(p => p.localId === 'atlas').jugado); assert.ok(t._np > Math.max(...ps.map(p => p.id)))
})
test('dos cuentas nuevas que capturan sobre el Clausura 2027 recién agregado', () => {
  const vacio = { torneoActualId: null, torneos: [] }
  const b = preparar(vacio), a = copia(b), r = copia(b)
  poner(a, 1, 1, 0); poner(r, 2, 2, 2)
  for (const m of [combinar(b, a, r), combinar(vacio, a, r)]) {
    assert.equal(m.torneos.length, 1); assert.equal(m.torneos[0].jornadas.flatMap(j => j.partidos).length, 153)
    assert.ok(ver(m, 1).jugado); assert.ok(ver(m, 2).jugado)
  }
})
test('combinar no cambia nada cuando ambos son iguales', () => { const b = base(); assert.deepEqual(combinar(b, copia(b), copia(b)), { ...b, torneos: [{ ...b.torneos[0], _np: 500, _nj: 50 }] }) })

test('historial: vuelve atrás un resultado sin tocar lo demás', () => {
  const a = base(), b = copia(a); poner(b, 1, 2, 1)
  const { datos, entrada } = registrar(a, b)
  assert.equal(entrada.texto, 'América 2-1 Tigres UANL')
  const c = copia(datos); poner(c, 2, 0, 0)
  const d = deshacer(c, entrada.id)
  assert.equal(ver(d, 1).jugado, false); assert.equal(ver(d, 2).jugado, true)
})
test('historial: recupera jornadas, partidos y torneos borrados', () => {
  const a = base()
  const sinJ = copia(a); sinJ.torneos[0].jornadas.shift()
  let r = registrar(a, sinJ); assert.equal(deshacer(r.datos, r.entrada.id).torneos[0].jornadas.length, 2)
  const sinP = copia(a); sinP.torneos[0].jornadas[0].partidos.pop()
  r = registrar(a, sinP); assert.equal(deshacer(r.datos, r.entrada.id).torneos[0].jornadas[0].partidos.length, 2)
  r = registrar(a, { ...a, torneos: [], torneoActualId: null })
  const v = deshacer(r.datos, r.entrada.id); assert.deepEqual(v.torneos, a.torneos); assert.equal(v.torneoActualId, 't1')
  assert.equal(registrar(a, { ...a, tema: 'rojo' }).entrada, null)
  assert.equal(recortar(Array.from({ length: 60 }, (_, i) => ({ id: i, ts: i, borrado: i % 2 ? {} : undefined }))).filter(e => e.borrado).length, 5)
})

test('publicado: agrega, actualiza horarios, respeta lo capturado y lo borrado', () => {
  const pub = (version, t, mas) => [{ version, torneo: t, conResultados: true, ...mas }]
  const t = torneo([[partido(1, 'america', 'tigres', 2, 0), partido(2, 'leon', 'pumas')]], { id: 'p', nombre: 'Apertura 2027' })
  const d = aplicarPublicados({ torneos: [], torneoActualId: null }, pub(1, t, { activar: true }))
  assert.equal(d.torneoActualId, 'p'); assert.equal(d.torneos[0].jornadas[0].partidos[0].golesLocal, 2)
  const mio = copia(d); Object.assign(mio.torneos[0].jornadas[0].partidos[1], { jugado: true, golesLocal: 5, golesVisitante: 5 })
  const t2 = copia(t); Object.assign(t2.jornadas[0].partidos[1], { hora: '21:00', jugado: true, golesLocal: 1, golesVisitante: 0 })
  const p = aplicarPublicados(mio, pub(2, t2)).torneos[0].jornadas[0].partidos[1]
  assert.deepEqual([p.hora, p.golesLocal], ['21:00', 5])
  assert.equal(aplicarPublicados(mio, pub(1, t2)), mio)
  assert.equal(aplicarPublicados({ ...d, torneos: [] }, pub(3, t2)).torneos.length, 0)
})
