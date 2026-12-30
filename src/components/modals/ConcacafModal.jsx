import { useState } from 'react'
import Modal from '../ui/Modal'
import { getTeamById } from '../../data/teams'
import { useApp } from '../../context/AppContext'

const nombre = x => getTeamById(x)?.name || x

/** Captura del marcador de un partido de Concacaf Champions Cup. */
export default function ConcacafModal({ partido, onClose }) {
  const { currentTorneo, updateCurrentTorneo, addToast } = useApp()
  const [golesL, setGolesL] = useState(partido.golesLocal ?? '')
  const [golesV, setGolesV] = useState(partido.golesVisitante ?? '')

  function guardar(update, msg) {
    updateCurrentTorneo({
      ...currentTorneo,
      concacaf: currentTorneo.concacaf.map(p => (p.id === partido.id ? { ...p, ...update } : p)),
    })
    addToast(msg)
    onClose()
  }

  function handleSave() {
    if (golesL === '' || golesV === '') { addToast('Ingresa el marcador de ambos equipos.', 'error'); return }
    guardar(
      { golesLocal: Number(golesL), golesVisitante: Number(golesV), jugado: true },
      `${nombre(partido.local)} ${golesL} – ${golesV} ${nombre(partido.visitante)}`
    )
  }

  return (
    <Modal isOpen onClose={onClose} size="modal-sm">
      <div className="modal-header"><h3>Concacaf: {partido.ronda}, {partido.leg.toLowerCase()}</h3></div>
      <div className="modal-body">
        {[[partido.local, golesL, setGolesL], [partido.visitante, golesV, setGolesV]].map(([equipo, goles, setGoles]) => (
          <label key={equipo} className="cc-score-row">
            <span>{nombre(equipo)}</span>
            <input type="number" min="0" max="99" className="score-input" placeholder="0"
              value={goles} onChange={e => setGoles(e.target.value)} />
          </label>
        ))}
      </div>
      <div className="modal-footer modal-footer-split">
        {partido.jugado
          ? <button className="btn btn-danger-ghost btn-sm"
              onClick={() => guardar({ golesLocal: null, golesVisitante: null, jugado: false }, 'Resultado eliminado.')}>Limpiar</button>
          : <span />}
        <div className="modal-footer-right">
          <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" onClick={handleSave}>Guardar</button>
        </div>
      </div>
    </Modal>
  )
}
