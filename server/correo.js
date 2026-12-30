/* Envío por SMTP. Con una cuenta de Gmail: CORREO_USUARIO y CORREO_CLAVE (contraseña de aplicación). */
export const hayCorreo = () => !!(process.env.CORREO_USUARIO && process.env.CORREO_CLAVE) || process.env.ALMACEN === 'memoria'

export async function enviarCorreo(para, asunto, texto) {
  if (process.env.ALMACEN === 'memoria') { (globalThis.__correos ||= []).push({ para, asunto, texto }); return }
  const { createTransport } = await import('nodemailer')
  const t = createTransport({
    host: process.env.CORREO_HOST || 'smtp.gmail.com', port: 465, secure: true,
    auth: { user: process.env.CORREO_USUARIO, pass: process.env.CORREO_CLAVE },
  })
  await t.sendMail({ from: `"Liga MX by Eme" <${process.env.CORREO_USUARIO}>`, to: para, subject: asunto, text: texto })
}
