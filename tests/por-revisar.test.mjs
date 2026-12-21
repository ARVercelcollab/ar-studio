// «Por revisar»: el reparto en grupos (puro) y que el total sea el mismo que el de la tarjeta del
// Inicio (con una base de datos Postgres real en memoria, PGlite)
process.env.PGLITE_DIR = 'memoria'
process.env.PAGOS_PROVEEDOR = 'simulado'

import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import { cerrarDb, query } from '../lib/db/index.js'
import * as S from '../lib/reservas/servicio.js'
import * as SUS from '../lib/suscripciones/servicio.js'
import * as FIN from '../lib/finanzas/servicio.js'
import * as C from '../lib/finanzas/calculos.js'
import * as I from '../lib/admin/inicio.js'
import * as R from '../lib/admin/por-revisar.js'
import { fechaMadrid, sumarDias, diaSemana } from '../lib/reservas/tiempo.js'

after(() => cerrarDb())

// ---------- Reparto en grupos (sin base de datos) ----------

const cuota = (n, impago, cent = 14900) => ({ clave: `c${n}`, tipo: 'cuota', titulo: `Miembro ${n}`, detalle: 'Cuota sin pagar', importeCent: cent, enlace: `/admin/miembros/${n}`, impago })
const reserva = (n, cent = 6000) => ({ clave: `r${n}`, tipo: 'reserva', titulo: `Cliente ${n}`, detalle: 'Reserva sin pagar', importeCent: cent, enlace: `/admin/reserva/${n}`, impago: false })
const tarea = (n, tipo, urgente = false) => ({ clave: `t${n}`, tipo, urgente, titulo: `Miembro ${n}`, detalle: tipo, enlace: `/admin/miembros/${n}` })

test('agrupar: cada fila va a su grupo, con su número y su importe', () => {
  const g = R.agruparPorRevisar({
    porCobrar: { items: [cuota(1, true), cuota(2, false, 10000), reserva(3), reserva(4, 4000)] },
    porResolver: { items: [tarea(5, 'contrato'), tarea(6, 'fianza_cobrar', true), tarea(7, 'fianza_resolver'), tarea(8, 'prueba')] },
    avisos: [
      { tipo: 'repetido', nivel: 'aviso', chip: 'Aviso', texto: '¿Repetido?', enlace: '/admin/movimientos/gastos/9' },
      { tipo: 'duplicado', nivel: 'error', chip: 'Revisar', texto: 'Dos pagos', enlace: '/admin/reserva/10' },
      { tipo: 'sin_factura', nivel: 'aviso', chip: 'Factura', texto: '2 cobros sin factura', enlace: '/admin/reserva/11' },
      { tipo: 'google', nivel: 'info', chip: 'Configurar', texto: 'Conecta Google', enlace: '/admin/ajustes/google' },
    ],
  })
  const por = Object.fromEntries(g.grupos.map((x) => [x.id, x]))
  assert.equal(g.total, 12)
  assert.equal(g.total, g.grupos.reduce((a, x) => a + x.n, 0), 'los grupos suman el total')
  assert.equal(por.cuotas.n, 2)
  assert.equal(por.cuotas.importeCent, 24900)
  assert.equal(por.reservas.n, 2)
  assert.equal(por.reservas.importeCent, 10000)
  assert.equal(por.contratos.n, 1)
  assert.equal(por.fianzas.n, 2)
  assert.equal(por.fianzas.importeCent, null, 'sin importe, no se enseña')
  assert.equal(por.miembros.n, 1)
  assert.equal(por.apuntes.n, 1)
  assert.equal(por.pagos.n, 1)
  assert.equal(por.facturas.n, 1)
  assert.equal(por.calendario.n, 1)
  assert.equal(g.nGrupos, 9)
  assert.equal(g.dineroCent, 34900)
  assert.equal(g.dineroN, 4)
  // Urgente: cuota con impago, fianza fuera de plazo y el pago duplicado
  assert.equal(g.urgentes, 3)
  // Fuera de plazo: la cuota con impago y la fianza vencida
  assert.equal(g.fueraDePlazo, 2)
})

test('agrupar: los grupos con algo urgente van primero y dentro de cada grupo, lo urgente primero', () => {
  const g = R.agruparPorRevisar({
    porCobrar: { items: [reserva(1), cuota(2, false), cuota(3, true)] },
    porResolver: { items: [tarea(4, 'contrato')] },
    avisos: [],
  })
  assert.deepEqual(g.grupos.map((x) => x.id), ['cuotas', 'reservas', 'contratos'])
  assert.deepEqual(g.grupos[0].items.map((f) => f.clave), ['c3', 'c2'])
  assert.equal(g.grupos[0].urgentes, 1)
})

test('agrupar: con una sola cosa, el botón va directo a su ficha; con varias, a la lista', () => {
  const uno = R.agruparPorRevisar({ porCobrar: { items: [reserva(7)] }, porResolver: { items: [] }, avisos: [] })
  assert.equal(uno.grupos[0].enlace, '/admin/reserva/7')
  assert.equal(uno.grupos[0].titulo, '1 reserva sin cobrar')
  const dos = R.agruparPorRevisar({ porCobrar: { items: [reserva(7), reserva(8)] }, porResolver: { items: [] }, avisos: [] })
  assert.equal(dos.grupos[0].enlace, '/admin/reservas/lista?estado=sin_pagar')
  assert.equal(dos.grupos[0].titulo, '2 reservas sin cobrar')
  assert.equal(dos.grupos[0].destino, 'Reservas')
})

test('agrupar: un aviso de un tipo desconocido no se pierde (va a «otros»)', () => {
  const g = R.agruparPorRevisar({ porCobrar: { items: [] }, porResolver: { items: [] }, avisos: [{ tipo: 'raro', nivel: 'info', chip: 'Aviso', texto: 'x', enlace: null }] })
  assert.equal(g.total, 1)
  assert.equal(g.grupos[0].id, 'otros')
})

test('agrupar: sin nada, todo a cero y sin grupos («Nada por revisar»)', () => {
  const g = R.agruparPorRevisar({ porCobrar: { items: [] }, porResolver: { items: [] }, avisos: [] })
  assert.deepEqual([g.total, g.nGrupos, g.urgentes, g.dineroCent, g.fueraDePlazo, g.grupos.length], [0, 0, 0, 0, 0, 0])
})

// ---------- Con la base de datos: el mismo número que el Inicio ----------

const HOY = fechaMadrid(new Date())
let n = 0
const email = () => `rev${++n}@example.com`
const usados = new Set()
async function laborable(dias) {
  const { rows } = await query('SELECT fecha::text AS fecha FROM festivos')
  const fest = new Set(rows.map((r) => r.fecha))
  let f = sumarDias(HOY, dias)
  while ([0, 6].includes(diaSemana(f)) || fest.has(f) || usados.has(f)) f = sumarDias(f, 1)
  usados.add(f)
  return f
}
const base = { actividad: 'Fotos', fondos: 'no', equipo: [] }
const cuentaDelInicio = (d) => d.porCobrar.items.length + d.porResolver.items.length + d.otrosAvisos.length

test('el total de Por revisar es el de la tarjeta del Inicio, con la base vacía y con cosas por revisar', async () => {
  const periodo = C.periodoActual('mes', HOY)
  const vacio = await R.totalPorRevisar()
  assert.equal(vacio, cuentaDelInicio(await I.datosInicio({ periodo, comparar: 'anterior' })))

  // Una reserva sin pagar, un miembro con la fianza fuera de plazo y dos gastos iguales (¿repetido?)
  await S.crearReservaManual({ ...base, fecha: await laborable(3), desde: '10:00', hasta: '14:00', nombre: 'Cliente', apellidos: 'De prueba', email: email(), telefono: '600000001' })
  const { suscripcion: sus } = await SUS.crearSuscripcion({ plan: 'creator', nombre: 'Miembro', apellidos: 'De prueba', email: email(), telefono: '600000002', fechaInicio: sumarDias(HOY, -6), fianza: { estado: 'pendiente' } })
  await query('UPDATE suscripciones SET fianza_limite = $2::date WHERE id = $1', [sus.id, sumarDias(HOY, -3)])
  const cat = (await query(`SELECT id FROM gasto_categorias WHERE clave = 'aquaservice'`)).rows[0].id
  for (let i = 0; i < 2; i++) await FIN.crearGasto({ fecha: HOY, categoriaId: cat, concepto: `Agua ${i}`, tipoFactura: 'nif', ivaPct: 21, importe: '32,00', metodoPago: 'tarjeta' }, { hoy: HOY })

  const d = await R.datosPorRevisar()
  const inicio = await I.datosInicio({ periodo, comparar: 'anterior' })
  assert.ok(d.total > vacio)
  assert.equal(d.total, cuentaDelInicio(inicio), 'mismo número que la tarjeta del Inicio')
  assert.equal(await R.totalPorRevisar(), d.total, 'y que el de la campana')
  assert.equal(d.total, d.grupos.reduce((a, g) => a + g.n, 0))
  const ids = d.grupos.map((g) => g.id)
  assert.ok(ids.includes('reservas'), 'la reserva sin pagar')
  assert.ok(ids.includes('cuotas'), 'la cuota sin pagar')
  assert.ok(ids.includes('fianzas'), 'la fianza fuera de plazo')
  assert.ok(ids.includes('apuntes'), 'los dos gastos iguales')
  assert.ok(d.dineroCent > 0)
  assert.ok(d.fueraDePlazo >= 2)
  // Las filas son las mismas que las de la tarjeta, una a una
  const claves = d.grupos.flatMap((g) => g.items.map((f) => f.clave)).filter((c) => !c.startsWith('a'))
  assert.deepEqual(claves.sort(), [...inicio.porCobrar.items.map((x) => x.clave), ...inicio.porResolver.items.map((x) => x.clave)].sort())
})
