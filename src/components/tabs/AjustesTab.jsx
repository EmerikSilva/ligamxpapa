import { useRef } from 'react'
import PerfilForm from '../ajustes/PerfilForm'
import SelectorTema from '../ajustes/SelectorTema'
import { Avisos, Historial, Instalar, Suscripcion } from '../ajustes/Conexiones'
import { MODULOS } from '../../modules'
import { LIGA_MX_TEAMS_ALPHA } from '../../data/teams'
import { zonaHoraria } from '../../utils/datetime'
import { descargarICS, descargarRespaldo } from '../../utils/exportar'
import { useApp } from '../../context/AppContext'

function Interruptor({ clave, titulo, detalle, disabled }) {
  const { ajustes, setAjuste } = useApp()
  return (
    <label className={`ajuste${disabled ? ' inactivo' : ''}`}>
      <span><strong>{titulo}</strong>{detalle && <small>{detalle}</small>}</span>
      <span className="form-toggle">
        <input type="checkbox" role="switch" checked={!disabled && ajustes[clave]} disabled={disabled} onChange={e => setAjuste(clave, e.target.checked)} />
        <span className="toggle-track"><span className="toggle-thumb" /></span>
      </span>
    </label>
  )
}

function Opcion({ clave, titulo, detalle, opciones }) {
  const { ajustes, setAjuste } = useApp()
  return (
    <label className="ajuste">
      <span><strong>{titulo}</strong>{detalle && <small>{detalle}</small>}</span>
      <select className="form-input form-input-sm" value={ajustes[clave]} onChange={e => setAjuste(clave, e.target.value)}>
        {opciones.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </label>
  )
}

export default function AjustesTab({ isActive }) {
  const { temaActivo, ajustes, currentTorneo, torneoData, restaurarDatos, addToast, confirm, logout } = useApp()
  const archivo = useRef(null)
  if (!isActive) return null

  function exportarCalendario() {
    const n = currentTorneo ? descargarICS(currentTorneo, ajustes.equipo) : 0
    addToast(n ? `Archivo con ${n} partidos descargado.` : 'No hay partidos con fecha y hora para exportar.', n ? 'success' : 'error')
  }

  async function restaurar(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    let data
    try { data = JSON.parse(await file.text()) } catch { data = null }
    const valido = Array.isArray(data?.torneos) && data.torneos.every(t => t?.id && typeof t.nombre === 'string' && Array.isArray(t.jornadas) && t.jornadas.every(j => Array.isArray(j?.partidos)))
    if (!valido) { addToast('Ese archivo no es un respaldo válido.', 'error'); return }
    if (!await confirm(`El respaldo tiene ${data.torneos.length} torneos y reemplazará todos tus datos actuales.`, 'Restaurar respaldo', 'Reemplazar')) return
    restaurarDatos(data)
    addToast('Respaldo restaurado.')
  }

  return (
    <div id="tab-ajustes">
      <div className="section-header"><h2 className="section-title">Perfil y ajustes</h2></div>

      <section className="panel"><h3>Mi perfil</h3><PerfilForm /></section>

      <section className="panel">
        <h3>Tema</h3>
        <SelectorTema />
        <Interruptor clave="neon" titulo="Modo neón" disabled={!temaActivo.oscuro}
          detalle={temaActivo.oscuro ? 'Colores intensos y brillo sobre tu tema oscuro.' : 'Elige un tema oscuro para activarlo.'} />
      </section>

      <section className="panel">
        <h3>Pantalla</h3>
        <Opcion clave="texto" titulo="Tamaño del texto" opciones={[['chico', 'Chico'], ['normal', 'Normal'], ['grande', 'Grande']]} />
        <Interruptor clave="compacto" titulo="Vista compacta" detalle="Menos espacio entre filas para ver más partidos." />
        <Interruptor clave="animaciones" titulo="Animaciones" />
        <Opcion clave="moduloInicial" titulo="Al entrar, abrir" opciones={MODULOS.filter(m => !m.oculto && !m.admin).map(m => [m.id, m.nombre])} />
      </section>

      <section className="panel">
        <h3>Partidos</h3>
        <Opcion clave="equipo" titulo="Mi equipo" detalle="Se resalta en la tabla, el calendario y la gráfica."
          opciones={[['', 'Ninguno'], ...LIGA_MX_TEAMS_ALPHA.map(t => [t.id, t.name])]} />
        <Opcion clave="vista" titulo="Vista inicial del calendario" opciones={[['semana', 'Semana'], ['mes', 'Mes'], ['anio', 'Año']]} />
        <Interruptor clave="hora12" titulo="Reloj de 12 horas" detalle={`Los horarios usan tu zona: ${zonaHoraria()}.`} />
        <Interruptor clave="horaEstadio" titulo="Mostrar la hora local del estadio" />
        <Interruptor clave="preguntarSiguiente" titulo="Ofrecer el siguiente partido" detalle="Después de guardar un resultado." />
      </section>

      <section className="panel">
        <h3>Avisos y calendario</h3>
        <Avisos />
        <Suscripcion />
        <Instalar />
      </section>

      <section className="panel"><h3>Historial</h3><Historial /></section>

      <section className="panel">
        <h3>Mis datos</h3>
        <div className="ajuste">
          <span><strong>Descargar los partidos</strong><small>Archivo .ics que no se actualiza, {ajustes.equipo ? 'solo con tu equipo' : 'con todos los partidos'}.</small></span>
          <button className="btn btn-sm btn-secondary" onClick={exportarCalendario}>Descargar</button>
        </div>
        <div className="ajuste">
          <span><strong>Respaldo</strong><small>Todos tus torneos, resultados y ajustes en un archivo.</small></span>
          <span className="ajuste-botones">
            <button className="btn btn-sm btn-secondary" onClick={() => descargarRespaldo(torneoData)}>Descargar</button>
            <button className="btn btn-sm btn-secondary" onClick={() => archivo.current?.click()}>Restaurar</button>
            <input ref={archivo} type="file" accept=".json,application/json" hidden onChange={restaurar} />
          </span>
        </div>
        <div className="ajuste"><span><strong>Sesión</strong></span><button className="btn btn-sm btn-danger-ghost" onClick={logout}>Cerrar sesión</button></div>
      </section>
    </div>
  )
}
