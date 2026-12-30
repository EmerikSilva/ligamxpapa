import { useState } from 'react'
import Modal from '../ui/Modal'
import TarjetaModal from './TarjetaModal'
import { resumenJornada, ultimaConResultados } from '../../utils/resumen'
import { compartir } from '../../utils/compartir'
import { useApp } from '../../context/AppContext'

export default function ResumenModal({ numero, onClose }) {
  const { currentTorneo, addToast } = useApp()
  const conResultados = currentTorneo.jornadas.filter(j => j.partidos.some(p => p.jugado)).map(j => j.numero).sort((a, b) => b - a)
  const [n, setN] = useState(numero || ultimaConResultados(currentTorneo))
  const [texto, setTexto] = useState(() => resumenJornada(currentTorneo, n))
  const [imagen, setImagen] = useState(false)
  async function enviar() {
    const r = await compartir(texto)
    if (r) addToast(r)
    else if (!navigator.share) addToast('No se pudo copiar. Selecciona el texto y cópialo.', 'error')
  }
  if (imagen) return <TarjetaModal numero={n} onClose={onClose} />
  return (
    <Modal isOpen onClose={onClose} size="modal-sm">
      <div className="modal-header"><h3>Resumen de la jornada</h3></div>
      <div className="modal-body">
        <select className="form-input form-input-sm" aria-label="Jornada" value={n} onChange={e => { setN(Number(e.target.value)); setTexto(resumenJornada(currentTorneo, Number(e.target.value))) }}>
          {conResultados.map(x => <option key={x} value={x}>Jornada {x}</option>)}
        </select>
        <textarea className="form-input resumen-texto" aria-label="Texto del resumen" rows={14} value={texto} onChange={e => setTexto(e.target.value)} />
      </div>
      <div className="modal-footer">
        <button className="btn btn-ghost" onClick={onClose}>Cerrar</button>
        <button className="btn btn-secondary" onClick={() => setImagen(true)}>Crear imagen</button>
        <button className="btn btn-primary" onClick={enviar}>Compartir texto</button>
      </div>
    </Modal>
  )
}
