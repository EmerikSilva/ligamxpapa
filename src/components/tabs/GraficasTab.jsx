import { useState, useMemo } from 'react'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
} from 'chart.js'
import { Line } from 'react-chartjs-2'
import { LIGA_MX_TEAMS } from '../../data/teams'
import { calculateStandings } from '../../utils/standings'
import { legibleSobre } from '../../utils/color'
import Segmento from '../ui/Segmento'
import Repeticion from '../analisis/Repeticion'
import { useApp } from '../../context/AppContext'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip)

const liguillaZonePlugin = {
  id: 'liguillaZone',
  beforeDraw(chart) {
    const { ctx, chartArea, scales } = chart
    if (!scales.y || !chartArea) return
    const y1 = scales.y.getPixelForValue(0.5)
    const y8 = scales.y.getPixelForValue(8.5)
    const yTop = Math.min(y1, y8), yBot = Math.max(y1, y8)
    ctx.save()
    ctx.fillStyle = 'rgba(110, 150, 130, 0.12)'
    ctx.fillRect(chartArea.left, yTop, chartArea.right - chartArea.left, yBot - yTop)
    ctx.restore()
  },
}
ChartJS.register(liguillaZonePlugin)

// Nombre corto al final de cada línea; brillo en modo neón
const lineasPlugin = {
  id: 'lineas',
  beforeDatasetDraw({ ctx, options }, { index }, _) {
    ctx.save()
    if (!options.neon) return
    ctx.shadowBlur = 9
    ctx.shadowColor = options.colores[index]
  },
  afterDatasetDraw(chart, { index, meta }) {
    const { ctx, data } = chart
    ctx.restore()
    const punto = meta.data[meta.data.length - 1]
    if (!punto || !chart.isDatasetVisible(index)) return
    const ds = data.datasets[index]
    ctx.save()
    ctx.fillStyle = ds.borderColor
    ctx.font = `600 11px ${ChartJS.defaults.font.family}`
    ctx.textBaseline = 'middle'
    ctx.fillText(ds.corto, punto.x + 9, punto.y)
    ctx.restore()
  },
}

// Chart.js no entiende variables CSS: se leen del tema activo
function opcionesGrafica(colores, neon, animar) {
  const css = getComputedStyle(document.documentElement)
  const v = n => css.getPropertyValue(n).trim()
  return {
  neon, colores,
  layout: { padding: { right: 40 } },
  responsive: true,
  maintainAspectRatio: false,
  scales: {
    y: {
      reverse: true, min: 0.5, max: 18.5,
      // Una marca por posición; con min 0.5 Chart.js las pondría en 0.5, 1.5…
      afterBuildTicks: eje => { eje.ticks = Array.from({ length: 18 }, (_, i) => ({ value: i + 1 })) },
      ticks: {
        stepSize: 1, color: v('--text-md'), font: { size: 11 },
        callback: v => {
          if (!Number.isInteger(v)) return null
          if (v === 1) return '1° '
          if (v === 8) return '8° '
          return `${v}`
        },
      },
      grid:   { color: v('--border') },
      border: { color: v('--border-md') },
    },
    x: {
      ticks:  { color: v('--text-md'), font: { size: 11 } },
      grid:   { color: v('--border') },
      border: { color: v('--border-md') },
    },
  },
  plugins: {
    legend: { display: false },
    tooltip: {
      backgroundColor: v('--card'),
      borderColor: v('--border-md'),
      borderWidth: 1,
      titleColor: v('--text'),
      bodyColor:  v('--text-md'),
      padding: 14,
      itemSort: (a, b) => a.parsed.y - b.parsed.y,
      callbacks: {
        title: items => items[0]?.label || '',
        label: ctx => {
          const pos = ctx.parsed.y
          const zone = pos <= 8 ? ' (Liguilla)' : ''
          return `  ${pos}°  ${ctx.dataset.label}${zone}`
        },
      },
    },
  },
  interaction: { mode: 'index', intersect: false },
  animation: animar ? { duration: 250 } : false,
  }
}

function TeamChip({ team, active, onToggle }) {
  const [err, setErr] = useState(false)
  return (
    <button
      className={`team-chip${active ? ' active' : ''}`}
      title={team.name}
      style={active ? { borderColor: team.color + '40' } : {}}
      onClick={() => onToggle(team.id)}
    >
      {!err && <img src={team.logo} className="chip-logo" alt={team.short} onError={() => setErr(true)} />}
      <span className="chip-name">{team.short}</span>
    </button>
  )
}

export default function GraficasTab({ isActive }) {
  const { currentTorneo, tema, ajustes } = useApp()
  const [vista, setVista] = useState('lineas')
  const [visible, setVisible] = useState(() => new Set(LIGA_MX_TEAMS.map(t => t.id)))

  const { labels, datasets: base } = useMemo(() => {
    const jornadas = (currentTorneo?.jornadas || []).filter(j => j.partidos.some(p => p.jugado)).sort((a, b) => a.numero - b.numero)
    if (!jornadas.length) return { labels: [], datasets: [] }

    const lbls = jornadas.map(j => `J${j.numero}`)
    const history = {}
    LIGA_MX_TEAMS.forEach(t => { history[t.id] = [] })

    for (let i = 0; i < jornadas.length; i++) {
      const standings = calculateStandings(jornadas.slice(0, i + 1))
      LIGA_MX_TEAMS.forEach(t => {
        const pos = standings.findIndex(s => s.team.id === t.id)
        history[t.id].push(pos >= 0 ? pos + 1 : 18)
      })
    }

    const ds = LIGA_MX_TEAMS.map(t => ({
      label: t.name,
      corto: t.short,
      teamId: t.id,
      data: history[t.id],
      borderColor: t.color,
      backgroundColor: t.color + '22',
      borderWidth: 2.5,
      pointRadius: 3,
      pointHoverRadius: 6,
      pointBackgroundColor: t.color,
      tension: 0.3,
      hidden: !visible.has(t.id),
    }))

    return { labels: lbls, datasets: ds }
  }, [currentTorneo, visible])

  function toggleTeam(id) {
    setVisible(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  if (!isActive) return null

  // Los colores oficiales se ajustan al fondo del tema para que ninguna línea se pierda
  const fondo = getComputedStyle(document.documentElement).getPropertyValue('--card').trim()
  const datasets = base.map(d => {
    const color = legibleSobre(d.borderColor, fondo)
    return { ...d, borderColor: color, pointBackgroundColor: color, backgroundColor: color, borderWidth: d.teamId === ajustes.equipo ? 5 : 2.25, order: d.teamId === ajustes.equipo ? 0 : 1 }
  })

  return (
    <div className="tab-panel active" id="tab-graficas">
      <div className="section-header">
        <h2 className="section-title">Evolución de Posiciones</h2>
        <Segmento opciones={[['lineas', 'Gráfica'], ['repeticion', 'Repetición']]} valor={vista} onChange={setVista} etiqueta="Vista" />
      </div>
      {vista === 'repeticion' ? <Repeticion /> : <>
        <div className="grafica-presets">
          <button className="btn btn-sm btn-secondary" id="btn-graf-todos"
            onClick={() => setVisible(new Set(LIGA_MX_TEAMS.map(t => t.id)))}>
            Todos
          </button>
          <button className="btn btn-sm btn-secondary" id="btn-graf-top8"
            onClick={() => {
              const standings = calculateStandings(currentTorneo?.jornadas || [])
              setVisible(new Set(standings.slice(0, 8).map(s => s.team.id)))
            }}>
            Top 8
          </button>
          <button className="btn btn-sm btn-secondary" id="btn-graf-ninguno"
            onClick={() => setVisible(new Set())}>
            Ninguno
          </button>
        </div>

      <div className="card grafica-card">
        {labels.length > 0 ? (
          <div className="grafica-chart-wrap" id="grafica-chart-wrap">
            <Line
              id="grafica-canvas"
              data={{ labels, datasets }}
              key={`${tema}${ajustes.neon}`}
              plugins={[lineasPlugin]}
              options={opcionesGrafica(datasets.map(d => d.borderColor), document.documentElement.hasAttribute('data-neon'), ajustes.animaciones)}
              updateMode="none"
            />
          </div>
        ) : (
          <div className="grafica-empty" id="grafica-empty">
            <p>Aún no hay jornadas con resultados.</p>
          </div>
        )}

        <div className="grafica-teams-wrap">
          <p className="grafica-teams-label">Filtrar equipos</p>
          <div className="grafica-teams" id="grafica-teams">
            {LIGA_MX_TEAMS.map(t => (
              <TeamChip key={t.id} team={t} active={visible.has(t.id)} onToggle={toggleTeam} />
            ))}
          </div>
        </div>
      </div>
      </>}
    </div>
  )
}
