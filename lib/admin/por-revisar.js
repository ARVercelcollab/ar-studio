// «Por revisar»: todo lo que pide atención hoy, junto y agrupado. No calcula nada nuevo: reúne lo que
// ya calcula el Inicio (cobros pendientes, miembros por resolver y avisos de finanzas, facturas y
// Google Calendar) y lo reparte en grupos, cada uno con su número, su importe y el sitio donde se
// arregla. El total es el MISMO número que enseña la tarjeta «Por revisar» del Inicio (una fila = una
// cosa) y el que lleva la campana del marco: usa siempre totalPorRevisar().

import { fechaMadrid } from '../reservas/tiempo.js'
import { listarSuscripciones } from '../suscripciones/servicio.js'
import { googleConfigurado, estadoGoogle } from '../google/calendario.js'
import { cobrosSinFactura } from '../facturas/servicio.js'
import * as FIN from '../finanzas/servicio.js'
import * as C from '../finanzas/calculos.js'
import { pendienteAhora } from './inicio.js'

// Los grupos, en el orden en que se enseñan. «destino» es la pantalla donde se arregla.
export const GRUPOS = [
  { id: 'cuotas', titulo: ['cuota sin pagar', 'cuotas sin pagar'], texto: 'Cuotas de miembros que ya tocaban y no se han cobrado.', icono: 'tarjeta', destino: 'Miembros', enlace: '/admin/miembros?vista=sin_pagar' },
  { id: 'reservas', titulo: ['reserva sin cobrar', 'reservas sin cobrar'], texto: 'Reservas confirmadas que siguen sin pagar, hechas o por venir.', icono: 'cal', destino: 'Reservas', enlace: '/admin/reservas/lista?estado=sin_pagar' },
  { id: 'pagos', titulo: ['pago por revisar', 'pagos por revisar'], texto: 'Pagos duplicados, hechos tras cancelar o de una reserva en revisión.', icono: 'euro', destino: 'Reservas', enlace: '/admin/reservas/lista?estado=revisar' },
  { id: 'contratos', titulo: ['contrato sin firmar', 'contratos sin firmar'], texto: 'Miembros que aún no han firmado su contrato.', icono: 'doc', destino: 'Miembros', enlace: '/admin/miembros' },
  { id: 'fianzas', titulo: ['fianza por resolver', 'fianzas por resolver'], texto: 'Fianzas por recibir, fuera de plazo o por devolver.', icono: 'candado', destino: 'Miembros', enlace: '/admin/miembros' },
  { id: 'miembros', titulo: ['miembro por atender', 'miembros por atender'], texto: 'Pruebas que acaban, cobros cancelados y tarjetas que caducan.', icono: 'gente', destino: 'Miembros', enlace: '/admin/miembros' },
  { id: 'apuntes', titulo: ['apunte por mirar', 'apuntes por mirar'], texto: 'Posibles repetidos, facturas que no han llegado y Calendly sin apuntar.', icono: 'movs', destino: 'Movimientos', enlace: '/admin/movimientos' },
  { id: 'facturas', titulo: ['aviso de facturas', 'avisos de facturas'], texto: 'Cobros hechos a los que aún les falta la factura.', icono: 'doc', destino: 'Reservas', enlace: '/admin/reservas/lista?estado=todas' },
  { id: 'calendario', titulo: ['aviso de Google Calendar', 'avisos de Google Calendar'], texto: 'La conexión con el calendario o reservas que no han llegado a él.', icono: 'cal', destino: 'Ajustes', enlace: '/admin/ajustes/google' },
  { id: 'otros', titulo: ['cosa más', 'cosas más'], texto: 'Otros avisos del panel.', icono: 'info', destino: 'Inicio', enlace: '/admin' },
]

const GRUPO_DE_TAREA = { contrato: 'contratos', fianza_cobrar: 'fianzas', fianza_resolver: 'fianzas', prueba: 'miembros', cobro_externo: 'miembros', tarjeta: 'miembros' }
const GRUPO_DE_AVISO = {
  conflicto: 'pagos', duplicado: 'pagos', tras_cancelar: 'pagos', baja_extra: 'pagos',
  calendly: 'apuntes', calendly_ajuste: 'apuntes', factura_falta: 'apuntes', repetido: 'apuntes',
  sin_factura: 'facturas', google: 'calendario',
}

// Una fila de la pantalla: { clave, grupo, urgente, titulo, detalle, importeCent|null, enlace|null }
// Las filas son las mismas, una a una, que las de la tarjeta del Inicio.
export function filasPorRevisar({ porCobrar, porResolver, avisos = [] }) {
  return [
    ...(porCobrar?.items || []).map((x) => ({
      clave: x.clave, grupo: x.tipo === 'cuota' ? 'cuotas' : 'reservas', urgente: Boolean(x.impago), vencida: x.tipo === 'cuota' && Boolean(x.impago),
      titulo: x.titulo, detalle: x.detalle, importeCent: x.importeCent ?? null, enlace: x.enlace || null,
    })),
    ...(porResolver?.items || []).map((x) => ({
      clave: x.clave, grupo: GRUPO_DE_TAREA[x.tipo] || 'miembros', urgente: Boolean(x.urgente), vencida: x.tipo === 'fianza_cobrar' && Boolean(x.urgente),
      titulo: x.titulo, detalle: x.detalle, importeCent: null, enlace: x.enlace || null,
    })),
    ...avisos.map((a, i) => ({
      clave: `a${i}`, grupo: GRUPO_DE_AVISO[a.tipo] || 'otros', urgente: a.nivel === 'error', vencida: false,
      titulo: a.chip, detalle: a.texto, importeCent: null, enlace: a.enlace || null,
    })),
  ]
}

const plural = (n, [uno, varios]) => `${n} ${n === 1 ? uno : varios}`

// Reparte las filas en grupos (solo los que tienen algo) y saca las cifras de arriba.
export function agruparPorRevisar(entrada) {
  const filas = filasPorRevisar(entrada)
  const grupos = GRUPOS.map((g) => {
    const items = filas.filter((f) => f.grupo === g.id)
      .sort((a, b) => Number(b.urgente) - Number(a.urgente))
    const conImporte = items.filter((f) => f.importeCent !== null)
    const urgentes = items.filter((f) => f.urgente).length
    // Con una sola cosa, el botón va directo a su ficha; con varias, a la lista
    const enlace = items.length === 1 && items[0].enlace ? items[0].enlace : g.enlace
    return {
      id: g.id, n: items.length, urgentes, icono: g.icono, titulo: plural(items.length, g.titulo), texto: g.texto,
      importeCent: conImporte.length ? conImporte.reduce((a, f) => a + f.importeCent, 0) : null,
      destino: g.destino, enlace, items,
    }
  }).filter((g) => g.n > 0)
    // Primero los grupos con algo urgente (manteniendo el orden de siempre dentro de cada tramo)
    .map((g, i) => ({ g, i }))
    .sort((a, b) => Number(b.g.urgentes > 0) - Number(a.g.urgentes > 0) || a.i - b.i)
    .map((x) => x.g)
  return {
    total: filas.length,
    nGrupos: grupos.length,
    urgentes: filas.filter((f) => f.urgente).length,
    // Dinero que se espera cobrar (cuotas y reservas sin pagar)
    dineroCent: filas.reduce((a, f) => a + (f.importeCent || 0), 0),
    dineroN: filas.filter((f) => f.importeCent !== null).length,
    // Cuotas que ya deberían estar cobradas y fianzas fuera de plazo
    fueraDePlazo: filas.filter((f) => f.vencida).length,
    grupos,
  }
}

// Lo mismo que calcula el Inicio para su tarjeta «Por revisar» (otrosAvisos incluido), sin el resto
export async function entradaDeHoy({ ahora }) {
  const hoy = fechaMadrid(ahora)
  const subs = await listarSuscripciones({ vista: 'activas', ahora })
  // base.revisar no depende del periodo: se lee con el mes de hoy
  const base = await FIN.datosDelPeriodo(C.periodoActual('mes', hoy), { hoy })
  const google = googleConfigurado() ? await estadoGoogle().catch(() => null) : null
  const avisosGoogle = !google ? [] : google.revocado
    ? [{ tipo: 'google', nivel: 'error', chip: 'Calendario', texto: 'Google ha cortado la conexión con el calendario: vuelve a conectarlo', enlace: '/admin/ajustes/google' }]
    : !google.conectado
      ? [{ tipo: 'google', nivel: 'info', chip: 'Configurar', texto: 'Conecta Google Calendar para que las reservas salgan en el calendario', enlace: '/admin/ajustes/google' }]
      : google.errores > 0
        ? [{ tipo: 'google', nivel: 'aviso', chip: 'Calendario', texto: google.errores === 1 ? '1 reserva no ha llegado a Google Calendar' : `${google.errores} reservas no han llegado a Google Calendar`, enlace: '/admin/ajustes/google' }]
        : []
  const sinFactura = await cobrosSinFactura({ ahora }).catch(() => ({ reservas: [], cuotas: [] }))
  const nSinFactura = sinFactura.reservas.length + sinFactura.cuotas.length
  const avisosFactura = !nSinFactura ? [] : [{
    tipo: 'sin_factura', nivel: 'aviso', chip: 'Factura',
    texto: nSinFactura === 1 ? '1 cobro sin factura: emítela desde su ficha' : `${nSinFactura} cobros sin factura: emítelas desde su ficha`,
    enlace: sinFactura.reservas[0] ? `/admin/reserva/${sinFactura.reservas[0].id}` : `/admin/miembros/${sinFactura.cuotas[0].suscripcionId}`,
  }]
  const pendiente = await pendienteAhora({ hoy, ahora, tareas: subs.tareas })
  const avisos = [
    ...avisosFactura,
    ...avisosGoogle,
    ...base.revisar.map((a) => ({ tipo: a.tipo, nivel: a.urgente ? 'error' : 'aviso', chip: a.urgente ? 'Revisar' : 'Aviso', texto: a.texto, enlace: a.enlace })),
  ]
  return { porCobrar: pendiente.porCobrar, porResolver: pendiente.porResolver, avisos }
}

// Todo lo de la pantalla «Por revisar»
export async function datosPorRevisar({ ahora = new Date() } = {}) {
  return { hoy: fechaMadrid(ahora), ...agruparPorRevisar(await entradaDeHoy({ ahora })) }
}

// El número de cosas por revisar (el de la tarjeta del Inicio y el de la campana)
export async function totalPorRevisar({ ahora = new Date() } = {}) {
  return (await datosPorRevisar({ ahora })).total
}
