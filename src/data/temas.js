import { coloresDeEquipo, crearTema } from '../utils/color.js'
import { getTeamById } from './teams.js'

// Los colores de cada tema están en css/temas.css
export const TEMAS = [
  { id: 'cancha',     nombre: 'Cancha',     detalle: 'Blanco y verde sobrio' },
  { id: 'cielo',      nombre: 'Cielo',      detalle: 'Azul con menú oscuro' },
  { id: 'vino',       nombre: 'Vino',       detalle: 'Blanco y guinda' },
  { id: 'grafito',    nombre: 'Grafito',    detalle: 'Gris neutro', oscuro: true },
  { id: 'marino',     nombre: 'Marino',     detalle: 'Azul profundo', oscuro: true },
  { id: 'bosque',     nombre: 'Bosque',     detalle: 'Verde apagado', oscuro: true },
  { id: 'rojo',       nombre: 'Rojo',       detalle: 'Negro con todo en rojo', oscuro: true },
  { id: 'medianoche', nombre: 'Medianoche', detalle: 'Negro puro y violeta', oscuro: true },
]
const INICIAL = TEMAS[0]
export const TEMA_PROPIO_INICIAL = { fondo: '#f4f1ea', acento: '#2f6f8f', menu: '#22333d' }

/** Tema en uso, con sus variables si no viene de la hoja de estilos (el de tu equipo y el creado por ti). */
export function temaResuelto(id, ajustes, propio) {
  if (id === 'equipo' && getTeamById(ajustes.equipo)) return { id, ...crearTema(coloresDeEquipo(getTeamById(ajustes.equipo), ajustes.equipoOscuro), ajustes.neon) }
  if (id === 'propio' && propio) return { id, ...crearTema(propio, ajustes.neon) }
  const t = TEMAS.find(x => x.id === id) || INICIAL
  return { id: t.id, oscuro: !!t.oscuro, vars: {} }
}
