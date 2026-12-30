import { useRef } from 'react'

/** Deslizar a los lados con el dedo. Ignora los movimientos verticales, que son para bajar la página. */
export function useDeslizar(alMover) {
  const ini = useRef(null)
  return {
    onTouchStart: e => { ini.current = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null },
    onTouchEnd: e => {
      if (!ini.current) return
      const dx = e.changedTouches[0].clientX - ini.current[0], dy = e.changedTouches[0].clientY - ini.current[1]
      ini.current = null
      if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.8) alMover(dx < 0 ? 1 : -1)
    },
  }
}
