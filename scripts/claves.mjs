// Genera las claves que pide el servidor. Cópialas en Vercel; no las guardes en el repositorio.
import { randomBytes } from 'crypto'
import webpush from 'web-push'

const v = webpush.generateVAPIDKeys()
console.log(`VAPID_PUBLICA=${v.publicKey}\nVAPID_PRIVADA=${v.privateKey}\nCRON_SECRET=${randomBytes(24).toString('hex')}`)
