import { getTeamById } from '../data/teams.js'
import { contraste } from './color.js'
import { calculateStandings } from './standings.js'
import { balance, puntosDe } from './pronosticos.js'

/*
 * Imágenes para compartir (1080 x 1350). Primero se arma el contenido y luego se dibuja.
 * Los equipos van con sus colores y siglas, sin escudos: así funciona sin internet.
 */
const ANCHO = 1080, ALTO = 1350, MARGEN = 64
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`
const jornadaDe = (torneo, n) => torneo.jornadas.find(j => j.numero === n)

export function tarjetaJornada(torneo, numero, partidoId) {
  const ps = jornadaDe(torneo, numero).partidos.filter(p => p.jugado && (!partidoId || p.id === partidoId))
  return { titulo: partidoId ? 'Resultado final' : `Resultados de la jornada ${numero}`, subtitulo: partidoId ? `${torneo.nombre}, jornada ${numero}` : torneo.nombre, grande: !!partidoId,
    filas: ps.map(p => ({ tipo: 'partido', local: p.localId, visitante: p.visitanteId, marcador: `${p.golesLocal}-${p.golesVisitante}` })) }
}

export function tarjetaTabla(torneo, equipo) {
  const hasta = Math.max(0, ...torneo.jornadas.filter(j => j.partidos.some(p => p.jugado)).map(j => j.numero))
  return { titulo: 'Tabla de posiciones', subtitulo: `${torneo.nombre}${hasta ? `, jornada ${hasta}` : ''}`, columnas: ['PJ', 'DG', 'Pts'], corte: 8,
    filas: calculateStandings(torneo.jornadas).map((s, i) => ({ tipo: 'lugar', lugar: i + 1, equipo: s.team.id, nombre: s.team.name, valores: [s.pj, s.dg > 0 ? `+${s.dg}` : s.dg, s.pts], marcado: s.team.id === equipo })) }
}

export function tarjetaAciertos(torneo, numero, nombre) {
  const b = balance(torneo), pr = torneo.pronosticos || {}
  const ps = jornadaDe(torneo, numero).partidos.filter(p => p.jugado && pr[p.id])
  const puntos = ps.reduce((n, p) => n + puntosDe(p, pr[p.id]), 0)
  return { titulo: `Los aciertos de ${nombre}`, subtitulo: `${torneo.nombre}: ${plural(puntos, 'punto', 'puntos')} en la jornada ${numero}`,
    numeros: [['Puntos', b.puntos], ['Aciertos', `${b.aciertos} de ${b.contados}`], ['Exactos', b.exactos]],
    filas: ps.map(p => ({ tipo: 'partido', local: p.localId, visitante: p.visitanteId, marcador: `${p.golesLocal}-${p.golesVisitante}`, nota: `Dije ${pr[p.id].l}-${pr[p.id].v}`, puntos: puntosDe(p, pr[p.id]) })) }
}

export function tarjetaGrupo(grupo, yo) {
  const MAX = 12, visibles = grupo.tabla.slice(0, MAX)
  return { titulo: grupo.nombre, subtitulo: `Quiniela, ${grupo.torneoNombre}`, columnas: [`J${grupo.jornada}`, 'Exactos', 'Puntos'], pie: grupo.tabla.length > MAX ? `Y ${grupo.tabla.length - MAX} más` : '',
    filas: visibles.map(f => ({ tipo: 'lugar', lugar: f.lugar, nombre: f.nombre, valores: [f.jornada, f.exactos, f.puntos], marcado: f.uid === yo })) }
}

/** Color de las siglas: el del equipo si se lee; si no, blanco o negro. */
export const colorSiglas = t => (contraste(t.color, t.text) >= 3 ? t.text : contraste(t.color, '#ffffff') >= 4 ? '#ffffff' : '#111111')

const fuente = (px, peso = 600) => `${peso} ${px}px "Libre Franklin", "Segoe UI", sans-serif`

function dibujar(ctx, d, c) {
  const texto = (t, x, y, { px = 34, peso = 600, color = c.text, alinear = 'left', max = 9999 } = {}) => {
    ctx.textAlign = alinear; ctx.textBaseline = 'middle'; ctx.fillStyle = color
    let s = String(t), n = px
    ctx.font = fuente(n, peso)
    while (ctx.measureText(s).width > max && n > px * .72) ctx.font = fuente(--n, peso)
    if (ctx.measureText(s).width > max) { while (s.length > 1 && ctx.measureText(`${s}…`).width > max) s = s.slice(0, -1); s = `${s.trimEnd()}…` }
    ctx.fillText(s, x, y)
  }
  const insignia = (id, x, y, r) => {
    const t = getTeamById(id)
    if (!t) return
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = t.color; ctx.fill()
    ctx.lineWidth = Math.max(2, r * .07); ctx.strokeStyle = c['border-lg']; ctx.stroke()
    texto(t.short, x, y + r * .04, { px: r * .72, peso: 700, color: colorSiglas(t), alinear: 'center', max: r * 1.7 })
  }
  const nombre = id => getTeamById(id)?.name || id
  const medio = ANCHO / 2, der = ANCHO - MARGEN

  ctx.fillStyle = c.bg; ctx.fillRect(0, 0, ANCHO, ALTO)
  ctx.fillStyle = c.accent; ctx.fillRect(0, 0, ANCHO, 210)
  texto(d.titulo, MARGEN, 88, { px: 62, peso: 700, color: c['on-accent'], max: ANCHO - MARGEN * 2 })
  texto(d.subtitulo, MARGEN, 155, { px: 34, peso: 500, color: c['on-accent'], max: ANCHO - MARGEN * 2 })
  let y = 240
  const fin = ALTO - 96

  if (d.numeros) {
    const w = (ANCHO - MARGEN * 2) / d.numeros.length
    d.numeros.forEach(([t, v], i) => {
      texto(v, MARGEN + w * i, y + 48, { px: 64, peso: 700, color: c.accent, max: w - 20 })
      texto(t, MARGEN + w * i, y + 104, { px: 30, peso: 500, color: c['text-md'] })
    })
    y += 150
  }
  const COL = d.filas[0]?.equipo ? 110 : 150
  if (d.columnas) {
    d.columnas.forEach((t, i) => texto(t, der - COL * (d.columnas.length - 1 - i), y + 16, { px: 26, peso: 500, color: c['text-md'], alinear: 'right' }))
    y += 40
  }

  if (d.grande) {
    const [p] = d.filas, cy = (y + fin) / 2
    insignia(p.local, 250, cy - 120, 130); insignia(p.visitante, ANCHO - 250, cy - 120, 130)
    texto(p.marcador.replace('-', ' - '), medio, cy - 120, { px: 120, peso: 700, alinear: 'center', max: 300 })
    texto(nombre(p.local), 250, cy + 70, { px: 46, peso: 700, alinear: 'center', max: 400 })
    texto(nombre(p.visitante), ANCHO - 250, cy + 70, { px: 46, peso: 700, alinear: 'center', max: 400 })
  } else {
    const alto = Math.min(124, (fin - y - (d.pie ? 40 : 0)) / Math.max(1, d.filas.length))
    d.filas.forEach((f, i) => {
      const cy = y + alto * i + alto / 2, r = Math.min(36, alto * .38), px = Math.min(38, alto * .56)
      if (f.marcado) { ctx.fillStyle = c.card; ctx.fillRect(MARGEN - 24, cy - alto / 2, ANCHO - MARGEN * 2 + 48, alto) }
      ctx.fillStyle = i && i === d.corte ? c.accent : c['border-md']
      if (i) ctx.fillRect(MARGEN, y + alto * i - 1, ANCHO - MARGEN * 2, i === d.corte ? 4 : 2)
      if (f.tipo === 'lugar') {
        texto(f.lugar, MARGEN + 46, cy, { px, peso: 700, color: c['text-md'], alinear: 'right' })
        const x = f.equipo ? MARGEN + 82 + r * 2 : MARGEN + 76
        if (f.equipo) insignia(f.equipo, MARGEN + 66 + r, cy, r)
        texto(f.nombre, x, cy, { px, peso: f.marcado ? 700 : 600, max: der - COL * f.valores.length - x + 30 })
        f.valores.forEach((v, k) => texto(v, der - COL * (f.valores.length - 1 - k), cy, { px, peso: k === f.valores.length - 1 ? 700 : 500, alinear: 'right', color: k === f.valores.length - 1 ? c.text : c['text-md'] }))
      } else {
        const cn = f.nota ? cy - alto * .14 : cy
        insignia(f.local, MARGEN + r, cy, r); insignia(f.visitante, der - r, cy, r)
        const max = medio - 90 - (MARGEN + r * 2 + 18)
        texto(nombre(f.local), medio - 90, cn, { px, alinear: 'right', max })
        texto(nombre(f.visitante), medio + 90, cn, { px, max })
        texto(f.marcador, medio, cn, { px: px * 1.2, peso: 700, alinear: 'center', max: 160 })
        if (f.nota) texto(`${f.nota}, ${f.puntos ? `+${plural(f.puntos, 'punto', 'puntos')}` : 'sin puntos'}`, medio, cy + alto * .27, { px: Math.min(27, alto * .27), peso: 500, alinear: 'center', color: f.puntos ? c.ok : c['text-md'] })
      }
    })
    if (d.pie) texto(d.pie, MARGEN, fin - 18, { px: 28, peso: 500, color: c['text-md'] })
  }
  texto('Liga MX by Eme, proyecto personal no oficial', medio, ALTO - 44, { px: 26, peso: 500, color: c['text-md'], alinear: 'center' })
}

/** Dibuja la tarjeta con los colores del tema activo y la entrega como archivo PNG. */
export async function crearImagen(datos, archivo = 'liga-mx') {
  await Promise.all([500, 600, 700].map(p => document.fonts.load(fuente(30, p)))).catch(() => {})
  const css = getComputedStyle(document.documentElement)
  const colores = Object.fromEntries(['bg', 'card', 'text', 'text-md', 'accent', 'on-accent', 'border-md', 'border-lg', 'ok'].map(k => [k, css.getPropertyValue(`--${k}`).trim()]))
  const lienzo = document.createElement('canvas')
  lienzo.width = ANCHO; lienzo.height = ALTO
  dibujar(lienzo.getContext('2d'), datos, colores)
  const blob = await new Promise(r => lienzo.toBlob(r, 'image/png'))
  if (!blob) throw new Error('El navegador no pudo crear la imagen.')
  return new File([blob], `${archivo}.png`, { type: 'image/png' })
}
