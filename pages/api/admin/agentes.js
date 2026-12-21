// Ajustes › Asistentes de IA: crear y quitar claves para el conector (/api/mcp). Cada persona
// gestiona las suyas; quien puede dar acceso también puede quitar las de los demás.
import { rutaAdmin } from '../../../lib/admin/api.js'
import { personaDeLaPeticion } from '../../../lib/admin/auth.js'
import { crearClave, quitarClave } from '../../../lib/agentes/claves.js'

export default rutaAdmin(async (req, res) => {
  const quien = await personaDeLaPeticion(req)
  const b = req.body || {}
  switch (b.accion) {
    case 'crear': {
      const k = await crearClave(quien, { nombre: b.nombre })
      return res.status(200).json({ ok: true, clave: k.clave, nombre: k.nombre, mensaje: `Clave «${k.nombre}» creada.` })
    }
    case 'quitar': {
      const k = await quitarClave(quien, b.id)
      return res.status(200).json({ ok: true, mensaje: `Clave «${k.nombre}» quitada: ya no vale.` })
    }
    default:
      return res.status(400).json({ error: 'accion', mensaje: 'Acción desconocida.' })
  }
}, { calendario: false })
