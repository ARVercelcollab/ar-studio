// Ajustes: índice de tarjetas (icono, frase y estado) que llevan a cada apartado. Los precios, reglas y
// planes (solo lectura, se cambian en lib/reservas/config.js) están en /admin/ajustes/reglas.
// Lo cobrado por Calendly (hasta noviembre de 2026) no sale aquí: está en Finanzas › Movimientos y desde
// ahí se abre /admin/ajustes/calendly.
import ResumenAjustes from '../../../components/admin/ajustes/Resumen'
import { armarApartados } from '../../../components/admin/ajustes/apartados'
import { redirigirSiNoAdmin, personaDeLaPeticion } from '../../../lib/admin/auth'
import { listarPersonas } from '../../../lib/admin/cuentas'
import { listarClaves } from '../../../lib/agentes/claves'
import { fechaMadrid } from '../../../lib/reservas/tiempo'
import { DURACIONES, PLANES } from '../../../lib/reservas/config'
import { listarFestivos, listarBloqueos } from '../../../lib/reservas/servicio'
import { listarGastosFijos } from '../../../lib/finanzas/servicio'
import { estadoGoogle } from '../../../lib/google/calendario'

export default ResumenAjustes

export async function getServerSideProps(ctx) {
  const redir = await redirigirSiNoAdmin(ctx)
  if (redir) return redir
  ctx.res.setHeader('Cache-Control', 'no-store')
  const ahora = new Date()
  const hoy = fechaMadrid(ahora)
  const yo = await personaDeLaPeticion(ctx.req)
  const [fijos, google, festivos, bloqueos, claves, personas] = await Promise.all([
    listarGastosFijos({ hoy }),
    estadoGoogle(),
    listarFestivos(),
    listarBloqueos({ desde: ahora }),
    listarClaves(yo),
    yo?.puedeDarAcceso ? listarPersonas() : Promise.resolve([]),
  ])
  const apartados = armarApartados({
    nDuraciones: DURACIONES.length,
    nPlanes: Object.keys(PLANES).length,
    nFijos: fijos.activos.length,
    google: {
      configurado: google.configurado, conectado: google.conectado, revocado: Boolean(google.revocado),
      pendientes: google.pendientes || 0, errores: google.errores || 0,
    },
    nFestivos: festivos.filter((x) => x.fecha >= hoy).length,
    nBloqueos: bloqueos.length,
    acceso: yo?.puedeDarAcceso ? { compartida: Boolean(yo.compartida), activas: personas.filter((p) => p.activa).length } : null,
    nClaves: claves.filter((k) => !k.revocadaEn).length,
  })
  return { props: { apartados } }
}
