import { useEffect, useMemo, useRef, useState } from 'react'
import { LIGA_MX_TEAMS_ALPHA, getTeamById } from '../data/teams'
import { MODULOS } from '../modules'
import { estadisticas } from '../utils/estadisticas'
import { aLocal, fmtDate } from '../utils/datetime'
import { useApp } from '../context/AppContext'

const plano = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Buscador general. Se abre con Ctrl+K, con / o desde el menú. */
export default function Buscador({ onClose, onIr }) {
  const { currentTorneo, authUser } = useApp()
  const [texto, setTexto] = useState('')
  const [sel, setSel] = useState(0)
  const lista = useRef(null)

  const todo = useMemo(() => {
    const js = [...(currentTorneo?.jornadas || [])].sort((a, b) => a.numero - b.numero)
    return [
      ...LIGA_MX_TEAMS_ALPHA.map(t => ({ t: t.name, d: 'Equipo', k: t.short, ir: `equipos/${t.id}` })),
      ...MODULOS.filter(m => !m.admin || authUser.esAdmin).map(m => ({ t: m.nombre, d: 'Sección', k: m.busca || '', ir: m.id })),
      ...js.map(j => ({ t: `Jornada ${j.numero}`, d: `${j.partidos.filter(p => p.jugado).length} de ${j.partidos.length} jugados`, k: `j${j.numero}`, ir: `jornadas/${j.numero}` })),
      ...estadisticas(currentTorneo).todos.map(x => ({ t: x.jugador, d: `Jugador, ${getTeamById(x.equipo)?.name}`, k: '', ir: 'estadisticas' })),
      ...js.flatMap(j => j.partidos.map(p => ({ t: `${getTeamById(p.localId)?.name} vs ${getTeamById(p.visitanteId)?.name}`, d: `J${j.numero}${p.jugado ? `, ${p.golesLocal}-${p.golesVisitante}` : p.fecha ? `, ${fmtDate(p.fecha, p.hora)}` : ''}`, k: '', ir: p.fecha ? `calendario/${aLocal(p.fecha, p.hora).fecha}` : `jornadas/${j.numero}` }))),
    ].map(x => ({ ...x, b: plano(`${x.t} ${x.k}`).split(/\s+/) }))
  }, [currentTorneo])

  const palabras = plano(texto).split(/\s+/).filter(Boolean)
  // "jornada 1" debe dar la 1 antes que la 10
  const encontrados = palabras.length ? todo.filter(x => palabras.every(w => x.b.some(y => y.startsWith(w)))).map((x, i) => [x, palabras.filter(w => x.b.includes(w)).length, i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(x => x[0]).slice(0, 12)
    : todo.filter(x => x.d === 'Sección')
  const actual = Math.min(sel, encontrados.length - 1)
  useEffect(() => { lista.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }) }, [actual])

  const abrir = x => { if (x) { onIr(x.ir); onClose() } }
  function tecla(e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel(Math.min(encontrados.length - 1, actual + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel(Math.max(0, actual - 1)) }
    else if (e.key === 'Enter') { e.preventDefault(); abrir(encontrados[actual]) }
    else if (e.key === 'Escape') onClose()
  }
  return (
    <div className="buscador-fondo" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="buscador" role="dialog" aria-label="Buscar">
        <input autoFocus className="form-input" type="text" placeholder="Equipo, jornada, partido o sección" aria-label="Buscar" role="combobox" aria-expanded="true" aria-controls="buscador-lista"
          aria-activedescendant={encontrados.length ? `b-${actual}` : undefined} value={texto} onChange={e => { setTexto(e.target.value); setSel(0) }} onKeyDown={tecla} />
        <ul id="buscador-lista" role="listbox" ref={lista}>
          {encontrados.map((x, i) => <li key={`${x.ir}-${x.t}`} id={`b-${i}`} role="option" aria-selected={i === actual} onMouseMove={() => setSel(i)} onClick={() => abrir(x)}><span>{x.t}</span><small>{x.d}</small></li>)}
          {!encontrados.length && <li className="nada">No hay resultados.</li>}
        </ul>
      </div>
    </div>
  )
}
