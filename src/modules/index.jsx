import { lazy } from 'react'

/*
 * Registro de módulos. Cada uno se carga por separado, tiene su propia
 * dirección (#/id) y aparece solo en el menú lateral.
 * Para agregar uno basta con añadirlo a esta lista.
 */
const ico = d => <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fillRule="evenodd" clipRule="evenodd" d={d} /></svg>

export const MODULOS = [
  { id: 'inicio', nombre: 'Inicio', grupo: 'Torneo', Componente: lazy(() => import('../components/tabs/InicioTab')),
    icono: ico('M10 2.500L2.500 9H4.500v8h4v-5h3v5h4V9h2L10 2.500z') },
  { id: 'tabla', nombre: 'Tabla', grupo: 'Torneo', Componente: lazy(() => import('../components/tabs/TablaTab')),
    icono: ico('M3 4h14v2.5H3V4zm0 4.75h14v2.5H3v-2.5zm0 4.75h14V16H3v-2.5z') },
  { id: 'jornadas', nombre: 'Jornadas', grupo: 'Torneo', Componente: lazy(() => import('../components/tabs/JornadasTab')),
    icono: ico('M3 3h14v5H3V3zm1.5 1.5v2h11v-2h-11zM3 9.5h14v7H3v-7zM4.5 11v4h11v-4h-11z') },
  { id: 'calendario', nombre: 'Calendario', grupo: 'Torneo', Componente: lazy(() => import('../components/tabs/CalendarioTab')),
    icono: ico('M6 2v2H3v13h14V4h-3V2h-1.5v2h-5V2H6zM4.500 8h11v7.500h-11V8z') },
  { id: 'liguilla', nombre: 'Liguilla', grupo: 'Torneo', Componente: lazy(() => import('../components/tabs/LiguillaTab')),
    icono: ico('M3 3h6v5.250h3V9.250h5v1.500h-5v1H9V17H3v-1.500h4.500v-11H3V3z') },
  { id: 'graficas', nombre: 'Gráficas', grupo: 'Torneo', Componente: lazy(() => import('../components/tabs/GraficasTab')),
    icono: ico('M3 11h3.500v6H3v-6zm5.250-4h3.500v10h-3.500V7zM13.500 3H17v14h-3.500V3z') },
  { id: 'concacaf', nombre: 'Concacaf', grupo: 'Internacional', Componente: lazy(() => import('../components/tabs/ConcacafTab')),
    icono: ico('M10 2a8 8 0 100 16 8 8 0 000-16zM4 9.250h2.500c.1-1.600.4-3 .9-4.200A6.500 6.500 0 004 9.250zm4 0h4c-.2-3.300-1.200-5.500-2-5.700-.8.2-1.800 2.400-2 5.700zm5.500 0H16a6.500 6.500 0 00-3.400-4.200c.5 1.200.8 2.600.9 4.200zM4 10.750a6.500 6.500 0 003.400 4.200c-.5-1.200-.8-2.600-.9-4.200H4zm4 0c.2 3.300 1.200 5.500 2 5.700.8-.2 1.800-2.400 2-5.700H8zm5.500 0c-.1 1.600-.4 3-.9 4.200a6.500 6.500 0 003.400-4.200h-2.500z') },
  // Se abre desde el perfil, al pie del menú
  { id: 'ajustes', nombre: 'Perfil y ajustes', oculto: true, Componente: lazy(() => import('../components/tabs/AjustesTab')) },
]

export const moduloDeHash = () => {
  const id = window.location.hash.replace(/^#\/?/, '').replace('apariencia', 'ajustes')
  return MODULOS.some(m => m.id === id) ? id : MODULOS[0].id
}
