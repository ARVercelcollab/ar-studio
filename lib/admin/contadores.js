// Contadores del marco del panel: reservas de hoy, cosas por resolver de los miembros, avisos de
// Finanzas y el total de «Por revisar» (el punto de la campana). El menú los pide en cada pantalla,
// así que se guardan unos segundos; cualquier cambio hecho desde el panel los da por viejos.
import { agruparPorRevisar, entradaDeHoy } from './por-revisar.js'
import { listarReservas } from '../reservas/servicio.js'
import { listarSuscripciones } from '../suscripciones/servicio.js'
import { fechaMadrid, madridAInstante, sumarDias } from '../reservas/tiempo.js'

// Los avisos de Finanzas dentro de «Por revisar» (Calendly sin apuntar, pagos dobles, facturas
// que no llegan, repetidos…). Así los etiqueta lib/admin/por-revisar.js.
const CHIPS_FINANZAS = ['Revisar', 'Aviso']

// El mismo número que la tarjeta «Por revisar» del Inicio y la pantalla «Por revisar»: sale de
// lib/admin/por-revisar.js, sin copiar sus reglas (y sin calcular todo el Inicio)
export async function porRevisarAhora({ ahora = new Date() } = {}) {
  const entrada = await entradaDeHoy({ ahora })
  return {
    porRevisar: agruparPorRevisar(entrada).total,
    finanzas: (entrada.avisos || []).filter((a) => CHIPS_FINANZAS.includes(a.chip)).length,
  }
}

export async function contadoresDelMenu({ ahora = new Date() } = {}) {
  const hoy = fechaMadrid(ahora)
  let fallo = false
  const siFalla = (vacio) => () => { fallo = true; return vacio }
  const [reservas, subs, revisar] = await Promise.all([
    listarReservas({ desde: madridAInstante(hoy, '00:00'), hasta: madridAInstante(sumarDias(hoy, 1), '00:00') }).catch(siFalla([])),
    listarSuscripciones({ ahora }).catch(siFalla({ tareas: [] })),
    porRevisarAhora({ ahora }).catch(siFalla({ porRevisar: 0, finanzas: 0 })),
  ])
  return { valor: { reservasHoy: reservas.length, miembros: subs.tareas.length, finanzas: revisar.finanzas, porRevisar: revisar.porRevisar }, fallo }
}

// Solo números (nunca quién ha entrado). Cada instancia del servidor tiene su copia.
const CACHE_MS = 15000
let cache = null
let cambios = 0

// Lo llama rutaAdmin tras cada cambio que sale bien: el siguiente menú vuelve a contar
export function olvidarContadores() {
  cambios += 1
  cache = null
}

export async function contadoresConCache() {
  if (cache && cache.cambios === cambios && Date.now() - cache.en < CACHE_MS) return cache.valor
  const antes = cambios
  const { valor, fallo } = await contadoresDelMenu()
  // Si algo falló, no se guarda (los ceros no se quedan pegados); si hubo un cambio mientras se contaba, tampoco
  if (!fallo && antes === cambios) cache = { en: Date.now(), cambios, valor }
  return valor
}
