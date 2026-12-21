// Conector para asistentes (Claude, Grok…): claves del panel, protocolo MCP en /api/mcp y sus
// herramientas (ver, apuntar y deshacer). Con PGlite en memoria y sin datos reales.
process.env.PGLITE_DIR = 'memoria'
delete process.env.ADMIN_PASSWORD // en local la compartida es «estudio»
delete process.env.RESEND_API_KEY
delete process.env.VERCEL
delete process.env.GOOGLE_CLIENT_ID

import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import { cerrarDb, query } from '../lib/db/index.js'
import * as A from '../lib/admin/auth.js'
import * as C from '../lib/admin/cuentas.js'
import * as K from '../lib/agentes/claves.js'
import { HERRAMIENTAS, MAX_CAMBIOS_POR_HORA, validar } from '../lib/agentes/herramientas.js'
import rutaLogin from '../pages/api/admin/login.js'
import rutaGuardar from '../pages/api/admin/clave/guardar.js'
import rutaAgentes from '../pages/api/admin/agentes.js'
import rutaMcp from '../pages/api/mcp.js'

after(() => cerrarDb())

const BASE = 'http://localhost:3000'
let ip = 0

async function llamar(handler, { body = {}, cookie = null, method = 'POST', headers = {}, origen = 'http://localhost' } = {}) {
  const res = {
    statusCode: 200, headers: {}, cuerpo: null,
    setHeader(k, v) { this.headers[k] = v },
    getHeader(k) { return this.headers[k] },
    status(c) { this.statusCode = c; return this },
    json(d) { this.cuerpo = d; return this },
    send(d) { this.cuerpo = typeof d === 'string' ? JSON.parse(d) : d; return this },
    end(d) { if (d !== undefined && this.cuerpo === null) this.cuerpo = d; return this },
  }
  const req = {
    method, headers: { host: 'localhost', ...(origen ? { origin: origen } : {}), ...headers }, body, query: {},
    cookies: cookie ? { ar_admin: cookie } : {}, socket: { remoteAddress: `10.9.0.${++ip % 250}` },
  }
  await handler(req, res)
  return res
}
const cookieDe = (res) => {
  const c = res.headers['Set-Cookie']
  const v = c ? c.split(';')[0].split('=').slice(1).join('=') : ''
  return v || null
}

// Da acceso, crea la contraseña y devuelve { persona, cookie }
async function cuentaCon(quien, nombre, email, puede = false) {
  const r = await C.darAcceso(quien, { nombre, email, puedeDarAcceso: puede }, BASE)
  const token = new URL(r.url).searchParams.get('t')
  const ok = await llamar(rutaGuardar, { body: { token, clave: 'una-contraseña-larga', repetida: 'una-contraseña-larga' } })
  assert.equal(ok.statusCode, 200, JSON.stringify(ok.cuerpo))
  const cookie = cookieDe(ok)
  return { persona: await A.personaDeCookie(cookie), cookie }
}

// Una llamada JSON-RPC al conector con la clave
let n = 0
async function rpc(clave, method, params, { id = ++n } = {}) {
  const res = await llamar(rutaMcp, { body: { jsonrpc: '2.0', id, method, ...(params ? { params } : {}) }, headers: clave ? { authorization: `Bearer ${clave}` } : {}, origen: null })
  return res
}
async function herramienta(clave, name, args = {}) {
  const res = await rpc(clave, 'tools/call', { name, arguments: args })
  assert.equal(res.statusCode, 200, JSON.stringify(res.cuerpo))
  const r = res.cuerpo.result
  assert.ok(r, JSON.stringify(res.cuerpo))
  const texto = r.content[0].text
  return { error: r.isError, texto, datos: r.isError ? null : JSON.parse(texto) }
}

let carlos = null
let clave = null

test('las claves: solo con cuenta, se ven una vez, se guardan resumidas y se pueden quitar', async () => {
  const compartida = await A.personaDeCookie(cookieDe(await llamar(rutaLogin, { body: { contrasena: 'estudio' } })))
  await assert.rejects(K.crearClave(compartida, { nombre: 'Claude' }), { codigo: 'cuenta' })
  carlos = await cuentaCon(compartida, 'Carlos Prueba', 'carlos@example.com', true)
  await assert.rejects(K.crearClave(carlos.persona, { nombre: '  ' }), { codigo: 'nombre' })

  // Desde el panel (con la sesión de Carlos)
  const r = await llamar(rutaAgentes, { body: { accion: 'crear', nombre: 'Claude' }, cookie: carlos.cookie })
  assert.equal(r.statusCode, 200, JSON.stringify(r.cuerpo))
  clave = r.cuerpo.clave
  assert.match(clave, /^arstudio_[A-Za-z0-9_-]{43}$/)
  const { rows } = await query('SELECT token_hash, pista FROM claves_agente')
  assert.equal(rows.length, 1)
  assert.notEqual(rows[0].token_hash, clave)
  assert.equal(rows[0].pista, clave.slice(-4))

  const acceso = await K.accesoDeClave(clave)
  assert.equal(acceso.persona.id, carlos.persona.id)
  assert.equal(acceso.clave.nombre, 'Claude')
  assert.equal(await K.accesoDeClave(clave.slice(0, -1) + (clave.at(-1) === 'A' ? 'B' : 'A')), null)
  assert.equal(await K.accesoDeClave('cualquier cosa'), null)

  // Sin sesión del panel no se crean claves
  assert.equal((await llamar(rutaAgentes, { body: { accion: 'crear', nombre: 'X' } })).statusCode, 401)

  // Quitar una clave la anula al momento
  const otra = await K.crearClave(carlos.persona, { nombre: 'Grok' })
  assert.ok(await K.accesoDeClave(otra.clave))
  await K.quitarClave(carlos.persona, otra.id)
  assert.equal(await K.accesoDeClave(otra.clave), null)
  const lista = await K.listarClaves(carlos.persona)
  assert.equal(lista.length, 2)
  assert.ok(lista.find((k) => k.nombre === 'Grok').revocadaEn)
})

test('el conector: sin clave 401, solo POST, initialize, notificaciones y lista de herramientas', async () => {
  const sin = await rpc(null, 'initialize', { protocolVersion: '2025-06-18' })
  assert.equal(sin.statusCode, 401)
  assert.match(sin.headers['WWW-Authenticate'], /^Bearer/)
  assert.equal((await rpc('arstudio_' + 'x'.repeat(43), 'ping')).statusCode, 401)
  // La cookie del panel no vale aquí
  const conCookie = await llamar(rutaMcp, { body: { jsonrpc: '2.0', id: 1, method: 'ping' }, cookie: carlos.cookie })
  assert.equal(conCookie.statusCode, 401)
  assert.equal((await llamar(rutaMcp, { method: 'GET', headers: { authorization: `Bearer ${clave}` } })).statusCode, 405)

  const ini = await rpc(clave, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'prueba', version: '1' } })
  assert.equal(ini.statusCode, 200)
  assert.equal(ini.cuerpo.result.protocolVersion, '2025-06-18')
  assert.deepEqual(ini.cuerpo.result.capabilities, { tools: { listChanged: false } })
  assert.match(ini.cuerpo.result.instructions, /no mueve dinero|Nada de esto mueve dinero/)
  // Una versión que no conoce: ofrece la suya
  const otra = await rpc(clave, 'initialize', { protocolVersion: '2099-01-01' })
  assert.equal(otra.cuerpo.result.protocolVersion, '2025-11-25')
  // La clave también vale en X-API-Key
  const api = await llamar(rutaMcp, { body: { jsonrpc: '2.0', id: 7, method: 'ping' }, headers: { 'x-api-key': clave }, origen: null })
  assert.deepEqual(api.cuerpo, { jsonrpc: '2.0', id: 7, result: {} })

  const noti = await llamar(rutaMcp, { body: { jsonrpc: '2.0', method: 'notifications/initialized' }, headers: { authorization: `Bearer ${clave}` }, origen: null })
  assert.equal(noti.statusCode, 202)

  const lista = await rpc(clave, 'tools/list')
  const nombres = lista.cuerpo.result.tools.map((t) => t.name)
  for (const x of ['resumen_cuentas', 'ver_movimientos', 'ver_agenda', 'ver_huecos_libres', 'ver_pendientes', 'datos_para_apuntar', 'apuntar_gasto', 'crear_gasto_fijo', 'apuntar_ingreso', 'bloquear_horas', 'marcar_cuota_pagada', 'deshacer']) {
    assert.ok(nombres.includes(x), x)
  }
  for (const t of lista.cuerpo.result.tools) {
    assert.equal(t.inputSchema.type, 'object', t.name)
    assert.equal(typeof t.annotations.readOnlyHint, 'boolean', t.name)
  }
  // Nada que cobre, devuelva o borre lo de otros
  assert.ok(!nombres.some((x) => /devolver|reembols|cobrar|cancelar|precio/.test(x)))

  assert.equal((await rpc(clave, 'tools/call', { name: 'no_existe' })).cuerpo.error.code, -32602)
  assert.equal((await rpc(clave, 'resources/read')).cuerpo.error.code, -32601)
  const lote = await llamar(rutaMcp, { body: [{ jsonrpc: '2.0', id: 'a', method: 'ping' }, { jsonrpc: '2.0', method: 'notifications/cancelled' }], headers: { authorization: `Bearer ${clave}` }, origen: null })
  assert.deepEqual(lote.cuerpo, [{ jsonrpc: '2.0', id: 'a', result: {} }])
})

test('ver: resumen, movimientos, agenda, huecos, pendientes y datos para apuntar', async () => {
  const r = await herramienta(clave, 'resumen_cuentas')
  assert.equal(r.error, false, r.texto)
  assert.equal(typeof r.datos.beneficio_eur, 'number')
  assert.ok((await herramienta(clave, 'resumen_cuentas', { periodo: '2026' })).datos.texto)
  const mal = await herramienta(clave, 'resumen_cuentas', { periodo: '2099-01' })
  assert.equal(mal.error, true)
  assert.match(mal.texto, /periodo/)

  assert.equal((await herramienta(clave, 'ver_movimientos', { tipo: 'sale' })).error, false)
  const agenda = await herramienta(clave, 'ver_agenda')
  assert.equal(agenda.error, false, agenda.texto)
  assert.ok(Array.isArray(agenda.datos.reservas))
  assert.equal((await herramienta(clave, 'ver_agenda', { desde: '2026-01-01', hasta: '2026-06-01' })).error, true)
  assert.equal((await herramienta(clave, 'ver_huecos_libres', { fecha: 'mañana' })).error, true)
  assert.equal((await herramienta(clave, 'ver_pendientes')).error, false)
  const datos = await herramienta(clave, 'datos_para_apuntar')
  assert.ok(datos.datos.categorias_de_gasto.find((c) => c.categoria === 'aquaservice'))
})

test('apuntar un gasto, verlo en movimientos y deshacerlo; si se cambia en el panel, no se deshace', async () => {
  const hoy = (await herramienta(clave, 'datos_para_apuntar')).datos.hoy
  const g = await herramienta(clave, 'apuntar_gasto', { importe: 32, categoria: 'Aquaservice', metodo_pago: 'tarjeta', concepto: 'Garrafas' })
  assert.equal(g.error, false, g.texto)
  assert.equal(g.datos.gasto.total_eur, 32)
  assert.equal(g.datos.gasto.fecha, hoy)
  // IVA habitual de la categoría (10 %)
  assert.equal(g.datos.gasto.iva_eur, 2.91)
  const mov = await herramienta(clave, 'ver_movimientos', { buscar: 'Garrafas' })
  assert.equal(mov.datos.movimientos.length, 1)
  assert.equal(mov.datos.movimientos[0].total_eur, 32)

  const { rows: acc } = await query('SELECT * FROM acciones_agente WHERE id = $1', [g.datos.accion_id])
  assert.equal(acc[0].objeto, 'gasto')
  assert.equal(acc[0].persona_id, carlos.persona.id)

  const d = await herramienta(clave, 'deshacer', { accion_id: g.datos.accion_id })
  assert.equal(d.error, false, d.texto)
  assert.match(d.datos.mensaje, /^Deshecho/)
  assert.equal((await query('SELECT count(*)::int AS n FROM gastos')).rows[0].n, 0)
  assert.match((await herramienta(clave, 'deshacer', { accion_id: g.datos.accion_id })).datos.mensaje, /Ya estaba/)

  // Cambiado desde el panel después: no se toca
  const g2 = await herramienta(clave, 'apuntar_gasto', { importe: '12,10', categoria: 'limpieza' })
  assert.equal(g2.error, false, g2.texto)
  await query('UPDATE gastos SET version = version + 1, concepto = $1', ['Cambiado a mano'])
  const d2 = await herramienta(clave, 'deshacer', { accion_id: g2.datos.accion_id })
  assert.equal(d2.error, true)
  assert.match(d2.texto, /desde el panel/)
  assert.equal((await query('SELECT count(*)::int AS n FROM gastos')).rows[0].n, 1)

  // Datos que no valen: dice qué falta o qué categorías hay
  const sinCat = await herramienta(clave, 'apuntar_gasto', { importe: 10, categoria: 'cosas raras' })
  assert.equal(sinCat.error, true)
  assert.match(sinCat.texto, /aquaservice/)
  assert.equal((await herramienta(clave, 'apuntar_gasto', { categoria: 'luz' })).error, true)
  assert.equal((await herramienta(clave, 'apuntar_gasto', { importe: 10, categoria: 'luz', fecha: '2099-01-01' })).error, true)
})

test('gasto fijo desde un mes pasado: apunta los meses y deshacerlo los quita todos', async () => {
  const hoy = (await herramienta(clave, 'datos_para_apuntar')).datos.hoy
  const [y, m] = hoy.split('-').map(Number)
  const hace2 = m > 2 ? `${y}-${String(m - 2).padStart(2, '0')}` : `${y - 1}-${String(m + 10).padStart(2, '0')}`
  const f = await herramienta(clave, 'crear_gasto_fijo', { concepto: 'Alquiler del local', categoria: 'alquiler', importe: 750, dia: 1, desde_mes: hace2 })
  assert.equal(f.error, false, f.texto)
  assert.ok(f.datos.meses_apuntados >= 2, f.texto)
  const { rows } = await query('SELECT count(*)::int AS n FROM gastos WHERE fijo_id IS NOT NULL')
  assert.equal(rows[0].n, f.datos.meses_apuntados)
  const d = await herramienta(clave, 'deshacer', { accion_id: f.datos.accion_id })
  assert.equal(d.error, false, d.texto)
  assert.equal((await query('SELECT count(*)::int AS n FROM gastos WHERE fijo_id IS NOT NULL')).rows[0].n, 0)
  assert.equal((await query('SELECT count(*)::int AS n FROM gastos_fijos')).rows[0].n, 0)
})

test('otros ingresos, bloqueos y cuotas', async () => {
  const sinFactura = await herramienta(clave, 'apuntar_ingreso', { tipo: 'factura_manual', importe: 121, concepto: 'Sesión de producto' })
  assert.equal(sinFactura.error, true)
  assert.match(sinFactura.texto, /factura/i)
  const i = await herramienta(clave, 'apuntar_ingreso', { tipo: 'factura_manual', importe: 121, concepto: 'Sesión de producto', factura: 'AR-M-2026-099', metodo_pago: 'transferencia' })
  assert.equal(i.error, false, i.texto)
  assert.equal(i.datos.ingreso.iva_eur, 21)
  assert.equal((await herramienta(clave, 'apuntar_ingreso', { tipo: 'factura_manual', importe: 121, concepto: 'Otra', factura: 'AR-M-2026-099' })).error, true)
  assert.equal((await herramienta(clave, 'deshacer', { accion_id: i.datos.accion_id })).error, false)
  assert.equal((await query('SELECT count(*)::int AS n FROM ingresos_manuales')).rows[0].n, 0)

  const b = await herramienta(clave, 'bloquear_horas', { fecha: '2027-02-10', desde: '10:00', hasta: '14:00', motivo: 'Grabación propia' })
  assert.equal(b.error, false, b.texto)
  assert.match(b.datos.mensaje, /10:00 a 14:00/)
  const ag = await herramienta(clave, 'ver_agenda', { desde: '2027-02-10', hasta: '2027-02-10' })
  assert.equal(ag.datos.bloqueos.length, 1)
  assert.equal((await herramienta(clave, 'bloquear_horas', { fecha: '2027-02-10', desde: '25:00', hasta: '14:00' })).error, true)
  assert.equal((await herramienta(clave, 'deshacer', { accion_id: b.datos.accion_id })).error, false)
  assert.equal((await query('SELECT count(*)::int AS n FROM bloqueos')).rows[0].n, 0)

  const c = await herramienta(clave, 'marcar_cuota_pagada', { cuota_id: 999999, metodo: 'bizum' })
  assert.equal(c.error, true)
  assert.match(c.texto, /no encontrada/i)
  assert.equal((await herramienta(clave, 'marcar_cuota_pagada', { cuota_id: 1, metodo: 'cheque' })).error, true)
})

test('solo deshace lo de sus claves; tope de cambios por hora; quitar el acceso quita sus claves', async () => {
  const eva = await cuentaCon(carlos.persona, 'Eva Prueba', 'eva@example.com', false)
  const claveEva = (await K.crearClave(eva.persona, { nombre: 'Claude de Eva' })).clave
  // Eva no ve ni deshace lo de Carlos
  const { rows } = await query('SELECT id FROM acciones_agente WHERE persona_id = $1 AND deshecha_en IS NULL LIMIT 1', [carlos.persona.id])
  assert.ok(rows[0])
  assert.equal((await herramienta(claveEva, 'deshacer', { accion_id: rows[0].id })).error, true)
  assert.equal((await herramienta(claveEva, 'ver_lo_apuntado_por_agentes')).datos.acciones.length, 0)
  assert.ok((await herramienta(clave, 'ver_lo_apuntado_por_agentes')).datos.acciones.length > 0)
  // En el panel, Eva solo ve sus claves; Carlos (puede dar acceso) las de todos
  assert.equal((await K.listarClaves(eva.persona)).length, 1)
  assert.equal((await K.listarClaves(carlos.persona)).length, 3)
  await assert.rejects(K.quitarClave(eva.persona, (await K.listarClaves(carlos.persona)).find((k) => k.persona === 'Carlos Prueba').id), { codigo: 'no_existe' })

  // Tope de cambios por clave y hora
  const acceso = await K.accesoDeClave(claveEva)
  for (let i = 0; i < MAX_CAMBIOS_POR_HORA; i++) await query('INSERT INTO limites (clave) VALUES ($1)', [`agente:${acceso.clave.id}`])
  const tope = await herramienta(claveEva, 'apuntar_gasto', { importe: 5, categoria: 'otros' })
  assert.equal(tope.error, true)
  assert.match(tope.texto, /en una hora/)
  // Leer sigue funcionando
  assert.equal((await herramienta(claveEva, 'ver_pendientes')).error, false)

  await C.quitarAcceso(carlos.persona, eva.persona.id)
  assert.equal(await K.accesoDeClave(claveEva), null)
  assert.equal((await rpc(claveEva, 'ping')).statusCode, 401)
  // Y no vuelve aunque se le dé acceso otra vez
  await C.volverADarAcceso(carlos.persona, eva.persona.id, BASE)
  assert.equal(await K.accesoDeClave(claveEva), null)
})

test('validar: tipos, listas, obligatorios y números como texto', () => {
  const h = HERRAMIENTAS.find((x) => x.name === 'apuntar_gasto')
  assert.deepEqual(validar(h.inputSchema, { importe: '32,5', categoria: 'luz', otra: 1 }), { importe: 32.5, categoria: 'luz' })
  assert.throws(() => validar(h.inputSchema, { importe: 10 }), { codigo: 'categoria' })
  assert.throws(() => validar(h.inputSchema, { importe: 10, categoria: 'luz', iva_pct: 7 }), { codigo: 'iva_pct' })
  assert.throws(() => validar(h.inputSchema, { importe: 10, categoria: 'luz', enlace: 'http://x' }), { codigo: 'enlace' })
  assert.deepEqual(validar({ type: 'object', properties: {} }, null), {})
})
