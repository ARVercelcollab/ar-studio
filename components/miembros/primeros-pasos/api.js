// Las llamadas de verdad de los primeros pasos, del aviso de la fianza y de «Hazte miembro». La
// muestra (/miembros/muestra-local) pone las suyas, apiMuestra() de components/miembros/muestra.js,
// que no guardan ni cobran nada. Cada una devuelve { siguiente } (adónde ir) o { pago } (al TPV).
import { pedirJson } from '../../../lib/reservas/navegador'

const enviar = (url) => (body) => pedirJson(url, { method: 'POST', body })

export const API_PASOS = {
  datos: enviar('/api/miembros/primeros-pasos/datos'),
  firmar: enviar('/api/miembros/primeros-pasos/firmar'),
  // { accion: 'bizum', origen } → { pago } · { hecha } → { siguiente }
  fianza: enviar('/api/miembros/primeros-pasos/fianza'),
  alta: enviar('/api/suscripciones/alta'),
}
