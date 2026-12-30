import { lazy } from 'react'

/*
 * Registro de módulos. Cada uno se carga por separado, tiene su propia
 * dirección (#/id) y aparece solo en el menú lateral.
 * Para agregar uno basta con añadirlo a esta lista.
 */
const ico = d => <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fillRule="evenodd" clipRule="evenodd" d={d} /></svg>

// Con mala señal una descarga puede cortarse: se intenta otra vez antes de mostrar el error
const cargar = traer => lazy(() => traer().catch(() => new Promise(r => setTimeout(r, 1000)).then(traer)))

export const MODULOS = [
  { id: 'inicio', nombre: 'Inicio', grupo: 'Torneo', Componente: cargar(() => import('../components/tabs/InicioTab')),
    icono: ico('M10 2.500L2.500 9H4.500v8h4v-5h3v5h4V9h2L10 2.500z') },
  { id: 'calendario', nombre: 'Calendario', grupo: 'Torneo', Componente: cargar(() => import('../components/tabs/CalendarioTab')),
    icono: ico('M6 2v2H3v13h14V4h-3V2h-1.5v2h-5V2H6zM4.500 8h11v7.500h-11V8z') },
  { id: 'jornadas', nombre: 'Jornadas', grupo: 'Torneo', Componente: cargar(() => import('../components/tabs/JornadasTab')),
    icono: ico('M3 3h14v5H3V3zm1.5 1.5v2h11v-2h-11zM3 9.5h14v7H3v-7zM4.5 11v4h11v-4h-11z') },
  { id: 'tabla', nombre: 'Tabla', grupo: 'Torneo', Componente: cargar(() => import('../components/tabs/TablaTab')),
    icono: ico('M3 4h14v2.5H3V4zm0 4.75h14v2.5H3v-2.5zm0 4.75h14V16H3v-2.5z') },
  { id: 'liguilla', nombre: 'Liguilla', grupo: 'Torneo', Componente: cargar(() => import('../components/tabs/LiguillaTab')),
    icono: ico('M3 3h6v5.250h3V9.250h5v1.500h-5v1H9V17H3v-1.500h4.500v-11H3V3z') },
  { id: 'concacaf', nombre: 'Concacaf', grupo: 'Torneo', Componente: cargar(() => import('../components/tabs/ConcacafTab')),
    icono: ico('M10 2a8 8 0 100 16 8 8 0 000-16zM4 9.250h2.500c.1-1.600.4-3 .9-4.200A6.500 6.500 0 004 9.250zm4 0h4c-.2-3.300-1.200-5.500-2-5.700-.8.2-1.800 2.400-2 5.700zm5.500 0H16a6.500 6.500 0 00-3.400-4.200c.5 1.200.8 2.600.9 4.200zM4 10.750a6.500 6.500 0 003.400 4.200c-.5-1.200-.8-2.600-.9-4.200H4zm4 0c.2 3.300 1.200 5.500 2 5.700.8-.2 1.800-2.400 2-5.700H8zm5.500 0c-.1 1.600-.4 3-.9 4.200a6.500 6.500 0 003.400-4.200h-2.500z') },
  { id: 'pronosticos', nombre: 'Pronósticos', grupo: 'Juego', busca: 'logros retos', Componente: cargar(() => import('../components/tabs/PronosticosTab')),
    icono: ico('M10 2l2.300 5 5.200.500-3.900 3.500 1.100 5.500L10 13.700 5.300 16.500l1.100-5.500L2.500 7.500 7.700 7 10 2z') },
  { id: 'grupos', nombre: 'Grupos', grupo: 'Juego', busca: 'quiniela amigos comentarios invitar', Componente: cargar(() => import('../components/tabs/GruposTab')),
    icono: ico('M7 4a3 3 0 110 6 3 3 0 010-6zm6.500 1a2.500 2.500 0 110 5 2.500 2.500 0 010-5zM1.500 16c0-3 2.500-4.500 5.500-4.500s5.500 1.500 5.500 4.500H1.500zm12.500 0c0-1.700-.6-3.100-1.600-4.200.4-.1.700-.1 1.100-.1 2.800 0 5 1.300 5 4.300H14z') },
  { id: 'simulador', nombre: 'Simulador', grupo: 'Juego', busca: 'probabilidad fuerza', Componente: cargar(() => import('../components/tabs/SimuladorTab')),
    icono: ico('M3 5h9v2H3V5zm11-1.500h2V9h-2V3.500zM3 13h3v2H3v-2zm5-1.500h2V17H8v-5.500zm4 1.500h5v2h-5v-2z') },
  { id: 'equipos', nombre: 'Equipos', grupo: 'Análisis', busca: 'clubes ficha', Componente: cargar(() => import('../components/tabs/EquiposTab')),
    icono: ico('M10 2l7 2.500V10c0 4-3 6.800-7 8-4-1.200-7-4-7-8V4.500L10 2zm0 2.100L5 5.900V10c0 2.800 2 4.800 5 5.900V4.100z') },
  { id: 'estadisticas', nombre: 'Estadísticas', grupo: 'Análisis', busca: 'goleo goleadores asistencias tarjetas suspendidos', Componente: cargar(() => import('../components/tabs/EstadisticasTab')),
    icono: ico('M3 3h2v12h12v2H3V3zm4 6h2v4H7V9zm4-4h2v8h-2V5zm4 3h2v5h-2V8z') },
  { id: 'graficas', nombre: 'Gráficas', grupo: 'Análisis', Componente: cargar(() => import('../components/tabs/GraficasTab')),
    icono: ico('M3 11h3.500v6H3v-6zm5.250-4h3.500v10h-3.500V7zM13.500 3H17v14h-3.500V3z') },
  { id: 'admin', nombre: 'Administración', admin: true, grupo: 'Sitio', Componente: cargar(() => import('../components/tabs/AdminTab')),
    icono: ico('M3 4h14v3H3V4zm0 4.500h14v3H3v-3zM3 13h14v3H3v-3z') },
  // No salen en el menú: se abren desde el perfil y desde Inicio
  { id: 'ajustes', nombre: 'Perfil y ajustes', oculto: true, busca: 'tema historial respaldo avisos', Componente: cargar(() => import('../components/tabs/AjustesTab')) },
  { id: 'pantalla', nombre: 'Pantalla grande', oculto: true, busca: 'television tv', Componente: cargar(() => import('../components/tabs/PantallaTab')) },
]

/** La dirección es #/modulo o #/modulo/detalle (un equipo, una jornada, un día). */
const partes = () => window.location.hash.replace(/^#\/?/, '').replace('apariencia', 'ajustes').split('/')
export const moduloDeHash = () => (MODULOS.some(m => m.id === partes()[0]) ? partes()[0] : MODULOS[0].id)
export const paramDeHash = () => decodeURIComponent(partes()[1] || '')
