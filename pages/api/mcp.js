// Conector para asistentes (Claude, Grok…): servidor MCP remoto, Streamable HTTP sin sesiones.
// Cada petición lleva la clave de una persona del panel (Ajustes → Asistentes de IA) en
// «Authorization: Bearer …» o en «X-API-Key». Las herramientas están en lib/agentes/herramientas.js.
//
// Solo POST con JSON: se contesta con JSON (sin flujo SSE); GET y el resto, 405. Sin cookies: la
// sesión del panel no vale aquí, así que una web ajena no puede usarla por el navegador.
import { accesoDeClave, claveDeLaPeticion } from '../../lib/agentes/claves.js'
import { procesarMensajes, errorRpc } from '../../lib/agentes/mcp.js'
import { fechaMadrid } from '../../lib/reservas/tiempo.js'
import { urlBase, sinCache } from '../../lib/http.js'
import { googleConfigurado, sincronizarTrasCambio } from '../../lib/google/calendario.js'

export const config = { api: { bodyParser: { sizeLimit: '256kb' } } }

export default async function handler(req, res) {
  sinCache(res)
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json(errorRpc(null, -32000, 'Method not allowed: use POST.'))
  }
  let acceso = null
  try {
    acceso = await accesoDeClave(claveDeLaPeticion(req))
  } catch (e) {
    console.error('[mcp] clave', e)
    return res.status(500).json(errorRpc(null, -32603, 'Internal error'))
  }
  if (!acceso) {
    res.setHeader('WWW-Authenticate', 'Bearer realm="AR Studio"')
    return res.status(401).json(errorRpc(null, -32001, 'Falta la clave del panel o ya no vale. Créala en el panel: Ajustes → Asistentes de IA.'))
  }

  let cuerpo = req.body
  if (typeof cuerpo === 'string') {
    try {
      cuerpo = JSON.parse(cuerpo)
    } catch {
      return res.status(400).json(errorRpc(null, -32700, 'Parse error'))
    }
  }
  const ahora = new Date()
  const ctx = { ...acceso, base: urlBase(req), ahora, hoy: fechaMadrid(ahora), cambio: false }
  const respuesta = await procesarMensajes(cuerpo, ctx)
  // Como en el panel: lo que haya cambiado pasa a Google Calendar antes de contestar
  if (ctx.cambio && googleConfigurado()) {
    await sincronizarTrasCambio(ctx.base).catch((e) => console.error('[mcp] google', e))
  }
  if (respuesta === null) return res.status(202).end()
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  return res.status(200).send(JSON.stringify(respuesta))
}
