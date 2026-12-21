// Buscador global: GET /api/admin/buscar?q=… (solo con sesión del panel). Lo usa la pantalla Buscar mientras se escribe.
import { rutaAdmin } from '../../../lib/admin/api'
import { buscar } from '../../../lib/admin/buscar'

export default rutaAdmin(async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q : ''
  res.status(200).json(await buscar(q))
}, { metodos: ['GET'], calendario: false })
