// El fondo se paga al reservar, por metros (Carlos, 03-12-2026); el equipo va incluido y el kit de
// podcast ya no se ofrece. Y el WiFi de la página de cada reserva (la clave, de WIFI_CLAVE).
process.env.PGLITE_DIR = 'memoria'
process.env.PAGOS_PROVEEDOR = 'simulado'

import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import { cerrarDb, query } from '../lib/db/index.js'
import * as S from '../lib/reservas/servicio.js'
import { validarReserva } from '../lib/reservas/validacion.js'
import { fondoCent, metrosDeFondo, textoFondo, textoEquipo, EQUIPO_DISPONIBLE, FONDO_METRO_CENT } from '../lib/reservas/config.js'
import { fechaMadrid, sumarDias, diaSemana } from '../lib/reservas/tiempo.js'
import { vistaPublica } from '../lib/reservas/publico.js'
import { textoImporte } from '../lib/reservas/correos.js'
import { datosWifi, qrWifiSvg, textoQrWifi } from '../lib/reservas/wifi.js'

after(() => cerrarDb())

async function laborable(desdeHoy) {
  const { rows } = await query('SELECT fecha::text AS fecha FROM festivos')
  const festivos = new Set(rows.map((r) => r.fecha))
  let f = sumarDias(fechaMadrid(new Date()), desdeHoy)
  while ([0, 6].includes(diaSemana(f)) || festivos.has(f)) f = sumarDias(f, 1)
  return f
}

const CLIENTE = {
  nombre: 'Marta',
  apellidos: 'Prueba Fondo',
  email: 'marta@example.com',
  telefono: '+34 600 000 001',
  actividad: 'Fotos',
  fondos: 'no',
  equipo: [],
  aceptaCondiciones: true,
}

test('el precio y el texto del fondo por metros', () => {
  assert.equal(FONDO_METRO_CENT, 2420) // 20 € + IVA
  assert.equal(fondoCent('blanco', { blanco: 2 }), 4840)
  assert.equal(fondoCent('blanco-negro', { blanco: 2, negro: 1 }), 7260)
  assert.equal(fondoCent('no', { blanco: 3 }), 0)
  // Solo cuentan los colores del fondo elegido
  assert.deepEqual(metrosDeFondo('negro', { blanco: 3, negro: 1 }), { negro: 1 })
  assert.equal(textoFondo('blanco', { blanco: 2 }), 'Fondo blanco · 2 metros')
  assert.equal(textoFondo('negro', { negro: 1 }), 'Fondo negro · 1 metro')
  assert.equal(textoFondo('blanco-negro', { blanco: 2, negro: 1 }), 'Fondo blanco (2 m) y negro (1 m)')
  // Reservas de antes, sin metros apuntados: el texto de la respuesta
  assert.equal(textoFondo('blanco', null), 'Sí, el fondo blanco')
})

test('el equipo va incluido y el kit de podcast ya no se ofrece', () => {
  assert.deepEqual(EQUIPO_DISPONIBLE.map((q) => q.id), ['teleprompter', 'proyector', 'luz-continua'])
  assert.equal(textoEquipo('luz-continua'), 'Luz continua Nanlite Forza 150B')
  assert.equal(textoEquipo('podcast'), 'Kit podcast') // las reservas antiguas lo siguen leyendo
  const v = validarReserva({ ...CLIENTE, fecha: '2027-03-03', hora: '10:00', horas: 2, equipo: ['podcast'] })
  assert.equal(v.ok, false)
  assert.ok(v.errores.equipo)
})

test('con fondo hay que decir cuántos metros, de 1 a 3 por color', () => {
  const base = { ...CLIENTE, fecha: '2027-03-03', hora: '10:00', horas: 2 }
  assert.ok(validarReserva({ ...base, fondos: 'blanco' }).errores.fondoMetros, 'sin metros')
  assert.ok(validarReserva({ ...base, fondos: 'blanco', fondoMetros: { blanco: 4 } }).errores.fondoMetros, 'más de 3')
  assert.ok(validarReserva({ ...base, fondos: 'blanco-negro', fondoMetros: { blanco: 2 } }).errores.fondoMetros, 'falta el negro')
  const bien = validarReserva({ ...base, fondos: 'blanco-negro', fondoMetros: { blanco: 2, negro: 1, verde: 3 } })
  assert.ok(bien.ok, JSON.stringify(bien.errores))
  assert.deepEqual(bien.datos.fondoMetros, { blanco: 2, negro: 1 })
  // Sin fondo, los metros no cuentan
  const sin = validarReserva({ ...base, fondos: 'no', fondoMetros: { blanco: 2 } })
  assert.ok(sin.ok)
  assert.equal(sin.datos.fondoMetros, null)
})

test('el fondo se suma al pago y va en su propia línea de la factura', async () => {
  process.env.FACTURA_EMISOR_NOMBRE = 'Emisora de Prueba'
  process.env.FACTURA_EMISOR_NIF = 'X0000000T'
  process.env.FACTURA_EMISOR_DIRECCION = 'Calle Falsa 1|46007 València|España'
  const F = await import('../lib/facturas/servicio.js')

  const fecha = await laborable(40)
  const v = validarReserva({ ...CLIENTE, fecha, hora: '10:00', horas: 4, fondos: 'blanco', fondoMetros: { blanco: 2 }, equipo: ['teleprompter'] })
  assert.ok(v.ok, JSON.stringify(v.errores))
  const { reserva, pago } = await S.crearReservaWeb(v.datos, { proveedor: 'simulado' })
  assert.equal(reserva.precioCent, 18392 + 4840)
  assert.equal(reserva.fondoCent, 4840)
  assert.deepEqual(reserva.fondoMetros, { blanco: 2 })
  assert.equal(pago.importeCent ?? reserva.precioCent, 23232)

  const { reserva: r } = await S.registrarResultadoPago({ proveedor: 'simulado', pedido: pago.pedido, pagado: true, importeCent: 23232, codigo: '0000' })
  assert.equal(r.estado, 'confirmada')
  assert.match(textoImporte(r), /232,32 € \(IVA incluido\) · pagado · estudio 183,92 € \+ fondo 48,40 €/)

  const publica = vistaPublica(r)
  assert.equal(publica.fondo, 'Fondo blanco · 2 metros')
  assert.equal(publica.fondoImporte, '48,40 €')
  assert.equal(publica.estudioImporte, '183,92 €')
  assert.deepEqual(publica.equipo, ['Teleprompter'])

  const { factura } = await F.emitirFactura(r.id, { nombre: 'Cliente SL', nif: 'B12345678', direccion: 'Calle 3' })
  assert.equal(factura.totalCent, 23232)
  assert.equal(factura.lineas.length, 2)
  const [estudio, fondo] = factura.lineas
  assert.equal(fondo.descripcion, 'Fondo blanco · 2 metros')
  assert.equal(fondo.cantidad, '2 m')
  assert.equal(fondo.importeCent, 4000) // 2 × 20 € de base
  assert.equal(estudio.importeCent + fondo.importeCent, factura.baseCent)
})

test('el WiFi: sin la variable no se enseña la clave; con ella, QR estándar', async () => {
  const antes = process.env.WIFI_CLAVE
  delete process.env.WIFI_CLAVE
  assert.deepEqual(datosWifi(), { red: 'AR ESTUDIO', clave: null })
  assert.equal(await qrWifiSvg(), null)

  process.env.WIFI_CLAVE = '  clave;de:prueba  '
  assert.deepEqual(datosWifi(), { red: 'AR ESTUDIO', clave: 'clave;de:prueba' })
  assert.equal(textoQrWifi(datosWifi()), 'WIFI:T:WPA;S:AR ESTUDIO;P:clave\\;de\\:prueba;;')
  const svg = await qrWifiSvg()
  assert.match(svg, /^<svg[\s\S]*#4b3828[\s\S]*<\/svg>\s*$/)

  if (antes === undefined) delete process.env.WIFI_CLAVE
  else process.env.WIFI_CLAVE = antes
})
