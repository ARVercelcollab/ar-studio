// Ajustes: índice de tarjetas (icono, frase y estado) que llevan a cada apartado. Los precios, reglas y
// planes (solo lectura, se cambian en lib/reservas/config.js) están en /admin/ajustes/reglas.
import ResumenAjustes from '../../../components/admin/ajustes/Resumen'
import { armarApartados } from '../../../components/admin/ajustes/apartados'
import { redirigirSiNoAdmin, personaDeLaPeticion } from '../../../lib/admin/auth'
import { listarPersonas } from '../../../lib/admin/cuentas'
import { listarClaves } from '../../../lib/agentes/claves'
import { query } from '../../../lib/db/index'
import { fechaMadrid } from '../../../lib/reservas/tiempo'
import { DURACIONES, PLANES } from '../../../lib/reservas/config'
import { listarFestivos, listarBloqueos } from '../../../lib/reservas/servicio'
import { listarGastosFijos, ajustesFinanzas, cobraCalendly } from '../../../lib/finanzas/servicio'
import { textoMes, mesDe, sumarMesesMes } from '../../../lib/finanzas/calculos'
import { estadoGoogle } from '../../../lib/google/calendario'

export default ResumenAjustes

export async function getServerSideProps(ctx) {
  const redir = await redirigirSiNoAdmin(ctx)
  if (redir) return redir
  ctx.res.setHeader('Cache-Control', 'no-store')
  const ahora = new Date()
  const hoy = fechaMadrid(ahora)
  const yo = await personaDeLaPeticion(ctx.req)
  const [fijos, google, festivos, bloqueos, aj, cal, claves, personas] = await Promise.all([
    listarGastosFijos({ hoy }),
    estadoGoogle(),
    listarFestivos(),
    listarBloqueos({ desde: ahora }),
    ajustesFinanzas(undefined, { hoy }),
    query('SELECT mes::text AS mes FROM calendly_meses'),
    listarClaves(yo),
    yo?.puedeDarAcceso ? listarPersonas() : Promise.resolve([]),
  ])
  const mesHoy = mesDe(hoy)
  const anterior = sumarMesesMes(mesHoy, -1)
  const apuntados = new Set(cal.rows.map((r) => r.mes.slice(0, 7)))
  const apartados = armarApartados({
    nDuraciones: DURACIONES.length,
    nPlanes: Object.keys(PLANES).length,
    nFijos: fijos.activos.length,
    google: {
      configurado: google.configurado, conectado: google.conectado, revocado: Boolean(google.revocado),
      pendientes: google.pendientes || 0, errores: google.errores || 0,
    },
    calendly: {
      sigue: cobraCalendly(aj, mesHoy),
      hasta: aj.calendlyHasta && !['sigue', 'nunca'].includes(aj.calendlyHasta) ? textoMes(aj.calendlyHasta) : null,
      falta: anterior >= aj.desde && cobraCalendly(aj, anterior) && !apuntados.has(anterior) ? textoMes(anterior) : null,
    },
    nFestivos: festivos.filter((x) => x.fecha >= hoy).length,
    nBloqueos: bloqueos.length,
    acceso: yo?.puedeDarAcceso ? { compartida: Boolean(yo.compartida), activas: personas.filter((p) => p.activa).length } : null,
    nClaves: claves.filter((k) => !k.revocadaEn).length,
  })
  return { props: { apartados } }
}
