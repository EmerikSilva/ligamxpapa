const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
const aHex = c => `#${c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')}`
const luz = c => {
  const [r, g, b] = c.map(v => v / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export function contraste(a, b) {
  const [x, y] = [luz(rgb(a)), luz(rgb(b))].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}

/** Aclara u oscurece un color, sin cambiar su tono, hasta que se distinga del fondo. */
export function legibleSobre(color, fondo, minimo = 3.2) {
  const meta = luz(rgb(fondo)) < 0.18 ? 255 : 0
  for (let t = 0; t <= 1; t += 0.06) {
    const c = aHex(rgb(color).map(v => v + (meta - v) * t))
    if (contraste(c, fondo) >= minimo) return c
  }
  return meta ? '#ffffff' : '#000000'
}

const mezcla = (a, b, t) => aHex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * t))
export const esHex = s => /^#[0-9a-f]{6}$/i.test(s || '')

/**
 * Crea un tema completo a partir de tres colores. Los textos y acentos se ajustan
 * hasta alcanzar un contraste legible, sin importar qué colores se elijan.
 */
export function crearTema({ fondo, acento, menu }, neon = false) {
  const oscuro = luz(rgb(fondo)) < 0.18
  // Un fondo de tono medio no deja leer ni en blanco ni en negro: se acerca a un extremo
  const bg = oscuro ? mezcla(fondo, '#000000', Math.min(0.6, luz(rgb(fondo)) * 6)) : mezcla(fondo, '#ffffff', Math.min(0.92, (1 - luz(rgb(fondo))) * 1.4))
  const card = mezcla(bg, '#ffffff', oscuro ? 0.06 : 0.75)
  const cardHover = mezcla(card, oscuro ? '#ffffff' : '#000000', 0.04)
  const tinta = oscuro ? '#f0f1f3' : '#1c2022'
  const peor = [bg, card, cardHover].sort((a, b) => contraste(a, tinta) - contraste(b, tinta))[0]
  const texto = (c, sobre = peor, min = 5) => legibleSobre(c, sobre, min)
  // Los colores se usan también sobre un fondo teñido con ellos mismos, que resta contraste
  const vivo = c => texto(c, peor, 5.6)
  const a = vivo(acento)
  const sideTexto = luz(rgb(menu)) < 0.18 ? '#ffffff' : '#1c2022'
  const vars = {
    '--bg': bg, '--surface': mezcla(bg, card, 0.5), '--card': card, '--card-hover': cardHover,
    '--border': mezcla(card, tinta, 0.12), '--border-md': mezcla(card, tinta, 0.2), '--border-lg': mezcla(card, tinta, 0.36),
    '--text': tinta, '--text-md': texto(mezcla(tinta, card, 0.28), peor, 5.4), '--text-sm': texto(mezcla(tinta, card, 0.38), peor, 4.8),
    '--accent': a, '--on-accent': contraste(a, '#ffffff') >= contraste(a, '#101214') ? '#ffffff' : '#101214',
    '--blue': vivo('#4a86c8'), '--concacaf': vivo('#8a6ac0'),
    '--side': menu, '--side-text': legibleSobre(sideTexto, menu, 7), '--side-text-md': legibleSobre(mezcla(sideTexto, menu, 0.2), menu, 5),
    '--side-borde': mezcla(menu, sideTexto, 0.16), '--side-activo': mezcla(menu, sideTexto, 0.1),
  }
  if (!neon) Object.assign(vars, { '--ok': vivo('#2f8a5b'), '--gold': vivo('#a87a1e'), '--red': vivo('#c9453d'), '--orange': vivo('#c0642c') })
  return { oscuro, vars }
}

/** Tema con los colores de un club. */
export const coloresDeEquipo = (team, oscuro) => {
  const segundo = team.text === '#FFFFFF' ? team.color : team.text
  return oscuro
    ? { fondo: mezcla(team.color, '#0b0c0e', 0.88), acento: segundo, menu: mezcla(team.color, '#0b0c0e', 0.8) }
    : { fondo: mezcla(team.color, '#ffffff', 0.93), acento: team.color, menu: mezcla(luz(rgb(team.color)) > 0.3 && luz(rgb(segundo)) < 0.3 ? segundo : team.color, '#000000', 0.25) }
}

/** Código para compartir un tema: EME-fondo-acento-menú. */
export const codigoDeTema = ({ fondo, acento, menu }) => `EME-${[fondo, acento, menu].map(c => c.slice(1).toUpperCase()).join('-')}`
export function temaDeCodigo(codigo) {
  const m = /^\s*EME-([0-9a-f]{6})-([0-9a-f]{6})-([0-9a-f]{6})\s*$/i.exec(codigo || '')
  return m && { fondo: `#${m[1].toLowerCase()}`, acento: `#${m[2].toLowerCase()}`, menu: `#${m[3].toLowerCase()}` }
}
