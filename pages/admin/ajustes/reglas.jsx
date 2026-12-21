// Ajustes › Precios y reglas: lo que antes se leía en la página larga de Ajustes (solo lectura).
import ReglasAjustes from '../../../components/admin/ajustes/Reglas'
import { redirigirSiNoAdmin } from '../../../lib/admin/auth'

export default ReglasAjustes

export async function getServerSideProps(ctx) {
  const redir = await redirigirSiNoAdmin(ctx)
  if (redir) return redir
  ctx.res.setHeader('Cache-Control', 'no-store')
  return { props: {} }
}
