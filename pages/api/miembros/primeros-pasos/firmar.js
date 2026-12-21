// Primeros pasos · 2. Firma su contrato desde el área con los datos del paso 1 (el mismo
// firmarContrato() que /contrato/<token>: PDF, plazo de 7 días de la fianza y correo).
import { rutaMiembro } from '../../../../lib/miembros/api.js'
import { firmarDesdeArea } from '../../../../lib/miembros/primeros-pasos.js'
import { huellaDe, limitar, urlBase } from '../../../../lib/http.js'

export const config = { api: { bodyParser: { sizeLimit: '1mb' } } }

export default rutaMiembro(async (req, res, { sus }) => {
  if (!(await limitar(req, res, 'contrato', 10, 30, 'Demasiados intentos. Espera unos minutos.'))) return
  const b = req.body || {}
  const r = await firmarDesdeArea(sus, { acepta: b.acepta === true, firma: b.firma }, { huella: huellaDe(req), base: urlBase(req) })
  return res.status(r.ok ? 200 : 400).json(r.ok ? r : { ...r, mensaje: r.errores?.firma || r.errores?.acepta || 'Revisa tus datos: vuelve a «Tus datos» y corrige lo que falte.' })
}, { calendario: false })
