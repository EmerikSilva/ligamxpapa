import test from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync, sign } from 'node:crypto'
import './ayuda.js'
import { esTareaDeAvisos, PUBLICO } from '../../server/github.js'

test('solo se acepta la tarea de avisos de este repositorio, firmada por GitHub y vigente', async () => {
  const [buena, otra] = [0, 1].map(() => generateKeyPairSync('rsa', { modulusLength: 2048 }))
  globalThis.fetch = async u => { assert.equal(u, 'https://token.actions.githubusercontent.com/.well-known/jwks'); return { ok: true, json: async () => ({ keys: [{ ...buena.publicKey.export({ format: 'jwk' }), kid: 'k1' }] }) } }
  const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url')
  const base = { iss: 'https://token.actions.githubusercontent.com', aud: PUBLICO, exp: Date.now() / 1000 + 300, workflow_ref: 'EmerikSilva/ligamxpapa/.github/workflows/avisos.yml@refs/heads/main' }
  const crear = (cambios = {}, llave = buena, cabeza = {}) => {
    const s = `${b64({ alg: 'RS256', kid: 'k1', ...cabeza })}.${b64({ ...base, ...cambios })}`
    return `${s}.${sign('RSA-SHA256', Buffer.from(s), llave.privateKey).toString('base64url')}`
  }
  assert.equal(await esTareaDeAvisos(crear()), true)
  for (const [caso, t] of Object.entries({
    'otra firma': crear({}, otra), 'otro repositorio': crear({ workflow_ref: base.workflow_ref.replace('EmerikSilva', 'otro') }), 'otra rama': crear({ workflow_ref: base.workflow_ref.replace('main', 'x') }),
    'otro destino': crear({ aud: 'x' }), 'otro emisor': crear({ iss: 'https://malo.com' }), vencido: crear({ exp: 1 }), 'sin fecha': crear({ exp: undefined }),
    'sin firma': `${b64({ alg: 'none' })}.${b64(base)}.`, 'llave desconocida': crear({}, buena, { kid: 'k2' }), alterado: crear().replace(/\.[^.]+\./, `.${b64({ ...base, extra: 1 })}.`), basura: 'x', vacio: '',
  })) assert.equal(await esTareaDeAvisos(t), false, caso)
})
