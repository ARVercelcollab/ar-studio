// Envoltorio para las rutas del panel: sesión, método POST y mismo origen
import { personaDeLaPeticion } from './auth.js'
import { soloMetodos, mismoOrigen, responderError, sinCache, urlBase } from '../http.js'
import { googleConfigurado, sincronizarTrasCambio } from '../google/calendario.js'
import { apuntarCambioDeLaPeticion } from './historial.js'
import { olvidarContadores } from './contadores.js'

// calendario: después de un cambio, pasa a Google Calendar lo que haya quedado pendiente
// ANTES de contestar (en Vercel la función se puede parar en cuanto sale la respuesta).
export function rutaAdmin(fn, { metodos = ['POST'], calendario = true } = {}) {
  return async (req, res) => {
    sinCache(res)
    if (!soloMetodos(req, res, metodos)) return
    // Quién es (req._personaPanel queda guardada para la ruta: personaDeLaPeticion(req))
    let persona
    try {
      persona = await personaDeLaPeticion(req)
    } catch (e) {
      return responderError(res, e)
    }
    if (!persona) return res.status(401).json({ error: 'sesion', mensaje: 'Vuelve a entrar en el panel.' })
    if (req.method !== 'GET' && !mismoOrigen(req)) return res.status(403).json({ error: 'origen', mensaje: 'Petición no permitida.' })
    const sincronizar = calendario && req.method !== 'GET' && googleConfigurado()
    // Todo cambio (POST…) queda en el historial con quién lo hizo. Para que se apunte ANTES de
    // contestar (en Vercel la función se puede parar en cuanto sale la respuesta), se guarda el
    // final de la respuesta hasta haber apuntado (y sincronizado).
    const registrar = req.method !== 'GET' && req.method !== 'HEAD'
    const terminar = res.end
    let final = null
    let respuesta = null
    if (registrar) {
      res.end = (...args) => {
        final = args
        return res
      }
      const json = res.json
      if (typeof json === 'function') {
        res.json = (d) => {
          respuesta = d
          return json.call(res, d)
        }
      }
    }
    let hecho = false
    try {
      await fn(req, res)
      hecho = res.statusCode < 400
    } catch (e) {
      responderError(res, e)
    } finally {
      if (registrar) {
        res.end = terminar
        if (hecho) {
          olvidarContadores()
          await apuntarCambioDeLaPeticion(req, { persona, respuesta })
        }
        if (sincronizar) await sincronizarTrasCambio(urlBase(req))
        if (final) terminar.apply(res, final)
      }
    }
  }
}

// '12,5' -> 1250 céntimos; vacío -> null; algo que no es un número -> NaN
export function centimos(v) {
  if (v === '' || v === null || v === undefined) return null
  const n = Number(String(v).replace(',', '.').trim())
  return Number.isFinite(n) ? Math.round(n * 100) : NaN
}
