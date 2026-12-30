import { useRef } from 'react'

const limitar = n => String(Math.min(99, Math.max(0, n)))

/** Goles de un equipo: se escriben, se ajustan con los botones o deslizando arriba y abajo. */
export default function Marcador({ id, nombre, valor, onChange }) {
  const toque = useRef(null)
  const actual = valor === '' ? null : Number(valor)
  const sumar = d => onChange(limitar(actual === null ? (d > 0 ? 1 : 0) : actual + d))
  return (
    <div className="marcador-uno">
      <button type="button" aria-label={`Un gol más de ${nombre}`} onClick={() => sumar(1)}>+</button>
      <input type="number" inputMode="numeric" className="score-input" id={id} min="0" max="99" placeholder="0" aria-label={`Goles de ${nombre}`}
        value={valor} onChange={e => onChange(e.target.value === '' ? '' : limitar(Math.trunc(Number(e.target.value))))}
        onTouchStart={e => { toque.current = { y: e.touches[0].clientY, n: actual || 0 } }}
        onTouchMove={e => {
          const pasos = Math.round((toque.current.y - e.touches[0].clientY) / 26)
          if (pasos || toque.current.movio) { toque.current.movio = true; onChange(limitar(toque.current.n + pasos)) }
        }} />
      <button type="button" aria-label={`Un gol menos de ${nombre}`} onClick={() => sumar(-1)}>−</button>
    </div>
  )
}
