// Cuentas de las vistas de Reservas: la rejilla del mes y los filtros de la Lista
import test from 'node:test'
import assert from 'node:assert/strict'
import { esMes, lunesDe, sumarMes, mesDeSemana, semanasDelMes, coincideEstado, contarEstados, estaSinPagar } from '../components/admin/reservas/mes.js'

test('esMes solo acepta AAAA-MM', () => {
  assert.ok(esMes('2026-12'))
  assert.ok(!esMes('2026-13'))
  assert.ok(!esMes('2026-12-01'))
  assert.ok(!esMes(undefined))
  assert.ok(!esMes(['2026-12']))
})

test('lunesDe cruza el año', () => {
  assert.equal(lunesDe('2026-12-21'), '2026-12-21') // lunes
  assert.equal(lunesDe('2026-12-27'), '2026-12-21') // domingo
  assert.equal(lunesDe('2027-01-01'), '2026-12-28') // viernes, cruza el año
})

test('mesDeSemana usa el jueves', () => {
  assert.equal(mesDeSemana('2026-11-30'), '2026-12') // jueves 3 de diciembre
  assert.equal(mesDeSemana('2026-12-28'), '2026-12') // jueves 31 de diciembre
  assert.equal(mesDeSemana('2027-01-04'), '2027-01') // jueves 7 de enero
})

test('sumarMes cruza el año', () => {
  assert.equal(sumarMes('2026-12', 1), '2027-01')
  assert.equal(sumarMes('2027-01', -1), '2026-12')
  assert.equal(sumarMes('2026-03', -3), '2025-12')
})

test('semanasDelMes: filas de lunes a domingo que cubren el mes entero', () => {
  const dic = semanasDelMes('2026-12') // 1 dic es martes; 31 dic es jueves
  assert.equal(dic.length, 5)
  assert.equal(dic[0][0], '2026-11-30')
  assert.equal(dic[4][6], '2027-01-03')
  for (const fila of dic) assert.equal(fila.length, 7)
  // un mes que empieza en lunes y tiene 28 días (feb 2027) cabe en 4 filas
  const feb = semanasDelMes('2027-02')
  assert.equal(feb.length, 4)
  assert.equal(feb[0][0], '2027-02-01')
  assert.equal(feb[3][6], '2027-02-28')
  // un mes largo que empieza en domingo ocupa 6 filas (agosto de 2027 empieza en domingo)
  assert.equal(semanasDelMes('2027-08').length, 6)
  // todos los días del mes salen una sola vez
  const dias = semanasDelMes('2026-12').flat().filter((d) => d.startsWith('2026-12'))
  assert.equal(new Set(dias).size, 31)
})

const ahora = new Date('2026-12-21T12:00:00Z')
const r = (estado, pagoEstado, finISO, precioCent = 4000) => ({ estado, pagoEstado, precioCent, fin: new Date(finISO) })
const futura = '2026-12-23T10:00:00Z'
const pasada = '2026-12-10T10:00:00Z'

test('coincideEstado: próximas, pasadas, sin pagar y canceladas', () => {
  assert.ok(coincideEstado(r('confirmada', 'pagado', futura), 'proximas', ahora))
  assert.ok(!coincideEstado(r('confirmada', 'pagado', pasada), 'proximas', ahora))
  assert.ok(coincideEstado(r('confirmada', 'pagado', pasada), 'pasadas', ahora))
  assert.ok(!coincideEstado(r('confirmada', 'pagado', futura), 'pasadas', ahora))
  assert.ok(!coincideEstado(r('cancelada', 'pendiente', futura), 'proximas', ahora))
  assert.ok(coincideEstado(r('cancelada', 'pendiente', futura), 'canceladas', ahora))
  assert.ok(!coincideEstado(r('cancelada', 'pendiente', pasada), 'pasadas', ahora))
  assert.ok(coincideEstado(r('confirmada', 'pendiente', futura), 'sin_pagar', ahora))
  assert.ok(coincideEstado(r('confirmada', 'pendiente', pasada), 'sin_pagar', ahora)) // sin pagar también las ya pasadas
  assert.ok(!coincideEstado(r('confirmada', 'pagado', futura), 'sin_pagar', ahora))
  assert.ok(!coincideEstado(r('confirmada', 'pendiente', futura, 0), 'sin_pagar', ahora)) // incluida en un plan
  assert.ok(coincideEstado(r('conflicto', 'pagado', futura), 'sin_pagar', ahora)) // revisar el pago
  assert.ok(coincideEstado(r('pendiente', 'pendiente', futura), 'sin_pagar', ahora)) // esperando el pago
  assert.ok(!coincideEstado(r('cancelada', 'pendiente', futura), 'sin_pagar', ahora))
  assert.ok(!estaSinPagar(r('caducada', 'pendiente', futura)))
  assert.ok(coincideEstado(r('conflicto', 'pagado', futura), 'revisar', ahora))
  assert.ok(!coincideEstado(r('confirmada', 'pagado', futura), 'revisar', ahora))
  assert.ok(!coincideEstado(r('confirmada', 'pagado', futura), 'otra-cosa', ahora))
})

test('contarEstados cuenta cada filtro con la misma regla', () => {
  const lista = [
    r('confirmada', 'pagado', futura),
    r('confirmada', 'pendiente', futura),
    r('confirmada', 'pagado', pasada),
    r('confirmada', 'pagado', pasada),
    r('confirmada', 'pendiente', pasada),
    r('cancelada', 'pagado', futura),
    r('conflicto', 'pagado', futura),
  ]
  assert.deepEqual(contarEstados(lista, ahora), { proximas: 3, pasadas: 3, sin_pagar: 3, canceladas: 1, todas: 7, revisar: 1 })
})
