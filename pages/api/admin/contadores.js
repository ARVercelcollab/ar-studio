// Contadores del marco del panel (los calcula lib/admin/contadores.js) y quién ha entrado (pie del menú).
// GET, con sesión del panel. Si algo falla, devuelve ceros (el menú no debe romperse).
import { rutaAdmin } from '../../../lib/admin/api'
import { personaDeLaPeticion } from '../../../lib/admin/auth'
import { contadoresConCache } from '../../../lib/admin/contadores'

export default rutaAdmin(async (req, res) => {
  const p = await personaDeLaPeticion(req)
  const persona = p ? { nombre: p.nombre, email: p.email, iniciales: p.iniciales, puedeDarAcceso: p.puedeDarAcceso, compartida: p.compartida } : null
  res.status(200).json({ ...(await contadoresConCache()), persona })
}, { metodos: ['GET'], calendario: false })
