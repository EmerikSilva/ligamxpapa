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
