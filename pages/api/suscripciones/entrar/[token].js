// Al volver del banco tras pagar el alta (/contrato/<token>?pago=ok): abre su sesión en el área
// sin pedir otro correo, una sola vez y solo en las 2 h siguientes al pago (ver entrarTrasPago).
// Si no se puede, { ok: false } y la página enseña el contrato y «Entrar en mi área».
import { entrarTrasPago } from '../../../../lib/suscripciones/alta.js'
import { abrirSesionMiembro, esNavegadorDelAlta, cookieAltaTexto } from '../../../../lib/miembros/acceso.js'
import { soloMetodos, mismoOrigen, sinCache, limitar, responderError } from '../../../../lib/http.js'

export default async function handler(req, res) {
  sinCache(res)
  if (!soloMetodos(req, res, ['POST'])) return
  if (!mismoOrigen(req)) return res.status(403).json({ error: 'origen', mensaje: 'Petición no permitida.' })
  if (!(await limitar(req, res, 'miembro_entrar', 10, 15, 'Demasiados intentos. Espera unos minutos.'))) return
  try {
    // Solo desde el navegador que hizo el alta: con el enlace del correo, en otro, no entra
    if (!esNavegadorDelAlta(req, req.query.token)) return res.status(200).json({ ok: false })
    const email = await entrarTrasPago(req.query.token)
    if (!email) return res.status(200).json({ ok: false })
    abrirSesionMiembro(res, email)
    res.appendHeader('Set-Cookie', cookieAltaTexto('', 0))
    return res.status(200).json({ ok: true })
  } catch (e) {
    return responderError(res, e)
  }
}
