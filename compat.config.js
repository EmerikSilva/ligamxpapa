/** Navegadores más antiguos en los que la app debe funcionar (2020). */
export const NAVEGADORES = ['es2019', 'chrome80', 'edge80', 'firefox78', 'safari13']

const MEZCLA = /color-mix\(in srgb, (var\([^()]*\)) (\d+)%, (transparent|var\([^()]*\))\)/g
/** Gris translúcido si el color se mezcla con transparente; si no, el color que más pesa. */
export const sinMezcla = v => v.replace(MEZCLA, (_, a, n, b) => (b === 'transparent' ? `rgba(128,128,128,${n / 100})` : n >= 50 ? a : b))

/** Convierte `:is(a, b) c` en `a c, b c`. */
export function sinIs(selector) {
  const m = selector.match(/:is\(([^()]*)\)/)
  return m ? m[1].split(',').flatMap(x => sinIs(selector.replace(m[0], () => x.trim()))) : [selector]
}

/** Añade alternativas para navegadores sin color-mix, :is() ni dvh. Los actuales usan siempre la versión original. */
export const cssCompatible = {
  postcssPlugin: 'css-compatible',
  Once(css, { AtRule }) {
    const decls = []
    css.walkDecls(d => { decls.push(d) }) // aparte, para no recorrer lo que se va añadiendo
    for (const d of decls) {
      if (d.value.includes('color-mix')) {
        const alternativa = sinMezcla(d.value)
        if (alternativa.includes('color-mix')) throw d.error('Mezcla de color sin alternativa para navegadores antiguos')
        if (d.prop.startsWith('--')) {
          // Una variable acepta cualquier texto, así que la versión moderna va aparte y con condición
          const regla = d.parent
          let extra = regla.next()
          if (!extra?.mezclas) {
            extra = new AtRule({ name: 'supports', params: '(color: color-mix(in srgb, red 50%, blue))', source: regla.source })
            extra.mezclas = true
            extra.append(regla.clone({ nodes: [] }))
            regla.after(extra)
          }
          extra.first.append(d.clone())
          d.value = alternativa
        } else d.cloneBefore({ value: alternativa })
      } else if (/\ddvh/.test(d.value)) d.cloneBefore({ value: d.value.replace(/dvh/g, 'vh') })
    }
    css.walkRules(r => {
      if (r.selector.includes(':is(')) r.cloneBefore({ selectors: r.selectors.flatMap(sinIs) })
    })
  },
}
