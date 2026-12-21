// Contadores del marco del panel: reservas de hoy, cosas por resolver de los miembros, avisos de
// Finanzas, el total de «Por revisar» (el punto de la campana) y quién ha entrado (pie del menú).
// GET, con sesión del panel. Si algo falla, devuelve ceros (el menú no debe romperse).
import { rutaAdmin } from '../../../lib/admin/api'
import { personaDeLaPeticion } from '../../../lib/admin/auth'
import { datosInicio } from '../../../lib/admin/inicio'
import { periodoActual } from '../../../lib/finanzas/calculos'
import { listarReservas } from '../../../lib/reservas/servicio'
import { listarSuscripciones } from '../../../lib/suscripciones/servicio'
import { fechaMadrid, madridAInstante, sumarDias } from '../../../lib/reservas/tiempo'

// Los avisos de Finanzas dentro de «Por revisar» (los de lib/finanzas: Calendly sin apuntar,
// pagos dobles, facturas que no llegan, repetidos…). Así los etiqueta lib/admin/inicio.js.
const CHIPS_FINANZAS = ['Revisar', 'Aviso']

// Lo mismo que cuenta la tarjeta «Por revisar» del Inicio (components/admin/inicio/PorRevisar.jsx):
// lo que hay por cobrar, los miembros por resolver y los avisos. Sale de datosInicio, sin copiar
// sus reglas, para que el número de la campana y el de la tarjeta sean siempre el mismo.
export async function porRevisarAhora({ ahora = new Date() } = {}) {
  const hoy = fechaMadrid(ahora)
  const d = await datosInicio({ periodo: periodoActual('mes', hoy), comparar: 'anterior' }, { ahora })
  const avisos = d.otrosAvisos || []
  return {
    porRevisar: (d.porCobrar?.items.length || 0) + (d.porResolver?.items.length || 0) + avisos.length,
    finanzas: avisos.filter((a) => CHIPS_FINANZAS.includes(a.chip)).length,
  }
}

export async function contadoresDelMenu({ ahora = new Date() } = {}) {
  const hoy = fechaMadrid(ahora)
  const [reservas, subs, revisar] = await Promise.all([
    listarReservas({ desde: madridAInstante(hoy, '00:00'), hasta: madridAInstante(sumarDias(hoy, 1), '00:00') }).catch(() => []),
    listarSuscripciones({ ahora }).catch(() => ({ tareas: [] })),
    porRevisarAhora({ ahora }).catch(() => ({ porRevisar: 0, finanzas: 0 })),
  ])
  return { reservasHoy: reservas.length, miembros: subs.tareas.length, finanzas: revisar.finanzas, porRevisar: revisar.porRevisar }
}

// El menú los pide en cada pantalla: se guardan unos segundos para no repetir todas las
// consultas del Inicio en cada clic (cada instancia del servidor tiene su copia)
const CACHE_MS = 15000
let cache = null
async function contadoresConCache() {
  if (cache && Date.now() - cache.en < CACHE_MS) return cache.valor
  const valor = await contadoresDelMenu()
  cache = { en: Date.now(), valor }
  return valor
}

export default rutaAdmin(async (req, res) => {
  const p = await personaDeLaPeticion(req)
  const persona = p ? { nombre: p.nombre, email: p.email, iniciales: p.iniciales, puedeDarAcceso: p.puedeDarAcceso, compartida: p.compartida } : null
  res.status(200).json({ ...(await contadoresConCache()), persona })
}, { metodos: ['GET'], calendario: false })
