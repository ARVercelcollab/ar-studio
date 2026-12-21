import test from 'node:test'
import assert from 'node:assert/strict'
import { armarApartados } from '../components/admin/ajustes/apartados.js'

const base = {
  nDuraciones: 6, nPlanes: 3, nFijos: 2, nFestivos: 3, nBloqueos: 0, nClaves: 0,
  google: { configurado: true, conectado: true, revocado: false, pendientes: 0, errores: 0 },
  calendly: { sigue: false, hasta: null, falta: null },
}
const por = (l, href) => l.find((a) => a.href.endsWith(href))

test('el índice lleva a todos los apartados de hoy, más Precios y reglas e Historial', () => {
  const hrefs = armarApartados(base).map((a) => a.href)
  for (const h of ['reglas', 'fijos', 'google', 'calendly', 'festivos', 'bloqueos', 'agentes', 'historial']) assert.ok(hrefs.some((x) => x === `/admin/ajustes/${h}`), h)
  assert.ok(!hrefs.includes('/admin/ajustes/personas'), 'sin permiso para dar acceso no sale')
})

test('Personas con acceso solo sale a quien puede dar acceso', () => {
  const l = armarApartados({ ...base, acceso: { compartida: false, activas: 2 } })
  assert.equal(por(l, 'personas').chip.texto, '2 personas activas')
  assert.equal(por(armarApartados({ ...base, acceso: { compartida: true, activas: 0 } }), 'personas').chip.texto, 'Contraseña compartida')
})

test('chips de estado', () => {
  const l = armarApartados(base)
  assert.equal(por(l, 'google').chip.texto, 'Conectado')
  assert.equal(por(l, 'fijos').chip.texto, '2 fijos activos')
  assert.equal(por(l, 'festivos').chip.texto, '3 festivos')
  assert.equal(por(l, 'bloqueos').chip.texto, 'Ninguno próximo')
  assert.equal(por(l, 'agentes').chip.texto, 'Sin claves')
  assert.equal(por(l, 'reglas').chip.texto, '6 duraciones · 3 planes')
  const v = armarApartados({ ...base, nFijos: 0, nFestivos: 1, nBloqueos: 1, nClaves: 1, google: { ...base.google, conectado: false } })
  assert.equal(por(v, 'fijos').chip.texto, 'Sin configurar')
  assert.equal(por(v, 'festivos').chip.texto, '1 festivo')
  assert.equal(por(v, 'bloqueos').chip.texto, '1 próximo')
  assert.equal(por(v, 'agentes').chip.texto, '1 clave activa')
  assert.equal(por(v, 'google').chip.texto, 'Sin conectar')
})

test('Calendly avisa si falta apuntar un mes', () => {
  const l = armarApartados({ ...base, calendly: { sigue: true, hasta: null, falta: 'noviembre de 2026' } })
  assert.equal(por(l, 'calendly').chip.tono, 'aviso')
  assert.match(por(l, 'calendly').chip.texto, /Falta apuntar/)
  assert.equal(por(armarApartados(base), 'calendly').chip.texto, 'Ya no se cobra')
})
