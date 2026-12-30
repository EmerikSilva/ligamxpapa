process.env.TOKEN_SECRET = 'clave-de-prueba'
process.env.ALMACEN = 'memoria'
// En Vercel las pruebas corren con las claves reales a la vista: se quitan para no tocar nunca los datos
for (const k of ['VERCEL', 'DATABASE_URL', 'POSTGRES_URL', 'BLOB_READ_WRITE_TOKEN', 'VAPID_PUBLICA', 'VAPID_PRIVADA', 'CORREO_USUARIO', 'CORREO_CLAVE', 'ADMIN_USUARIOS', 'CRON_SECRET', 'APP_URL']) delete process.env[k]

/** Llama a una función de la API como lo haría Vercel. */
export async function llamar(fn, { method = 'POST', body, query = {}, token, ip = '1.1.1.1', headers = {} } = {}) {
  const r = { estado: 200, headers: {} }
  const res = {
    setHeader(k, v) { r.headers[k.toLowerCase()] = v }, status(n) { r.estado = n; return res },
    json(o) { r.json = JSON.parse(JSON.stringify(o)); return res }, send(t) { r.texto = t; return res }, end() { return res },
  }
  await fn({ method, body, query, headers: { 'x-real-ip': ip, ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers } }, res)
  return r
}
export const partido = (id, localId, visitanteId, l = null, v = null, mas = {}) => ({ id, localId, visitanteId, jugado: l !== null, golesLocal: l, golesVisitante: v, fecha: '2027-01-08', hora: '19:00', ...mas })
export const torneo = (jornadas, mas = {}) => ({ id: 't1', nombre: 'Prueba', jornadas: jornadas.map((partidos, i) => ({ id: i + 1, numero: i + 1, partidos })), liguilla: { active: false, cuartos: [], semis: [], final: { id: 'f1' } }, _nj: 50, _np: 500, ...mas })
