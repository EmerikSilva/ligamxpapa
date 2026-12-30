import { useApp } from '../../context/AppContext'

export default function ToastContainer({ toasts }) {
  const { quitarToast } = useApp()
  return (
    <div className="toast-container" id="toast-container" role="status">
      {toasts.map(t => (
        <div key={t.id} className={`toast ${t.type}`}>
          <span className="toast-dot" />
          {t.msg}
          {t.accion && <button className="toast-accion" onClick={() => { quitarToast(t.id); t.accion.hacer() }}>{t.accion.texto}</button>}
        </div>
      ))}
    </div>
  )
}
