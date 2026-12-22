// Primeros pasos · 3. La fianza.
// - { accion: 'bizum', origen: 'pasos' | 'area' } → { pago } con el formulario del TPV (solo Bizum).
// - { hecha: true | false } → «Ya la he hecho» / «La haré luego» (por transferencia): lo apunta y
//   ya está dentro de su área, sin poder reservar todavía. No la da por recibida: eso lo marca
//   el estudio cuando llega.
import { rutaMiembro } from '../../../../lib/miembros/api.js'
import { marcarFianzaVista } from '../../../../lib/miembros/primeros-pasos.js'
import { empezarFianzaBizum } from '../../../../lib/suscripciones/fianzaBizum.js'
import { limitar, urlBase } from '../../../../lib/http.js'

export default rutaMiembro(async (req, res, { sus }) => {
  const b = req.body || {}
  if (b.accion === 'bizum') {
    if (!(await limitar(req, res, 'fianza_bizum', 10, 30, 'Demasiados intentos. Espera unos minutos.'))) return
    const r = await empezarFianzaBizum(sus.id, { origen: b.origen === 'area' ? 'area' : 'pasos' }, urlBase(req))
    return res.status(200).json({ ok: true, pago: r.pago })
  }
  const r = await marcarFianzaVista(sus, { hecha: b.hecha === true, base: urlBase(req) })
  return res.status(200).json(r)
}, { calendario: false })
