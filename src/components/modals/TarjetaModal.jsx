import { useEffect, useMemo, useState } from 'react'
import Modal from '../ui/Modal'
import Segmento from '../ui/Segmento'
import { getTeamById } from '../../data/teams'
import { crearImagen, tarjetaAciertos, tarjetaGrupo, tarjetaJornada, tarjetaTabla } from '../../utils/tarjeta'
import { compartirImagen } from '../../utils/compartir'
import { useApp } from '../../context/AppContext'

const corto = id => getTeamById(id)?.name

/** Vista previa y envío de una imagen. Con `grupo` muestra su tabla; sin él se elige qué compartir. */
export default function TarjetaModal({ inicial = 'jornada', numero, grupo, onClose }) {
  const { currentTorneo, ajustes, authUser, addToast } = useApp()
  const [tipo, setTipo] = useState(grupo ? 'grupo' : inicial)
  const [elegida, setElegida] = useState(numero)
  const [partido, setPartido] = useState('')
  const [imagen, setImagen] = useState(null)

  const pr = currentTorneo?.pronosticos || {}
  const jornadas = useMemo(() => (currentTorneo?.jornadas || []).filter(j => j.partidos.some(p => p.jugado && (tipo !== 'aciertos' || pr[p.id]))).sort((a, b) => b.numero - a.numero), [currentTorneo, tipo])
  const jornada = jornadas.find(j => j.numero === elegida) || jornadas[0]
  const jugados = jornada?.partidos.filter(p => p.jugado) || []
  const uno = jugados.find(p => String(p.id) === partido)

  const datos = useMemo(() => {
    if (tipo === 'grupo') return tarjetaGrupo(grupo, authUser.id)
    if (tipo === 'tabla') return tarjetaTabla(currentTorneo, ajustes.equipo)
    if (!jornada) return null
    return tipo === 'aciertos' ? tarjetaAciertos(currentTorneo, jornada.numero, authUser.name.split(' ')[0]) : tarjetaJornada(currentTorneo, jornada.numero, uno?.id)
  }, [tipo, jornada, uno, grupo, currentTorneo])

  // Se prepara antes de tocar Compartir: el celular solo abre el menú si la imagen ya está lista
  useEffect(() => {
    let vivo = true, url
    setImagen(null)
    if (datos) crearImagen(datos, `liga-mx-${tipo}`).then(archivo => {
      if (!vivo) return
      url = URL.createObjectURL(archivo)
      setImagen({ archivo, url })
    }).catch(() => vivo && addToast('No se pudo crear la imagen.', 'error'))
    return () => { vivo = false; if (url) URL.revokeObjectURL(url) }
  }, [datos])

  async function enviar() {
    const r = await compartirImagen(imagen.archivo)
    if (r) addToast(r)
  }
  const descripcion = datos && `${datos.titulo}. ${datos.subtitulo}. ${datos.filas.map(f => (f.tipo === 'partido' ? `${corto(f.local)} ${f.marcador} ${corto(f.visitante)}` : `${f.lugar}. ${f.nombre}, ${f.valores.at(-1)}`)).join('; ')}`

  return (
    <Modal isOpen onClose={onClose} size="modal-sm">
      <div className="modal-header"><h3>Imagen para compartir</h3></div>
      <div className="modal-body tarjeta">
        {!grupo && <Segmento etiqueta="Qué compartir" valor={tipo} onChange={setTipo} opciones={[['jornada', 'Resultados'], ['tabla', 'Tabla'], ['aciertos', 'Mis aciertos']]} />}
        {['jornada', 'aciertos'].includes(tipo) && jornada && (
          <div className="input-row">
            <select className="form-input form-input-sm" aria-label="Jornada" value={jornada.numero} onChange={e => { setElegida(Number(e.target.value)); setPartido('') }}>
              {jornadas.map(j => <option key={j.id} value={j.numero}>Jornada {j.numero}</option>)}
            </select>
            {tipo === 'jornada' && <select className="form-input form-input-sm" aria-label="Partido" value={partido} onChange={e => setPartido(e.target.value)}>
              <option value="">Todos los partidos</option>
              {jugados.map(p => <option key={p.id} value={p.id}>{corto(p.localId)} vs {corto(p.visitanteId)}</option>)}
            </select>}
          </div>
        )}
        {!datos ? <p className="cal-vacio">{tipo === 'aciertos' ? 'Aparecerán cuando termine un partido que hayas pronosticado.' : 'Captura un resultado para crear la imagen.'}</p>
          : imagen ? <img src={imagen.url} alt={descripcion} width="1080" height="1350" /> : <div className="tarjeta-espera">Creando la imagen…</div>}
      </div>
      <div className="modal-footer">
        <button className="btn btn-ghost" onClick={onClose}>Cerrar</button>
        <button className="btn btn-primary" disabled={!imagen} onClick={enviar}>Compartir</button>
      </div>
    </Modal>
  )
}
