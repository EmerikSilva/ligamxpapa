import { createPublicKey, verify } from 'crypto'

/*
 * Reconoce a la tarea .github/workflows/avisos.yml por la identidad que GitHub firma en cada ejecución.
 * Así no hay que guardar ninguna clave en el repositorio.
 */
const EMISOR = 'https://token.actions.githubusercontent.com'
export const PUBLICO = 'avisos-liga-mx'
const TAREA = 'EmerikSilva/ligamxpapa/.github/workflows/avisos.yml@refs/heads/main'
const json = s => JSON.parse(Buffer.from(s, 'base64url').toString('utf8'))

let llaves = null, pedidas = 0
async function llave(kid) {
  // Se renuevan si aparece una desconocida, como mucho una vez por minuto
  if (!llaves?.some(k => k.kid === kid) && Date.now() - pedidas > 60e3) {
    pedidas = Date.now()
    const r = await fetch(`${EMISOR}/.well-known/jwks`, { signal: AbortSignal.timeout(5000) })
    if (r.ok) llaves = (await r.json()).keys
  }
  return llaves?.find(k => k.kid === kid && k.kty === 'RSA')
}

export async function esTareaDeAvisos(token) {
  try {
    const [cabeza, cuerpo, firma, sobra] = String(token).split('.')
    if (!firma || sobra !== undefined) return false
    const { alg, kid } = json(cabeza), d = json(cuerpo), ahora = Date.now() / 1000
    // Primero lo que no requiere red; nada de esto cuenta hasta verificar la firma
    if (alg !== 'RS256' || d.iss !== EMISOR || d.aud !== PUBLICO || d.workflow_ref !== TAREA || !(d.exp > ahora) || !((d.nbf || 0) <= ahora + 60)) return false
    const jwk = await llave(kid)
    return !!jwk && verify('RSA-SHA256', Buffer.from(`${cabeza}.${cuerpo}`), createPublicKey({ key: jwk, format: 'jwk' }), Buffer.from(firma, 'base64url'))
  } catch { return false }
}
