import { initialLiguilla } from '../utils/liguilla.js'

/*
 * Calendario oficial Clausura 2027.
 * Liga, Liguilla, Fecha FIFA y amistosos: PDF de la Liga MX.
 * Partidos de Concacaf: calendario publicado por Concacaf el 22/12/2026,
 * convertido de hora del Este a hora del centro de México.
 */
export const CLAUSURA_2027_ID = 't-clausura-2027'
const SEMILLA = 'clausura-2027'
const SEMILLA_ACTIVO = 'clausura-2027-activo'
const NOMBRE = 'Clausura 2027'

export const esClausura2027 = t => t.id === CLAUSURA_2027_ID || /^\s*clausura\s+2027\s*$/i.test(t.nombre || '')

const ESTADIOS = {
  mazatlan: 'Estadio Banorte', america: 'Estadio Banorte', cruzazul: 'Estadio Banorte',
  atlas: 'Estadio Jalisco', juarez: 'Estadio Olímpico Benito Juárez', sanluis: 'Estadio Libertad Financiera',
  tigres: 'Estadio Universitario', tijuana: 'Estadio Caliente', toluca: 'Estadio Nemesio Diez',
  pachuca: 'Estadio Hidalgo', necaxa: 'Estadio Victoria', puebla: 'Estadio Cuauhtémoc',
  guadalajara: 'Estadio Akron', monterrey: 'Estadio BBVA', pumas: 'Estadio Olímpico Universitario',
  santos: 'Estadio TSM Corona', leon: 'Estadio Nou Camp', queretaro: 'Estadio La Corregidora',
}

// "fecha hora[/hora local] local visitante" — la hora principal es la del centro (HC).
// "mazatlan" es el id interno que la app usa para Atlante.
const JORNADAS = [
  `2027-01-08 19:00 mazatlan queretaro
   2027-01-08 21:00 atlas leon
   2027-01-08 21:00/20:00 juarez cruzazul
   2027-01-09 17:00 sanluis pumas
   2027-01-09 19:00 tigres santos
   2027-01-09 19:00 america necaxa
   2027-01-09 21:00/19:00 tijuana guadalajara
   2027-01-10 18:00 toluca puebla
   2027-01-10 20:00 pachuca monterrey`,
  `2027-01-15 19:00 necaxa tigres
   2027-01-15 21:00 puebla queretaro
   2027-01-15 21:00/19:00 tijuana america
   2027-01-16 17:00 guadalajara sanluis
   2027-01-16 19:00 monterrey atlas
   2027-01-16 21:00 cruzazul pachuca
   2027-01-17 12:00 pumas juarez
   2027-01-17 17:00 santos toluca
   2027-01-17 19:00 leon mazatlan`,
  `2027-01-22 19:00 sanluis monterrey
   2027-01-22 19:00/18:00 juarez toluca
   2027-01-22 21:00 mazatlan cruzazul
   2027-01-23 17:00 pachuca santos
   2027-01-23 19:00 puebla tijuana
   2027-01-23 19:00 america leon
   2027-01-23 21:00 tigres guadalajara
   2027-01-24 17:00 atlas necaxa
   2027-01-24 19:00 queretaro pumas`,
  `2027-01-29 19:00 leon tigres
   2027-01-29 21:00/19:00 tijuana pachuca
   2027-01-29 21:00 pumas atlas
   2027-01-30 17:00 guadalajara puebla
   2027-01-30 17:00 santos sanluis
   2027-01-30 19:00 toluca queretaro
   2027-01-30 19:00 america juarez
   2027-01-30 21:00 monterrey mazatlan
   2027-01-31 17:00 cruzazul necaxa`,
  `2027-02-05 19:00 mazatlan tijuana
   2027-02-05 21:00 puebla america
   2027-02-06 17:00 necaxa santos
   2027-02-06 17:00 guadalajara pachuca
   2027-02-06 19:00 tigres atlas
   2027-02-06 21:00 cruzazul monterrey
   2027-02-07 17:00 sanluis toluca
   2027-02-07 19:00 queretaro juarez
   2027-02-07 21:00 leon pumas`,
  `2027-02-11 21:00/19:00 tijuana necaxa
   2027-02-12 19:00 mazatlan tigres
   2027-02-12 21:00 atlas sanluis
   2027-02-12 21:00/20:00 juarez guadalajara
   2027-02-13 17:00 monterrey puebla
   2027-02-13 17:00 pachuca pumas
   2027-02-13 19:00 toluca leon
   2027-02-13 19:00 santos cruzazul
   2027-02-13 21:00 america queretaro`,
  `2027-02-19 19:00 necaxa toluca
   2027-02-19 21:00 puebla atlas
   2027-02-20 17:00 queretaro tijuana
   2027-02-20 17:00 guadalajara santos
   2027-02-20 19:00 monterrey leon
   2027-02-20 21:00 cruzazul tigres
   2027-02-21 12:00 pumas mazatlan
   2027-02-21 18:00 pachuca juarez
   2027-02-21 20:00 sanluis america`,
  `2027-02-26 19:00/18:00 juarez monterrey
   2027-02-26 19:00 mazatlan puebla
   2027-02-26 21:00 tigres pachuca
   2027-02-27 17:00 queretaro guadalajara
   2027-02-27 19:00 atlas toluca
   2027-02-27 21:00 america cruzazul
   2027-02-28 17:00 pumas santos
   2027-02-28 19:00 leon necaxa
   2027-02-28 21:00/19:00 tijuana sanluis`,
  `2027-03-05 19:00 sanluis tigres
   2027-03-05 21:00 necaxa pumas
   2027-03-05 21:00 puebla juarez
   2027-03-06 17:00 guadalajara leon
   2027-03-06 19:00 america atlas
   2027-03-06 21:00 toluca cruzazul
   2027-03-07 17:00 santos tijuana
   2027-03-07 19:00 pachuca mazatlan
   2027-03-07 21:00 monterrey queretaro`,
  `2027-03-12 19:00 queretaro sanluis
   2027-03-12 19:00 mazatlan juarez
   2027-03-12 21:00 tigres pumas
   2027-03-13 17:00 leon puebla
   2027-03-13 19:00 toluca america
   2027-03-13 21:00 cruzazul guadalajara
   2027-03-14 17:00 atlas santos
   2027-03-14 19:00 necaxa pachuca
   2027-03-14 21:00/20:00 tijuana monterrey`,
  `2027-03-19 19:00 sanluis leon
   2027-03-19 19:00 tigres queretaro
   2027-03-19 21:00 puebla cruzazul
   2027-03-20 17:00 pachuca america
   2027-03-20 19:00 juarez necaxa
   2027-03-20 19:00 monterrey toluca
   2027-03-20 21:00 guadalajara atlas
   2027-03-21 17:00 santos mazatlan
   2027-03-21 19:00 pumas tijuana`,
  `2027-04-02 19:00 juarez sanluis
   2027-04-02 21:00 puebla tigres
   2027-04-03 17:00 atlas tijuana
   2027-04-03 17:00 leon santos
   2027-04-03 19:00 toluca guadalajara
   2027-04-03 21:00 cruzazul pumas
   2027-04-04 16:00 queretaro pachuca
   2027-04-04 18:00 monterrey necaxa
   2027-04-04 20:00 america mazatlan`,
  `2027-04-09 19:00 mazatlan atlas
   2027-04-09 21:00/20:00 tijuana toluca
   2027-04-10 17:00 leon cruzazul
   2027-04-10 19:00 tigres juarez
   2027-04-10 19:00 santos monterrey
   2027-04-10 21:00 guadalajara america
   2027-04-11 12:00 pumas puebla
   2027-04-11 17:00 necaxa queretaro
   2027-04-11 19:00 pachuca sanluis`,
  `2027-04-16 19:00 puebla necaxa
   2027-04-16 21:00 sanluis mazatlan
   2027-04-16 21:00 juarez santos
   2027-04-17 17:00 toluca tigres
   2027-04-17 19:00 pumas guadalajara
   2027-04-17 21:00 monterrey america
   2027-04-18 17:00 pachuca leon
   2027-04-18 19:00 queretaro atlas
   2027-04-18 21:00 cruzazul tijuana`,
  `2027-04-23 19:00 toluca pachuca
   2027-04-23 21:00 mazatlan guadalajara
   2027-04-24 17:00 leon queretaro
   2027-04-24 19:00 tigres monterrey
   2027-04-24 21:00 america pumas
   2027-04-25 17:00 necaxa sanluis
   2027-04-25 17:00 santos puebla
   2027-04-25 19:00 atlas cruzazul
   2027-04-25 21:00/20:00 tijuana juarez`,
  `2027-04-30 19:00 sanluis puebla
   2027-04-30 21:00 mazatlan necaxa
   2027-05-01 17:00 juarez leon
   2027-05-01 17:00 pachuca atlas
   2027-05-01 19:00 tigres tijuana
   2027-05-01 19:00 pumas toluca
   2027-05-01 21:00 santos america
   2027-05-02 17:00 guadalajara monterrey
   2027-05-02 19:00 cruzazul queretaro`,
  `2027-05-07 19:00 puebla pachuca
   2027-05-07 21:00 toluca mazatlan
   2027-05-08 17:00 atlas juarez
   2027-05-08 17:00 queretaro santos
   2027-05-08 19:00 america tigres
   2027-05-08 21:00 monterrey pumas
   2027-05-09 17:00 leon tijuana
   2027-05-09 19:00 necaxa guadalajara
   2027-05-09 21:00 cruzazul sanluis`,
].map(txt => txt.split('\n').map(linea => {
  const [fecha, horas, localId, visitanteId] = linea.trim().split(' ')
  const [hora, horaLocal = ''] = horas.split('/')
  return { fecha, hora, horaLocal, localId, visitanteId, estadio: ESTADIOS[localId] }
}))

// tipo: 'liguilla' | 'concacaf' | 'seleccion'
const EVENTOS = [
  { id: 'amistoso-1', tipo: 'seleccion', nombre: 'Partido amistoso de la Selección', desde: '2027-01-28', hasta: '2027-01-28' },
  { id: 'amistoso-2', tipo: 'seleccion', nombre: 'Partido amistoso de la Selección', desde: '2027-01-31', hasta: '2027-01-31' },
  { id: 'fifa-mar', tipo: 'seleccion', nombre: 'Fecha FIFA', desde: '2027-03-22', hasta: '2027-03-30' },
  { id: 'fifa-jun', tipo: 'seleccion', nombre: 'Fecha FIFA', desde: '2027-06-07', hasta: '2027-06-15' },
  { id: 'cc-r1-1', tipo: 'concacaf', nombre: 'Primera ronda', desde: '2027-02-02', hasta: '2027-02-04' },
  { id: 'cc-r1-2', tipo: 'concacaf', nombre: 'Primera ronda', desde: '2027-02-09', hasta: '2027-02-11' },
  { id: 'cc-r1-3', tipo: 'concacaf', nombre: 'Primera ronda', desde: '2027-02-16', hasta: '2027-02-18' },
  { id: 'cc-r1-4', tipo: 'concacaf', nombre: 'Primera ronda', desde: '2027-02-23', hasta: '2027-02-25' },
  { id: 'cc-ofi', tipo: 'concacaf', nombre: 'Octavos de final, ida', desde: '2027-03-09', hasta: '2027-03-11' },
  { id: 'cc-ofv', tipo: 'concacaf', nombre: 'Octavos de final, vuelta', desde: '2027-03-16', hasta: '2027-03-18' },
  { id: 'cc-cfi', tipo: 'concacaf', nombre: 'Cuartos de final, ida', desde: '2027-04-06', hasta: '2027-04-08' },
  { id: 'cc-cfv', tipo: 'concacaf', nombre: 'Cuartos de final, vuelta', desde: '2027-04-13', hasta: '2027-04-15' },
  { id: 'cc-sfi', tipo: 'concacaf', nombre: 'Semifinales, ida', desde: '2027-04-27', hasta: '2027-04-29' },
  { id: 'cc-sfv', tipo: 'concacaf', nombre: 'Semifinales, vuelta', desde: '2027-05-04', hasta: '2027-05-06' },
  { id: 'cc-f', tipo: 'concacaf', nombre: 'Final', desde: '2027-06-05', hasta: '2027-06-06' },
  { id: 'lig-cfi', tipo: 'liguilla', nombre: 'Cuartos de final, ida', desde: '2027-05-12', hasta: '2027-05-13' },
  { id: 'lig-cfv', tipo: 'liguilla', nombre: 'Cuartos de final, vuelta', desde: '2027-05-15', hasta: '2027-05-16' },
  { id: 'lig-sfi', tipo: 'liguilla', nombre: 'Semifinales, ida', desde: '2027-05-19', hasta: '2027-05-20' },
  { id: 'lig-sfv', tipo: 'liguilla', nombre: 'Semifinales, vuelta', desde: '2027-05-22', hasta: '2027-05-23' },
  { id: 'lig-fi', tipo: 'liguilla', nombre: 'Final, ida', desde: '2027-05-27', hasta: '2027-05-27' },
  { id: 'lig-fv', tipo: 'liguilla', nombre: 'Final, vuelta', desde: '2027-05-30', hasta: '2027-05-30' },
]

const R1 = 'Primera ronda'
const R16 = 'Octavos de final'
const W = {
  tigres: 'Ganador Tigres/Cavalry', leon: 'Ganador León/Olimpia', america: 'Ganador América/Forge',
  pumas: 'Ganador Pumas/Portmore', monterrey: 'Ganador Monterrey/Ottawa', guadalajara: 'Ganador Guadalajara/Saprissa',
  pachuca: 'Ganador Pachuca/Violette', miami: 'Ganador Inter Miami/Cartaginés', nashville: 'Ganador New England/Nashville',
}
const G = { [W.tigres]: ['tigres'], [W.leon]: ['leon'], [W.america]: ['america'], [W.pumas]: ['pumas'], [W.monterrey]: ['monterrey'], [W.guadalajara]: ['guadalajara'], [W.pachuca]: ['pachuca'] }

// Local y visitante: id de equipo Liga MX, o nombre del rival / "Ganador …".
const CONCACAF = [
  [R1, 'Ida', '2027-02-02', '18:00', 'Cavalry FC', 'tigres', 'McMahon Stadium, Calgary'],
  [R1, 'Ida', '2027-02-02', '20:00', 'Deportivo Saprissa', 'guadalajara', 'Estadio Ricardo Saprissa Aymá'],
  [R1, 'Ida', '2027-02-03', '18:00', 'Atlético Ottawa', 'monterrey', 'TD Place, Ottawa'],
  [R1, 'Ida', '2027-02-03', '20:00', 'Violette AC', 'pachuca', 'Sabina Park, Kingston'],
  [R1, 'Ida', '2027-02-04', '20:00', 'CD Olimpia', 'leon', 'Estadio Nacional Chelato Uclés, Tegucigalpa'],
  [R1, 'Vuelta', '2027-02-09', '19:00', 'tigres', 'Cavalry FC', 'Estadio Universitario'],
  [R1, 'Vuelta', '2027-02-09', '21:00', 'guadalajara', 'Deportivo Saprissa', 'Estadio Akron'],
  [R1, 'Vuelta', '2027-02-10', '19:00', 'leon', 'CD Olimpia', 'Estadio Nou Camp'],
  [R1, 'Vuelta', '2027-02-10', '21:00', 'monterrey', 'Atlético Ottawa', 'Estadio BBVA'],
  [R1, 'Vuelta', '2027-02-11', '20:00', 'pachuca', 'Violette AC', 'Estadio Hidalgo'],
  [R1, 'Ida', '2027-02-18', '17:00', 'Portmore United', 'pumas', 'Sabina Park, Kingston'],
  [R1, 'Ida', '2027-02-18', '19:00', 'Forge FC', 'america', 'Hamilton Stadium'],
  [R1, 'Vuelta', '2027-02-24', '21:00', 'america', 'Forge FC', 'Estadio Banorte'],
  [R1, 'Vuelta', '2027-02-25', '21:00', 'pumas', 'Portmore United', 'Estadio Olímpico Universitario'],
  [R16, 'Ida', '2027-03-09', '19:00', W.leon, W.tigres, ''],
  [R16, 'Ida', '2027-03-09', '21:00', W.pumas, 'toluca', ''],
  [R16, 'Ida', '2027-03-10', '17:30', W.miami, 'cruzazul', ''],
  [R16, 'Ida', '2027-03-10', '19:30', W.america, 'LD Alajuelense', ''],
  [R16, 'Ida', '2027-03-10', '21:30', W.pachuca, W.guadalajara, ''],
  [R16, 'Ida', '2027-03-11', '21:00', W.monterrey, W.nashville, ''],
  [R16, 'Vuelta', '2027-03-16', '19:00', 'cruzazul', W.miami, ''],
  [R16, 'Vuelta', '2027-03-16', '21:00', W.tigres, W.leon, ''],
  [R16, 'Vuelta', '2027-03-16', '21:00', 'LD Alajuelense', W.america, 'Estadio Alejandro Morera Soto, Alajuela'],
  [R16, 'Vuelta', '2027-03-17', '19:00', 'toluca', W.pumas, 'Estadio Nemesio Diez'],
  [R16, 'Vuelta', '2027-03-17', '21:00', W.guadalajara, W.pachuca, ''],
  [R16, 'Vuelta', '2027-03-18', '18:30', W.nashville, W.monterrey, ''],
].map(([ronda, leg, fecha, hora, local, visitante, estadio], i) => ({
  id: `cc${i + 1}`, ronda, leg, fecha, hora, local, visitante, estadio,
  // Clubes mexicanos que juegan o podrían jugar este partido (para el filtro por equipo)
  equipos: [local, visitante].flatMap(x => G[x] || [x]),
  golesLocal: null, golesVisitante: null, jugado: false,
}))

function completarTorneo(base) {
  let nj = base._nj || 1
  let np = base._np || 1
  const jornadas = [...(base.jornadas || [])]
  JORNADAS.forEach((partidos, i) => {
    if (jornadas.some(j => j.numero === i + 1)) return
    jornadas.push({
      id: nj++,
      numero: i + 1,
      partidos: partidos.map(p => ({ id: np++, ...p, golesLocal: null, golesVisitante: null, jugado: false })),
    })
  })
  return { ...base, jornadas, eventos: EVENTOS, concacaf: CONCACAF, _nj: nj, _np: np }
}

/**
 * Agrega el Clausura 2027 a los datos de un usuario, una sola vez.
 * Si ya tenía un torneo con ese nombre, solo completa lo que le falta.
 * La marca en `semillas` evita que reaparezca si el usuario lo elimina.
 */
export function agregarClausura2027(data) {
  return activar(agregar(data))
}

/** Lo pone como torneo activo una sola vez; después se respeta lo que elija el usuario. */
function activar(data) {
  if (data.semillas?.includes(SEMILLA_ACTIVO)) return data
  const torneo = data.torneos.find(esClausura2027)
  return {
    ...data,
    semillas: [...(data.semillas || []), SEMILLA_ACTIVO],
    torneoActualId: torneo ? torneo.id : data.torneoActualId,
  }
}

function agregar(data) {
  if (data.semillas?.includes(SEMILLA)) return data
  const semillas = [...(data.semillas || []), SEMILLA]
  const torneos = data.torneos || []
  const propio = torneos.find(esClausura2027)
  if (propio) {
    return { ...data, semillas, torneos: torneos.map(t => (t === propio ? completarTorneo(t) : t)) }
  }
  const nuevo = completarTorneo({
    id: CLAUSURA_2027_ID, nombre: NOMBRE, season: NOMBRE,
    jornadas: [], liguilla: initialLiguilla(), _nj: 1, _np: 1,
  })
  return {
    ...data, semillas,
    torneos: [...torneos, nuevo],
  }
}
