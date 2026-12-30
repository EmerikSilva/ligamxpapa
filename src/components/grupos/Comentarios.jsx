import { useState } from 'react'
import { MAX_COMENTARIO, REACCIONES } from '../../utils/quiniela'
import { useApp } from '../../context/AppContext'

const NOMBRES = { '👍': 'Me gusta', '👏': 'Aplauso', '😂': 'Risa', '🔥': 'Fuego', '😮': 'Sorpresa', '😢': 'Tristeza' }
const cuando = ts => new Date(ts).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

/** Conversación de un partido. `hacer(accion, datos)` llama al servidor y devuelve si salió bien. */
export default function Comentarios({ partido, lista, personas, esCreador, hacer }) {
  const { authUser, confirm } = useApp()
  const [mensaje, setMensaje] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [eligiendo, setEligiendo] = useState(null)

  async function publicar(e) {
    e.preventDefault()
    if (!mensaje.trim() || ocupado) return
    setOcupado(true)
    if (await hacer('comentar', { partido, mensaje })) setMensaje('')
    setOcupado(false)
  }
  const reaccionar = (c, reaccion) => { setEligiendo(null); hacer('reaccionar', { comentario: c.id, reaccion }) }
  const quienes = ids => ids.map(id => personas.get(id) || 'Alguien que ya no está').join(', ')

  return (
    <div className="comentarios">
      {lista.length > 0 && <ul>{lista.map(c => (
        <li key={c.id}>
          <p className="comentario-autor"><strong>{c.nombre}</strong> <time dateTime={new Date(c.ts).toISOString()}>{cuando(c.ts)}</time></p>
          <p>{c.texto}</p>
          <div className="comentario-pie">
            {REACCIONES.filter(r => c.reacciones[r]).map(r => (
              <button key={r} className="reaccion" aria-pressed={c.reacciones[r].includes(authUser.id)} aria-label={`${NOMBRES[r]}: ${c.reacciones[r].length}`} title={quienes(c.reacciones[r])} onClick={() => reaccionar(c, r)}>{r} {c.reacciones[r].length}</button>
            ))}
            <button className="cal-link" aria-expanded={eligiendo === c.id} onClick={() => setEligiendo(eligiendo === c.id ? null : c.id)}>Reaccionar</button>
            {(c.uid === authUser.id || esCreador) && <button className="cal-link" onClick={async () => { if (await confirm('Se borrará para todo el grupo.', 'Borrar comentario', 'Borrar')) hacer('borrarcomentario', { comentario: c.id }) }}>Borrar</button>}
          </div>
          {eligiendo === c.id && <div className="reacciones">{REACCIONES.map(r => <button key={r} aria-label={NOMBRES[r]} title={NOMBRES[r]} onClick={() => reaccionar(c, r)}>{r}</button>)}</div>}
        </li>
      ))}</ul>}
      <form className="input-row" onSubmit={publicar}>
        <input className="form-input" type="text" maxLength={MAX_COMENTARIO} aria-label="Escribe un comentario" placeholder="Escribe un comentario" value={mensaje} onChange={e => setMensaje(e.target.value)} />
        <button className="btn btn-secondary" disabled={!mensaje.trim() || ocupado}>Enviar</button>
      </form>
    </div>
  )
}
