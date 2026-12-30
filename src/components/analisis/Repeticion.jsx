import { useEffect, useMemo, useState } from 'react'
import LogoImg from '../ui/LogoImg'
import { calculateStandings } from '../../utils/standings'
import { useApp } from '../../context/AppContext'

const ALTO = 34

/** La tabla jornada por jornada: cada fila se desliza a su nuevo lugar. */
export default function Repeticion() {
  const { currentTorneo, ajustes } = useApp()
  const cuadros = useMemo(() => {
    const js = (currentTorneo?.jornadas || []).filter(j => j.partidos.some(p => p.jugado)).sort((a, b) => a.numero - b.numero)
    return js.map((j, i) => ({ numero: j.numero, tabla: calculateStandings(js.slice(0, i + 1)) }))
  }, [currentTorneo])
  const [i, setI] = useState(0)
  const [corre, setCorre] = useState(false)
  const n = Math.min(i, cuadros.length - 1)
  useEffect(() => {
    if (!corre) return
    if (n >= cuadros.length - 1) { setCorre(false); return }
    const t = setTimeout(() => setI(n + 1), 1100)
    return () => clearTimeout(t)
  }, [corre, n, cuadros.length])
  if (!cuadros.length) return <div className="card grafica-empty"><p>Aún no hay jornadas con resultados.</p></div>
  const { numero, tabla } = cuadros[n]
  const maximo = Math.max(1, cuadros.at(-1).tabla[0].pts)
  const fijas = [...tabla].sort((a, b) => a.team.id.localeCompare(b.team.id)) // mismo orden en el DOM para que se animen
  return (
    <section className="panel">
      <div className="rep-controles">
        <button className="btn btn-primary" onClick={() => { if (!corre && n === cuadros.length - 1) setI(0); setCorre(!corre) }}>{corre ? 'Pausar' : 'Reproducir'}</button>
        <input type="range" min="0" max={cuadros.length - 1} value={n} aria-label="Jornada" aria-valuetext={`Jornada ${numero}`} onChange={e => { setCorre(false); setI(Number(e.target.value)) }} />
        <strong>Jornada {numero}</strong>
      </div>
      <div className="rep-tabla" style={{ height: ALTO * 18 }}>
        <span className="rep-corte" style={{ top: ALTO * 8 }} />
        {fijas.map(s => {
          const pos = tabla.indexOf(s)
          return (
            <div key={s.team.id} className={`rep-fila${s.team.id === ajustes.equipo ? ' mio' : ''}`} style={{ transform: `translateY(${pos * ALTO}px)`, height: ALTO }}>
              <b>{pos + 1}</b><LogoImg team={s.team} /><span>{s.team.name}</span><span className="barra"><i style={{ width: `${s.pts / maximo * 100}%` }} /></span><strong>{s.pts}</strong>
            </div>
          )
        })}
      </div>
    </section>
  )
}
