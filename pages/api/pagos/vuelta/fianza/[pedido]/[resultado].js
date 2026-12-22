// Vuelve del TPV tras pagar la fianza con Bizum. Si Redsys añade el resultado firmado, se apunta
// ya (por si su aviso de servidor tarda). Luego, según cómo ha quedado de verdad el pago (no según
// la URL): a «¡Lista!» o a su Inicio si se pagó; al paso de la fianza o al Inicio si no.
import { recibirResultado } from '../../../../../../lib/reservas/flujo.js'
import { pagoDeFianza } from '../../../../../../lib/suscripciones/fianzaBizum.js'
import { RUTA_LISTO } from '../../../../../../lib/miembros/primeros-pasos.js'
import { urlBase, sinCache } from '../../../../../../lib/http.js'

export default async function handler(req, res) {
  sinCache(res)
  const { pedido, resultado, ...resto } = req.query
  if (resto.Ds_MerchantParameters && resto.Ds_Signature) {
    try {
      await recibirResultado('redsys', resto, urlBase(req))
    } catch (e) {
      console.error('[pagos] vuelta de Redsys (fianza) no válida', e.message)
    }
  }
  const pago = await pagoDeFianza(pedido)
  if (!pago) return res.redirect(302, '/miembros')
  const area = pago.origen === 'area'
  if (pago.estado === 'pagado') {
    // Pagado pero la fianza sigue pendiente (otro importe, a revisar): a su Inicio, sin «¡Listo!»
    if (pago.fianzaEstado === 'pendiente') return res.redirect(302, '/miembros')
    return res.redirect(302, area ? '/miembros?fianza=bizum' : `${RUTA_LISTO}?fianza=bizum`)
  }
  if (pago.estado === 'fallido' || resultado !== 'ok') return res.redirect(302, area ? '/miembros?fianza=ko' : '/miembros/primeros-pasos/fianza?bizum=ko')
  // El banco dice que bien pero aún no ha llegado su aviso: la página espera y vuelve a mirar
  const p = encodeURIComponent(String(pedido))
  return res.redirect(302, area ? `/miembros?fianza=espera` : `/miembros/primeros-pasos/fianza?bizum=espera&pedido=${p}`)
}
