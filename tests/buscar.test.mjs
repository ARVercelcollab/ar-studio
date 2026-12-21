// Buscador global (lib/admin/buscar.js): cómo se interpreta lo escrito y qué encuentra en cada grupo,
// con una base Postgres en memoria (PGlite). Todo con datos inventados.
process.env.PGLITE_DIR = 'memoria'
process.env.PAGOS_PROVEEDOR = 'simulado'
process.env.FACTURA_EMISOR_NOMBRE = 'Emisora de Prueba'
process.env.FACTURA_EMISOR_NIF = 'X0000000T'
process.env.FACTURA_EMISOR_DIRECCION = 'Calle Falsa 1|46007 València|España'

import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { cerrarDb, query } from '../lib/db/index.js'
import * as S from '../lib/reservas/servicio.js'
import * as SUS from '../lib/suscripciones/servicio.js'
import * as FIN from '../lib/finanzas/servicio.js'
import * as F from '../lib/facturas/servicio.js'
import * as B from '../lib/admin/buscar.js'
import { fechaMadrid, sumarDias, diaSemana } from '../lib/reservas/tiempo.js'

after(() => cerrarDb())

// ---------- Sin base de datos ----------

test('importeDeTexto: coma, punto, miles y euros', () => {
  assert.equal(B.importeDeTexto('96,80'), 9680)
  assert.equal(B.importeDeTexto('96.80'), 9680)
  assert.equal(B.importeDeTexto('96'), 9600)
  assert.equal(B.importeDeTexto('96,8'), 9680)
  assert.equal(B.importeDeTexto('96 €'), 9600)
  assert.equal(B.importeDeTexto('1.499,00'), 149900)
  assert.equal(B.importeDeTexto('1.499'), 149900)
  assert.equal(B.importeDeTexto('1,499.50'), 149950)
  assert.equal(B.importeDeTexto('0'), null)
  assert.equal(B.importeDeTexto('96,801'), null)
  assert.equal(B.importeDeTexto('AR-123'), null)
  assert.equal(B.importeDeTexto(''), null)
})

test('interpretarBusqueda: texto, teléfono, código e importe', () => {
  const nombre = B.interpretarBusqueda('  Ángela   Mora ')
  assert.deepEqual(nombre.palabras, ['angela', 'mora'])
  assert.equal(nombre.cifras, null)
  assert.equal(nombre.importeCent, null)
  const tel = B.interpretarBusqueda('+34 613 39 55 33')
  assert.equal(tel.cifras, '613395533')
  assert.equal(tel.importeCent, null)
  const imp = B.interpretarBusqueda('96,80')
  assert.equal(imp.importeCent, 9680)
  assert.equal(imp.cifras, null)
  const cod = B.interpretarBusqueda('AR-S-2026-004')
  assert.deepEqual(cod.palabras, ['ar-s-2026-004'])
  assert.equal(cod.importeCent, null)
  assert.equal(cod.cifras, null)
  // Mucho texto: se recorta y no se pasa de seis palabras
  assert.ok(B.interpretarBusqueda('a '.repeat(100)).palabras.length <= 6)
  assert.ok(B.interpretarBusqueda('x'.repeat(500)).texto.length <= 80)
})

test('buscable: hacen falta dos caracteres', () => {
  assert.equal(B.buscable(''), false)
  assert.equal(B.buscable(' a '), false)
  assert.equal(B.buscable('ab'), true)
})

// ---------- Con base de datos ----------

const HOY = fechaMadrid(new Date())
let n = 0
const email = () => `bus${++n}@example.com`
const usados = new Set()
async function laborable(dias) {
  const { rows } = await query('SELECT fecha::text AS fecha FROM festivos')
  const fest = new Set(rows.map((r) => r.fecha))
  let f = sumarDias(HOY, dias)
  while ([0, 6].includes(diaSemana(f)) || fest.has(f) || usados.has(f)) f = sumarDias(f, 1)
  usados.add(f)
  return f
}
const ids = {}
const base = { actividad: 'Fotos', fondos: 'no', equipo: [] }

before(async () => {
  // Una clienta con dos reservas (una pagada con factura completa, otra sin pagar) y tilde en el nombre
  const r1 = await S.crearReservaManual({ ...base, fecha: await laborable(-9), desde: '10:00', hasta: '12:00', nombre: 'Ángela', apellidos: 'Buscada Prueba', email: 'angela.buscada@example.com', telefono: '613 39 55 33' })
  await S.marcarPagada(r1.id, { metodo: 'bizum', fecha: sumarDias(HOY, -9) })
  ids.r1 = r1
  ids.f1 = (await F.emitirFactura(r1.id, { nombre: 'Estudio Ejemplo SL', nif: 'B00000000', direccion: 'Calle 2, València' })).factura
  ids.r2 = await S.crearReservaManual({ ...base, fecha: await laborable(5), desde: '16:00', hasta: '18:00', nombre: 'Ángela', apellidos: 'Buscada Prueba', email: 'ANGELA.BUSCADA@example.com', telefono: '' })
  // Otra persona, cobrada, con ticket simplificado
  const r3 = await S.crearReservaManual({ ...base, fecha: await laborable(-7), desde: '10:00', hasta: '13:00', nombre: 'Otro', apellidos: 'Cliente de prueba', email: email(), telefono: '699 111 222' })
  await S.marcarPagada(r3.id, { metodo: 'efectivo', fecha: sumarDias(HOY, -7) })
  ids.r3 = r3
  ids.f3 = (await F.emitirFactura(r3.id)).factura
  // Una miembro
  const { suscripcion } = await SUS.crearSuscripcion({ plan: 'creator', nombre: 'Miembra', apellidos: 'Del Plan Prueba', email: email(), telefono: '655 000 111', fechaInicio: sumarDias(HOY, -3), fianza: { estado: 'sin_fianza' }, primeraPagada: { metodo: 'stripe', fecha: sumarDias(HOY, -3) } })
  ids.sus = suscripcion
  // Movimientos: un gasto, un ingreso a mano y una factura manual (AR-M)
  const cat = (await query(`SELECT id FROM gasto_categorias WHERE clave = 'luz'`)).rows[0].id
  ids.g = (await FIN.crearGasto({ categoriaId: cat, importe: '96,80', fecha: sumarDias(HOY, -2), tipoFactura: 'nif', ivaPct: 21, concepto: 'Recibo de la luz', proveedor: 'Eléctrica Ejemplo', numFactura: 'EJ-2026-77' })).id
  ids.i = (await FIN.crearIngresoManual({ tipo: 'extras', sentido: 'cobro', fecha: sumarDias(HOY, -1), concepto: 'Fondo verde de prueba', importe: '30', ivaPct: 21 })).id
  ids.m = (await FIN.crearIngresoManual({ tipo: 'factura_manual', sentido: 'cobro', fecha: sumarDias(HOY, -1), concepto: 'Sesión de producto', importe: '250', ivaPct: 21, facturaRef: 'AR-M-2026-001', clienteNombre: 'Marca Manual SL' })).id
})

const titulos = (g) => g.items.map((i) => i.titulo)

test('busca por nombre sin tildes ni mayúsculas, y junta a la clienta en uno', async () => {
  for (const q of ['angela', 'ÁNGELA buscada', 'buscada prueba']) {
    const r = await B.buscar(q)
    assert.equal(r.grupos.clientes.items.length, 1, q)
    assert.equal(r.grupos.clientes.items[0].titulo, 'Ángela Buscada Prueba')
    assert.equal(r.grupos.clientes.items[0].etiqueta[0], '2 reservas')
    assert.equal(r.grupos.reservas.items.length, 2, q)
    assert.match(r.grupos.clientes.items[0].href, /^\/admin\/reservas\/clientes\?c=e%3Aangela\.buscada%40example\.com$/)
  }
})

test('una clienta con solo una reserva cancelada sale con «0 reservas», como en su ficha', async () => {
  const r = await S.crearReservaManual({ ...base, fecha: await laborable(7), desde: '10:00', hasta: '12:00', nombre: 'Solo', apellidos: 'Cancelada Zeta', email: email(), telefono: '' })
  await query(`UPDATE reservas SET estado = 'cancelada' WHERE id = $1`, [r.id])
  const res = await B.buscar('cancelada zeta')
  assert.equal(res.grupos.clientes.items.length, 1)
  assert.equal(res.grupos.clientes.items[0].etiqueta[0], '0 reservas')
})

test('busca por correo y por teléfono escrito de cualquier forma', async () => {
  assert.equal((await B.buscar('angela.buscada@example')).grupos.clientes.items.length, 1)
  for (const q of ['613395533', '613 39 55', '613-39-55-33', '+34 613 39 55 33']) {
    const r = await B.buscar(q)
    assert.equal(r.grupos.clientes.items.length, 1, q)
    assert.equal(r.grupos.reservas.items.length, 1, q)
  }
  assert.equal((await B.buscar('611111111')).total, 0)
})

test('busca por el código de la reserva', async () => {
  const r = await B.buscar(ids.r1.codigo.toLowerCase())
  assert.deepEqual(r.grupos.reservas.items.map((i) => i.id), [ids.r1.id])
  assert.equal(r.grupos.reservas.items[0].href, `/admin/reserva/${ids.r1.id}`)
  assert.equal(r.grupos.clientes.items.length, 0)
  // Y la factura de esa reserva sale al buscar el código de la reserva
  assert.deepEqual(r.grupos.facturas.items.map((i) => i.titulo), [ids.f1.codigo])
})

test('busca facturas por su número (completas, simplificadas y a mano) y las abre en su ficha', async () => {
  const completa = await B.buscar(ids.f1.codigo)
  assert.deepEqual(completa.grupos.facturas.items.map((i) => i.titulo), [ids.f1.codigo])
  assert.equal(completa.grupos.facturas.items[0].sub, 'Estudio Ejemplo SL')
  assert.equal(completa.grupos.facturas.items[0].href, `/admin/reserva/${ids.r1.id}`)
  const simplificada = await B.buscar(ids.f3.codigo.toLowerCase())
  assert.deepEqual(simplificada.grupos.facturas.items.map((i) => i.titulo), [ids.f3.codigo])
  // Sin nombre en la factura, se ve el de la reserva
  assert.match(simplificada.grupos.facturas.items[0].sub, /Otro Cliente de prueba/)
  const manual = await B.buscar('AR-M-2026-001')
  assert.deepEqual(manual.grupos.facturas.items.map((i) => i.titulo), ['AR-M-2026-001'])
  assert.equal(manual.grupos.facturas.items[0].href, `/admin/movimientos/ingresos/${ids.m}`)
  // La factura a mano no se repite en Movimientos
  assert.equal(manual.grupos.movimientos.items.length, 0)
  // Por el nombre del cliente de la factura
  assert.equal((await B.buscar('marca manual')).grupos.facturas.items.length, 1)
})

test('busca por importe: «96,80», «96.80», «96,8 €» y «250»', async () => {
  for (const q of ['96,80', '96.80', '96,8 €']) {
    const r = await B.buscar(q)
    assert.deepEqual(r.grupos.movimientos.items.map((i) => i.id), [`g${ids.g}`], q)
    assert.equal(r.grupos.movimientos.items[0].importeCent, 9680)
    assert.equal(r.grupos.movimientos.items[0].href, `/admin/movimientos/gastos/${ids.g}`)
  }
  // 250 € es la factura a mano, con IVA
  assert.deepEqual(titulos((await B.buscar('250')).grupos.facturas), ['AR-M-2026-001'])
  // El importe de una reserva y de una cuota también lleva a su sitio
  const precio = (await query('SELECT precio_cent FROM reservas WHERE id = $1', [ids.r1.id])).rows[0].precio_cent
  const porPrecio = await B.buscar((precio / 100).toFixed(2).replace('.', ','))
  assert.ok(porPrecio.grupos.reservas.items.some((i) => i.id === ids.r1.id))
  const cuota = (await query('SELECT importe_cent FROM cuotas WHERE suscripcion_id = $1', [ids.sus.id])).rows[0].importe_cent
  const porCuota = await B.buscar((cuota / 100).toFixed(2).replace('.', ','))
  assert.ok(porCuota.grupos.miembros.items.some((i) => i.id === ids.sus.id))
})

test('busca movimientos por concepto, proveedor y número de factura del proveedor', async () => {
  assert.deepEqual((await B.buscar('recibo luz')).grupos.movimientos.items.map((i) => i.id), [`g${ids.g}`])
  assert.deepEqual((await B.buscar('eléctrica ejemplo')).grupos.movimientos.items.map((i) => i.id), [`g${ids.g}`])
  assert.deepEqual((await B.buscar('EJ-2026-77')).grupos.movimientos.items.map((i) => i.id), [`g${ids.g}`])
  const fondo = await B.buscar('fondo verde')
  assert.deepEqual(fondo.grupos.movimientos.items.map((i) => i.id), [`i${ids.i}`])
  assert.equal(fondo.grupos.movimientos.items[0].href, `/admin/movimientos/ingresos/${ids.i}`)
})

test('busca miembros por nombre, teléfono y código, y abre su ficha', async () => {
  for (const q of ['miembra', '655 000', ids.sus.codigo]) {
    const r = await B.buscar(q)
    assert.deepEqual(r.grupos.miembros.items.map((i) => i.id), [ids.sus.id], q)
    assert.equal(r.grupos.miembros.items[0].href, `/admin/miembros/${ids.sus.id}`)
  }
})

test('sin resultados, con menos de dos caracteres y con comodines de LIKE', async () => {
  const nada = await B.buscar('zzzzqqqq')
  assert.equal(nada.total, 0)
  assert.deepEqual(Object.keys(nada.grupos), B.GRUPOS)
  assert.equal((await B.buscar('a')).total, 0)
  assert.equal((await B.buscar('')).total, 0)
  // % y _ se buscan tal cual: no valen de comodín
  assert.equal((await B.buscar('%%')).total, 0)
  assert.equal((await B.buscar('_ngela')).total, 0)
  // Un intento de inyección no rompe nada ni encuentra nada
  const raro = await B.buscar(`'; DROP TABLE reservas; --`)
  assert.equal(raro.total, 0)
  assert.equal((await query('SELECT count(*)::int AS n FROM reservas')).rows[0].n > 0, true)
})

test('límite por grupo: no más de 8 y avisa de que hay más', async () => {
  for (let i = 0; i < 10; i++) {
    await FIN.crearIngresoManual({ tipo: 'otro', sentido: 'cobro', fecha: sumarDias(HOY, -20 - i), concepto: `Ingreso repetido ${i}`, importe: '10', ivaPct: 21 })
  }
  const r = await B.buscar('ingreso repetido')
  assert.equal(r.grupos.movimientos.items.length, B.LIMITE_POR_GRUPO)
  assert.equal(r.grupos.movimientos.hayMas, true)
  // Del más reciente al más antiguo
  const fechas = r.grupos.movimientos.items.map((i) => i.fecha)
  assert.deepEqual(fechas, [...fechas].sort().reverse())
  assert.equal(r.grupos.clientes.hayMas, false)
})

test('sugerencias: ejemplos reales para el estado vacío', async () => {
  const s = await B.sugerencias()
  assert.ok(s.some((x) => x.tipo === 'una reserva' && /^AR-/.test(x.texto)))
  assert.ok(s.some((x) => x.tipo === 'una factura'))
  assert.ok(s.every((x) => B.buscable(x.texto)))
})
