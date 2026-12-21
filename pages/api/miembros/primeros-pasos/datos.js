// Primeros pasos · 1. Guarda sus datos para el contrato (sin firmar todavía).
// Devuelve { ok: true } o { ok: false, errores } (las mismas reglas que al firmar).
import { rutaMiembro } from '../../../../lib/miembros/api.js'
import { guardarDatos } from '../../../../lib/miembros/primeros-pasos.js'

export default rutaMiembro(async (req, res, { sus }) => {
  const b = req.body || {}
  const r = await guardarDatos(sus, { datos: b.datos, factura: b.factura || null })
  return res.status(r.ok ? 200 : 400).json(r.ok ? r : { ...r, mensaje: 'Revisa los datos marcados.' })
}, { calendario: false })
