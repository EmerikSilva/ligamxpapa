import { leer } from './almacen.js'
import { PUBLICADOS } from './comun.js'
import { CLAUSURA_2027_ID, esClausura2027 } from '../src/data/clausura2027.js'
import { preparar } from '../src/utils/publicados.js'
import { partidosDe } from '../src/utils/quiniela.js'

/** Torneos con calendario común para todas las cuentas: el Clausura 2027 y los que publicó el administrador. */
export async function oficiales() {
  const lista = (await leer(PUBLICADOS))?.datos.lista || []
  const r = lista.map(p => ({ id: esClausura2027(p.torneo) ? CLAUSURA_2027_ID : p.torneo.id, nombre: p.torneo.nombre, torneo: p.torneo, conResultados: p.conResultados }))
  const semilla = preparar({ torneos: [] }).torneos[0]
  const pub = r.find(t => t.id === CLAUSURA_2027_ID)
  if (!pub) return [{ id: semilla.id, nombre: semilla.nombre, torneo: semilla, conResultados: false }, ...r]
  return r
}

export async function torneoOficial(id) {
  const t = (await oficiales()).find(x => x.id === id)
  return t && { id: t.id, nombre: t.nombre, partidos: partidosDe(t.torneo, t.conResultados) }
}

/** El mismo torneo dentro de los datos de una cuenta. */
export const mismoTorneo = (datos, id) => datos?.torneos?.find(t => t.id === id) || (id === CLAUSURA_2027_ID ? datos?.torneos?.find(esClausura2027) : null) || null
