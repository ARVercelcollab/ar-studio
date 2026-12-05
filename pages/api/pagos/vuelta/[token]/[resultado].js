// El cliente vuelve del TPV. Redsys añade a la URL el resultado firmado: si viene,
// se apunta ya (por si su aviso de servidor tarda o no llega). Luego, a la página de la reserva
// (o, si es una sesión de un miembro con horas aparte, a su área).
import { recibirResultado } from '../../../../../lib/reservas/flujo.js'
import { reservaPorToken } from '../../../../../lib/reservas/servicio.js'
import { urlBase, sinCache } from '../../../../../lib/http.js'
import { vueltaMiembro } from '../../../../../lib/miembros/api.js'
import { cuentaComoReserva, cookieVuelta, cookieSegura } from '../../../../../lib/reservas/vuelta.js'

export default async function handler(req, res) {
  sinCache(res)
  const { token, resultado, ...resto } = req.query
  if (resto.Ds_MerchantParameters && resto.Ds_Signature) {
    try {
      await recibirResultado('redsys', resto, urlBase(req))
    } catch (e) {
      console.error('[pagos] vuelta de Redsys no válida', e.message)
    }
  }
  const estado = resultado === 'ok' ? 'ok' : 'ko'
  let reserva = null
  try {
    reserva = await reservaPorToken(String(token || ''))
  } catch (e) {
    console.error('[pagos] vuelta: reserva no encontrada', e.message)
  }
  if (reserva?.origen === 'plan') return res.redirect(302, vueltaMiembro(reserva, estado))
  // Alquiler pagado: antes pasa por /reservar/hecha, que lo cuenta en Analytics y en Meta
  // sin ver la dirección de la reserva (va en una cookie que solo lee el servidor)
  if (cuentaComoReserva(reserva, estado)) {
    res.setHeader('Set-Cookie', cookieVuelta(reserva.token, { segura: cookieSegura() }))
    // Sin página anterior: ni la dirección del banco (o la de esta vuelta) llega a Analytics, ni
    // el banco aparece como si la visita viniera de otra web
    res.setHeader('Referrer-Policy', 'no-referrer')
    return res.redirect(302, '/reservar/hecha')
  }
  res.redirect(302, `/reserva/${encodeURIComponent(String(token))}?pago=${estado}`)
}
