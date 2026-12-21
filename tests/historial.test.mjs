// Historial del panel: se apunta solo (quién, qué, sobre qué), nunca rompe la acción, junta lo de
// los agentes IA y se filtra por persona, tipo y fechas con páginas. PGlite en memoria, sin datos reales.
process.env.PGLITE_DIR = 'memoria'
delete process.env.ADMIN_PASSWORD
delete process.env.RESEND_API_KEY
delete process.env.VERCEL

import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import { cerrarDb, query } from '../lib/db/index.js'
import { crearSesion } from '../lib/admin/auth.js'
import * as H from '../lib/admin/historial.js'
import rutaBloqueos from '../pages/api/admin/bloqueos.js'
import rutaGastoNuevo from '../pages/api/admin/finanzas/gastos/nuevo.js'
import rutaReserva from '../pages/api/admin/reservas/[id].js'
import { rutaAdmin } from '../lib/admin/api.js'
import { fechaMadrid } from '../lib/reservas/tiempo.js'

after(() => cerrarDb())

async function llamar(handler, { url, body = {}, cookie, method = 'POST', consulta = {} }) {
  const res = {
    statusCode: 200, headers: {}, cuerpo: null,
    setHeader(k, v) { this.headers[k] = v },
    getHeader(k) { return this.headers[k] },
    status(c) { this.statusCode = c; return this },
    json(d) { this.cuerpo = d; return this },
    send(d) { this.cuerpo = d; return this },
    end(d) { if (d !== undefined && this.cuerpo === null) this.cuerpo = d; return this },
  }
  const req = {
    method, url, headers: { host: 'localhost', origin: 'http://localhost' }, body, query: consulta,
    cookies: cookie ? { ar_admin: cookie } : {}, socket: { remoteAddress: '10.2.0.1' },
  }
  await handler(req, res)
  return res
}

async function persona(nombre, email) {
  const { rows } = await query(
    `INSERT INTO personas_panel (nombre, email, clave_hash, puede_dar_acceso) VALUES ($1, $2, 'x', true) RETURNING id`,
    [nombre, email]
  )
  const cookie = await crearSesion(query, rows[0].id)
  return { id: rows[0].id, cookie }
}

const ultima = async () => (await query('SELECT * FROM historial_panel ORDER BY id DESC LIMIT 1')).rows[0]
const cuantas = async () => (await query('SELECT count(*)::int AS n FROM historial_panel')).rows[0].n

test('describirCambio: ruta + acción -> tipo, ref y frase; lo que no cambia nada no se apunta', () => {
  const d = H.describirCambio({ ruta: 'reservas/12', query: { id: '12' }, body: { accion: 'pagada', nota: 'Bizum de alguien' } })
  assert.deepEqual(d, { accion: 'pagada', tipo: 'reserva', ref: '12', resumen: 'Reserva marcada como pagada' })
  // Nada de notas ni datos personales en la línea
  assert.ok(!JSON.stringify(d).includes('Bizum'))
  assert.equal(H.describirCambio({ ruta: 'suscripciones/3', query: { id: '3' }, body: { accion: 'comprobar' } }), null)
  assert.equal(H.describirCambio({ ruta: 'calendly/importar', query: {}, body: { csv: 'a,b' } }), null)
  assert.equal(H.describirCambio({ ruta: 'calendly/importar', query: {}, body: { confirmar: true } }).tipo, 'calendly')
  assert.equal(H.describirCambio({ ruta: 'finanzas/gastos/nuevo', query: {}, body: {}, resp: { id: 7 } }).ref, '7')
  assert.equal(H.describirCambio({ ruta: 'cuotas/5', query: { id: '5' }, body: { accion: 'devolver' } }).tipo, 'cuota')
  // Una ruta que aún no está en la tabla deja una línea genérica
  const nueva = H.describirCambio({ ruta: 'cosa/nueva', query: {}, body: { accion: 'hacer' } })
  assert.equal(nueva.tipo, 'otro')
  assert.equal(nueva.accion, 'hacer')
})

test('cada cambio hecho desde el panel deja una línea con quién lo hizo y sobre qué', async () => {
  const ana = await persona('Ana de Prueba', 'ana@example.com')
  const r = await llamar(rutaBloqueos, { url: '/api/admin/bloqueos', cookie: ana.cookie, body: { fecha: '2031-05-04', desde: '10:00', hasta: '12:00', motivo: 'Prueba' } })
  assert.equal(r.statusCode, 200)
  let l = await ultima()
  assert.equal(l.persona_id, ana.id)
  assert.equal(l.agente, null)
  assert.equal(l.tipo, 'bloqueo')
  assert.equal(l.resumen, 'Bloqueo creado')

  const { rows: c } = await query("SELECT id FROM gasto_categorias WHERE clave = 'alarma'")
  const g = await llamar(rutaGastoNuevo, {
    url: '/api/admin/finanzas/gastos/nuevo', cookie: ana.cookie,
    body: { fecha: fechaMadrid(new Date()), categoriaId: c[0].id, importe: '12,10', tipoFactura: 'nif', ivaPct: 21, clave: 'prueba-historial-1' },
  })
  assert.equal(g.statusCode, 200, JSON.stringify(g.cuerpo))
  l = await ultima()
  assert.equal(l.tipo, 'gasto')
  assert.equal(l.ref, String(g.cuerpo.id))
  assert.equal(l.persona_id, ana.id)
})

test('lo que falla, o solo se lee, no deja línea', async () => {
  const ana = await persona('Bea de Prueba', 'bea@example.com')
  const antes = await cuantas()
  const mala = await llamar(rutaBloqueos, { url: '/api/admin/bloqueos', cookie: ana.cookie, body: { fecha: 'no', desde: '10:00', hasta: '12:00' } })
  assert.ok(mala.statusCode >= 400)
  const otra = await llamar(rutaReserva, { url: '/api/admin/reservas/999999', cookie: ana.cookie, consulta: { id: '999999' }, body: { accion: 'inventada' } })
  assert.ok(otra.statusCode >= 400)
  const sinSesion = await llamar(rutaBloqueos, { url: '/api/admin/bloqueos', body: { accion: 'borrar', id: 1 } })
  assert.equal(sinSesion.statusCode, 401)
  const leer = rutaAdmin(async (req, res) => res.status(200).json({ ok: true }), { metodos: ['GET'], calendario: false })
  assert.equal((await llamar(leer, { url: '/api/admin/x', cookie: ana.cookie, method: 'GET' })).statusCode, 200)
  assert.equal(await cuantas(), antes)
})

test('si no se puede apuntar, la acción sale igual (apuntarHistorial no lanza)', async () => {
  const antes = await cuantas()
  const rota = async () => { throw new Error('base caída') }
  const silencio = console.error
  console.error = () => {}
  try {
    assert.equal(await H.apuntarHistorial({ accion: 'x', tipo: 'otro', resumen: 'prueba' }, rota), false)
    // Y dentro de rutaAdmin: se rompe la tabla un momento y la acción responde bien
    const ana = await persona('Cris de Prueba', 'cris@example.com')
    await query('ALTER TABLE historial_panel RENAME TO historial_panel_x')
    const r = await llamar(rutaBloqueos, { url: '/api/admin/bloqueos', cookie: ana.cookie, body: { fecha: '2031-06-04', desde: '10:00', hasta: '11:00', motivo: 'Prueba' } })
    await query('ALTER TABLE historial_panel_x RENAME TO historial_panel')
    assert.equal(r.statusCode, 200)
    assert.deepEqual(r.cuerpo, { ok: true })
  } finally {
    console.error = silencio
  }
  assert.equal(await cuantas(), antes)
})

test('la contraseña compartida (sin cuentas) se apunta como «Estudio», sin persona', async () => {
  const antes = await cuantas()
  // Sin cuentas activadas: la sesión compartida (persona NULL) vale
  await query("DELETE FROM ajustes WHERE clave = 'panel_cuentas_activadas'")
  const cookie = await crearSesion(query, null)
  const r = await llamar(rutaBloqueos, { url: '/api/admin/bloqueos', cookie, body: { fecha: '2031-07-04', desde: '10:00', hasta: '11:00', motivo: 'Prueba' } })
  assert.equal(r.statusCode, 200)
  const l = await ultima()
  assert.equal(l.persona_id, null)
  assert.equal(l.agente, null)
  assert.equal(await cuantas(), antes + 1)
})

test('listar: lo más nuevo primero, filtros por persona, tipo y fechas, y páginas', async () => {
  await query('DELETE FROM historial_panel')
  const a = await persona('Dani de Prueba', 'dani@example.com')
  const b = await persona('Eli de Prueba', 'eli@example.com')
  const poner = (personaId, tipo, ref, resumen, fecha) =>
    query('INSERT INTO historial_panel (persona_id, accion, tipo, ref, resumen, creado_en) VALUES ($1, $2, $3, $4, $5, $6)', [personaId, 'x', tipo, ref, resumen, fecha])
  await poner(a.id, 'reserva', '1', 'Reserva marcada como pagada', '2031-01-10T09:00:00Z')
  await poner(b.id, 'gasto', '2', 'Gasto editado', '2031-01-11T09:00:00Z')
  await poner(a.id, 'gasto', '3', 'Gasto borrado', '2031-01-12T09:00:00Z')
  await poner(b.id, 'reserva', '4', 'Reserva cancelada', '2031-01-13T23:30:00Z') // 14 de enero en Madrid
  await poner(null, 'bloqueo', null, 'Bloqueo creado', '2031-01-15T09:00:00Z')

  const todo = await H.listarHistorial({})
  assert.equal(todo.total, 5)
  assert.deepEqual(todo.lineas.map((l) => l.resumen), ['Bloqueo creado', 'Reserva cancelada', 'Gasto borrado', 'Gasto editado', 'Reserva marcada como pagada'])
  assert.equal(todo.lineas[0].persona, null)
  assert.equal(todo.lineas[1].persona, 'Eli de Prueba')

  const deA = await H.listarHistorial({ quien: `p:${a.id}` })
  assert.deepEqual(deA.lineas.map((l) => l.ref), ['3', '1'])
  assert.equal((await H.listarHistorial({ quien: 'p:0' })).total, 1)
  assert.equal((await H.listarHistorial({ tipo: 'gasto' })).total, 2)
  assert.equal((await H.listarHistorial({ quien: `p:${b.id}`, tipo: 'gasto' })).lineas[0].ref, '2')
  // Fechas incluidas, en hora de Madrid: lo del 13 a las 23:30 UTC es del 14
  assert.equal((await H.listarHistorial({ desde: '2031-01-14', hasta: '2031-01-14' })).lineas[0].ref, '4')
  assert.equal((await H.listarHistorial({ desde: '2031-01-11', hasta: '2031-01-12' })).total, 2)
  assert.equal((await H.listarHistorial({ hasta: '2031-01-10' })).total, 1)
  // Filtros raros se ignoran, no rompen
  assert.equal((await H.listarHistorial({ quien: "p:1'; DROP TABLE x", tipo: 'inventado', desde: 'ayer' })).total, 5)

  // Páginas
  const p1 = await H.listarHistorial({ pagina: 1 }, { porPagina: 2 })
  const p2 = await H.listarHistorial({ pagina: 2 }, { porPagina: 2 })
  const p3 = await H.listarHistorial({ pagina: 3 }, { porPagina: 2 })
  assert.equal(p1.paginas, 3)
  assert.deepEqual([p1.lineas.length, p2.lineas.length, p3.lineas.length], [2, 2, 1])
  assert.equal(new Set([...p1.lineas, ...p2.lineas, ...p3.lineas].map((l) => l.clave)).size, 5)
  assert.equal((await H.listarHistorial({ pagina: 99 }, { porPagina: 2 })).pagina, 3)
})

test('las acciones de los agentes IA salen con el nombre de la clave, filtrables, sin duplicar', async () => {
  await query('DELETE FROM historial_panel')
  const f = await persona('Fer de Prueba', 'fer@example.com')
  const { rows: k } = await query(
    `INSERT INTO claves_agente (persona_id, nombre, token_hash, pista) VALUES ($1, 'Claude', 'hash-de-prueba-1', 'abcd') RETURNING id`, [f.id]
  )
  await query(
    `INSERT INTO acciones_agente (clave_id, persona_id, herramienta, objeto, objeto_id, resumen, creada_en, deshecha_en)
     VALUES ($1, $2, 'apuntar_gasto', 'gasto', 41, 'Gasto de prueba apuntado', '2031-02-01T10:00:00Z', NULL),
            ($1, $2, 'reservar_sesion_miembro', 'sesion', 8, 'Sesión reservada', '2031-02-02T10:00:00Z', '2031-02-03T10:00:00Z')`,
    [k[0].id, f.id]
  )
  await query('INSERT INTO historial_panel (persona_id, accion, tipo, ref, resumen, creado_en) VALUES ($1, $2, $3, $4, $5, $6)', [f.id, 'x', 'gasto', '41', 'Gasto editado', '2031-02-04T10:00:00Z'])

  const todo = await H.listarHistorial({})
  assert.equal(todo.total, 3)
  assert.deepEqual(todo.lineas.map((l) => l.agente), [null, 'Claude', 'Claude'])
  const sesion = todo.lineas[1]
  assert.equal(sesion.tipo, 'reserva')
  assert.equal(sesion.deshecha, true)
  assert.equal(sesion.enlace, null)
  assert.equal(sesion.persona, 'Fer de Prueba')
  // El gasto 41 no existe (se borró): se ve el texto, sin enlace que lleve a un 404
  assert.equal(todo.lineas[2].enlace, null)

  assert.equal((await H.listarHistorial({ quien: 'agentes' })).total, 2)
  assert.equal((await H.listarHistorial({ quien: 'a:Claude' })).total, 2)
  assert.equal((await H.listarHistorial({ quien: 'a:Otro' })).total, 0)
  // Una persona del panel solo ve lo suyo hecho a mano, no lo de sus claves
  assert.equal((await H.listarHistorial({ quien: `p:${f.id}` })).total, 1)
  const op = await H.opcionesDeQuien()
  assert.ok(op.agentes.includes('Claude'))
  assert.ok(op.personas.some((p) => p.nombre === 'Fer de Prueba'))
})

test('enlaceDe: lleva a la ficha mientras exista; las cuotas, a su miembro', async () => {
  assert.equal(H.enlaceDe({ tipo: 'reserva', ref: '12', accion: 'pagada' }), '/admin/reserva/12')
  assert.equal(H.enlaceDe({ tipo: 'miembro', ref: '3', accion: 'baja' }), '/admin/miembros/3')
  assert.equal(H.enlaceDe({ tipo: 'gasto', ref: '9', accion: 'borrar' }), null)
  assert.equal(H.enlaceDe({ tipo: 'reserva', ref: 'AR-1', accion: 'pagada' }), null)
  assert.equal(H.enlaceDe({ tipo: 'cuota', ref: '5', accion: 'pagada', suscripcionId: 7 }), '/admin/miembros/7')
  assert.equal(H.enlaceDe({ tipo: 'otro', ref: null, accion: 'x' }), null)
})

test('solo se enlaza a lo que sigue existiendo, con una consulta por tipo', async () => {
  await query('DELETE FROM historial_panel')
  const f = await persona('Gus de Prueba', 'gus@example.com')
  const { rows: c } = await query("SELECT id FROM gasto_categorias WHERE clave = 'alarma'")
  const g = await llamar(rutaGastoNuevo, {
    url: '/api/admin/finanzas/gastos/nuevo', cookie: f.cookie,
    body: { fecha: fechaMadrid(new Date()), categoriaId: c[0].id, importe: '9,90', tipoFactura: 'nif', ivaPct: 21, clave: 'prueba-historial-enlaces' },
  })
  assert.equal(g.statusCode, 200, JSON.stringify(g.cuerpo))
  await query('INSERT INTO historial_panel (persona_id, accion, tipo, ref, resumen) VALUES ($1, $2, $3, $4, $5)', [f.id, 'borrar', 'gasto', '99999', 'Gasto que ya no está'])
  await query('INSERT INTO historial_panel (persona_id, accion, tipo, ref, resumen) VALUES ($1, $2, $3, $4, $5)', [f.id, 'editar', 'gasto', '99998', 'Gasto desaparecido'])
  await query('INSERT INTO historial_panel (persona_id, accion, tipo, ref, resumen) VALUES ($1, $2, $3, $4, $5)', [f.id, 'cambiar', 'reserva', '99997', 'Reserva desaparecida'])
  const lista = (await H.listarHistorial({})).lineas
  const viva = lista.find((l) => l.ref === String(g.cuerpo.id))
  assert.equal(viva.enlace, `/admin/movimientos/gastos/${g.cuerpo.id}`)
  assert.equal(lista.find((l) => l.ref === '99998').enlace, null)
  assert.equal(lista.find((l) => l.ref === '99997').enlace, null)
})
