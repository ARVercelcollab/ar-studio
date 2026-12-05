// Después de /reservar/hecha: lleva al cliente a la página de su reserva con el código guardado en
// la cookie de la vuelta (que se borra aquí). Sin cookie, vuelve a /reservar/hecha, que explica
// que la confirmación le llega por correo.
import { sinCache } from '../../../../lib/http.js'
import { tokenDeVuelta, cookieVuelta, cookieSegura } from '../../../../lib/reservas/vuelta.js'

export default function handler(req, res) {
  sinCache(res)
  const token = tokenDeVuelta(req.headers.cookie)
  res.setHeader('Set-Cookie', cookieVuelta('', { segura: cookieSegura() }))
  if (!token) return res.redirect(302, '/reservar/hecha')
  res.redirect(302, `/reserva/${encodeURIComponent(token)}?pago=ok`)
}
