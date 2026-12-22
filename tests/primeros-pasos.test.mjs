// Primeros pasos en el área de miembros (como el «primer día» de la academia): cuándo está
// dentro, qué paso puede abrir, la entrada sola al volver del banco (una vez y en 2 h), la firma
// desde el área y la fianza con Bizum (por el TPV simulado), que se marca como en el panel y no
// es un ingreso. Con una base de datos Postgres real en memoria (PGlite).
process.env.PGLITE_DIR = 'memoria'
process.env.PAGOS_PROVEEDOR = 'simulado'
process.env.FACTURA_EMISOR_NOMBRE = 'Emisora de Prueba'
process.env.FACTURA_EMISOR_NIF = 'X0000000T'
process.env.FACTURA_EMISOR_DIRECCION = 'Calle Falsa 1|46007 València|España'
process.env.FACTURA_SERIE = 'AR-Q'
process.env.FACTURA_SERIE_SIMPLIFICADA = 'AR-QS'
process.env.ESTUDIO_IBAN = 'ES00 0000 0000 0000 0000 0000'

import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import { cerrarDb, query } from '../lib/db/index.js'
import { _cargarSuscripcion as cargar } from '../lib/suscripciones/servicio.js'
import { MIGRACIONES } from '../lib/db/migraciones.js'
import * as A from '../lib/suscripciones/alta.js'
import * as SUS from '../lib/suscripciones/servicio.js'
import * as PP from '../lib/miembros/primeros-pasos.js'
import * as AREA from '../lib/miembros/area.js'
import { empezarFianzaBizum, esPagoDeFianza } from '../lib/suscripciones/fianzaBizum.js'
import { ENTRADA_TRAS_PAGO_MS } from '../lib/miembros/decisiones.js'
import { recibirResultado } from '../lib/reservas/flujo.js'
import { firmaSimulada } from '../lib/pagos/simulado.js'
import { LOGO_PNG_BASE64 } from '../lib/facturas/logo.js'
import { fechaMadrid, sumarDias } from '../lib/reservas/tiempo.js'

after(() => cerrarDb())

const BASE = 'http://localhost:3000'
const HOY = fechaMadrid(new Date())
let n = 0
const DATOS = (plan = 'creator') => ({ plan, nombre: 'Lucía', apellidos: 'Prueba Uno', email: `pasos${++n}@example.com`, telefono: '+34 600 000 000', acepta: true })
const FIRMA = `data:image/png;base64,${LOGO_PNG_BASE64}`
const PERSONA = { nombre: 'Lucía', apellidos: 'Prueba Uno', documento: '00000000t', direccion: 'Calle de Ejemplo 2, 46001 València', telefono: '600000000' }

async function pagar(campos, resultado = 'ok', importe = campos.importe) {
  return recibirResultado('simulado', { pedido: campos.pedido, importe, resultado, firma: firmaSimulada(campos.pedido, importe, resultado) }, BASE)
}

async function altaPagada(plan = 'creator') {
  const v = A.validarAlta(DATOS(plan))
  const alta = await A.crearAlta(v.datos, BASE)
  const r = await pagar(alta.pago.campos)
  return { alta, sus: await cargar(query, r.suscripcion.id) }
}

const recargar = async (sus) => cargar(query, sus.id)
const SUS_BASE = { contratoEstado: 'pendiente', fianzaEstado: 'pendiente', fianzaCent: 10000, fianzaLimite: null, fianzaVistaEn: null }

test('la migración 23 solo añade (columnas que admiten vacío y una tabla nueva) y marca dentro a quien ya firmó', () => {
  const m = MIGRACIONES.find((x) => x.version === 23)
  assert.ok(m, 'falta la migración 23')
  assert.equal(Math.max(...MIGRACIONES.map((x) => x.version)), 23)
  assert.doesNotMatch(m.sql, /\b(DROP|DELETE|TRUNCATE|RENAME)\b/i)
  // Las columnas nuevas de tablas que ya existen admiten vacío
  for (const linea of m.sql.split('\n').filter((l) => /ADD COLUMN/.test(l))) assert.doesNotMatch(linea, /NOT NULL/)
  for (const c of ['contratos ADD COLUMN entrada_en timestamptz;', 'suscripciones ADD COLUMN fianza_vista_en timestamptz;', 'suscripciones ADD COLUMN fianza_avisada_en timestamptz;']) {
    assert.ok(m.sql.includes(c), c)
  }
  assert.match(m.sql, /UPDATE suscripciones SET fianza_vista_en = now\(\) WHERE contrato_estado = 'firmado' AND fianza_vista_en IS NULL/)
})

test('primeros pasos: hechos, dentro y a dónde va (sin base de datos)', () => {
  let pp = PP.calcularPrimerosPasos({ sus: SUS_BASE })
  assert.deepEqual(pp.pasos.map((p) => p.hecho), [false, false, false, false])
  assert.equal(pp.dentro, false)
  assert.equal(pp.siguiente, '/miembros/primeros-pasos/datos')
  assert.equal(pp.boton, 'Empezar con tus datos')
  assert.match(pp.pasos[2].detalle, /Por transferencia · 100 €; tienes 7 días desde que firmes/)
  assert.match(PP.calcularPrimerosPasos({ sus: SUS_BASE, bizum: true }).pasos[2].detalle, /^Bizum o transferencia/)

  // Datos guardados (sin firmar): falta la firma
  pp = PP.calcularPrimerosPasos({ sus: SUS_BASE, contrato: { estado: 'pendiente', datos: { documento: 'X', direccion: 'Calle 1, 46001' } } })
  assert.equal(pp.hechos, 1)
  assert.equal(pp.siguiente, '/miembros/primeros-pasos/contrato')
  assert.equal(PP.puedeAbrir(pp, 'datos'), null) // se pueden cambiar hasta firmar
  assert.equal(PP.puedeAbrir(pp, 'contrato'), null)
  assert.equal(PP.puedeAbrir(pp, 'fianza'), '/miembros/primeros-pasos/contrato')
  assert.equal(PP.puedeAbrir(pp, 'listo'), '/miembros/primeros-pasos/contrato')

  // Firmado, sin pasar por la fianza: aún no está dentro
  const firmada = { ...SUS_BASE, contratoEstado: 'firmado', fianzaLimite: '2027-01-10' }
  pp = PP.calcularPrimerosPasos({ sus: firmada })
  assert.equal(pp.dentro, false)
  assert.equal(pp.siguiente, '/miembros/primeros-pasos/fianza')
  assert.equal(PP.puedeAbrir(pp, 'datos'), '/miembros/primeros-pasos/fianza')
  assert.equal(PP.puedeAbrir(pp, 'fianza'), null)
  assert.match(pp.pasos[2].detalle, /100 € antes del 10 ene/)

  // «La haré luego» (fianza vista) o pagada: dentro
  for (const sus of [{ ...firmada, fianzaVistaEn: '2027-01-03T10:00:00Z' }, { ...firmada, fianzaEstado: 'cobrada' }, { ...firmada, fianzaEstado: 'sin_fianza' }]) {
    pp = PP.calcularPrimerosPasos({ sus })
    assert.equal(pp.dentro, true)
    assert.equal(pp.siguiente, '/miembros')
    assert.equal(PP.puedeAbrir(pp, 'fianza'), '/miembros')
    assert.equal(PP.puedeAbrir(pp, 'listo'), null)
  }
  // La primera sesión no cuenta para estar dentro
  assert.equal(PP.calcularPrimerosPasos({ sus: { ...firmada, fianzaEstado: 'cobrada' }, conSesion: true }).hechos, 4)

  // Alta desde el panel (sin contrato por la web) o suscripción terminada: dentro desde el principio
  assert.equal(PP.calcularPrimerosPasos({ sus: { ...SUS_BASE, contratoEstado: null } }).dentro, true)
  assert.equal(PP.calcularPrimerosPasos({ sus: SUS_BASE, finalizada: true }).dentro, true)
})

test('al volver del banco entra sola en su área: una vez, en 2 h y con el contrato sin firmar', async () => {
  const { alta } = await altaPagada()
  assert.equal(await A.entrarTrasPago('corto'), null)
  // Pasadas las 2 h del pago, no
  const tarde = new Date(Date.now() + ENTRADA_TRAS_PAGO_MS + 60000)
  assert.equal(await A.entrarTrasPago(alta.token, { ahora: tarde }), null)
  // Dentro del plazo, sí, y solo la primera vez (mirarlo antes no lo gasta)
  assert.equal((await A.entrarTrasPago(alta.token, { soloComprobar: true }))?.importeCent > 0, true)
  const email = await A.entrarTrasPago(alta.token)
  assert.match(email, /^pasos\d+@example\.com$/)
  assert.equal(await A.entrarTrasPago(alta.token), null)
  const c = await query('SELECT entrada_en FROM contratos WHERE token = $1', [alta.token])
  assert.ok(c.rows[0].entrada_en)

  // Con el contrato ya firmado, tampoco (el enlace del correo sigue sirviendo para firmar)
  const otra = await altaPagada()
  const v = A.validarFirma({ datos: PERSONA, acepta: true, firma: FIRMA })
  await A.firmarContrato(otra.alta.token, v, { base: BASE })
  assert.equal(await A.entrarTrasPago(otra.alta.token), null)
})

test('sus datos se guardan sin firmar, se firma desde el área y la fianza «Ya la he hecho» no la da por recibida', async () => {
  const { sus } = await altaPagada()
  let pp = await PP.leerPrimerosPasos(sus)
  assert.equal(pp.dentro, false)
  assert.equal(pp.siguiente, '/miembros/primeros-pasos/datos')

  // Faltan datos: los mismos errores que al firmar
  const mal = await PP.guardarDatos(sus, { datos: { ...PERSONA, documento: '1', direccion: 'x' } })
  assert.equal(mal.ok, false)
  assert.deepEqual(Object.keys(mal.errores).sort(), ['direccion', 'documento'])
  // Firmar sin datos, no
  await assert.rejects(PP.firmarDesdeArea(sus, { acepta: true, firma: FIRMA }, { base: BASE }), (e) => e.codigo === 'datos')

  assert.deepEqual(await PP.guardarDatos(sus, { datos: PERSONA, factura: { nombre: 'Empresa de Prueba SL', nif: 'B00000000', direccion: 'Calle Empresa 3, 46002 València' } }), { ok: true, siguiente: '/miembros/primeros-pasos/contrato' })
  pp = await PP.leerPrimerosPasos(await recargar(sus))
  assert.equal(pp.hechos, 1)
  assert.equal(pp.borrador.documento, '00000000T')
  assert.equal(pp.borrador.factura.nif, 'B00000000')
  assert.equal(pp.siguiente, '/miembros/primeros-pasos/contrato')

  // La fianza antes de firmar, no
  await assert.rejects(PP.marcarFianzaVista(sus, { hecha: true }), (e) => e.codigo === 'contrato')
  await assert.rejects(empezarFianzaBizum(sus.id, {}, BASE), (e) => e.codigo === 'contrato')

  const sinCasilla = await PP.firmarDesdeArea(sus, { acepta: false, firma: FIRMA }, { base: BASE })
  assert.equal(sinCasilla.ok, false)
  assert.ok(sinCasilla.errores.acepta)
  assert.deepEqual(await PP.firmarDesdeArea(sus, { acepta: true, firma: FIRMA }, { base: BASE }), { ok: true, siguiente: '/miembros/primeros-pasos/fianza' })
  let s = await recargar(sus)
  assert.equal(s.contratoEstado, 'firmado')
  assert.equal(s.fianzaLimite, sumarDias(HOY, 7)) // el mismo plazo que firmando por el enlace
  assert.equal(s.factura?.nif, 'B00000000')
  const contrato = await A.contratoDeSuscripcion(sus.id)
  assert.equal(contrato.estado, 'firmado')
  assert.equal(contrato.datos.documento, '00000000T')
  await assert.rejects(PP.guardarDatos(s, { datos: PERSONA }), (e) => e.codigo === 'firmado')

  pp = await PP.leerPrimerosPasos(s)
  assert.equal(pp.dentro, false)
  assert.equal(pp.siguiente, '/miembros/primeros-pasos/fianza')

  // «Ya la he hecho»: dentro (a «¡Listo!»), la fianza sigue pendiente y su área dice que la estamos comprobando
  assert.deepEqual(await PP.marcarFianzaVista(s, { hecha: true }), { ok: true, siguiente: '/miembros/primeros-pasos/listo' })
  s = await recargar(sus)
  assert.equal(s.fianzaEstado, 'pendiente')
  assert.ok(s.fianzaVistaEn && s.fianzaAvisadaEn)
  assert.equal((await PP.leerPrimerosPasos(s)).dentro, true)
  const area = await AREA.datosArea(s.email)
  const aviso = area.avisos.find((a) => a.tipo === 'fianza')
  assert.equal(aviso.tono, 'info')
  assert.match(aviso.texto, /Nos dijiste que la hiciste el .+\. La estamos comprobando: .+ podrás reservar\./)
  // Hasta que el estudio la marque recibida no puede reservar
  assert.equal(area.suscripcion.puedeReservar, false)
  assert.match(area.suscripcion.motivoNoReservar, /Estamos comprobando tu fianza/)
  const ev = await query(`SELECT 1 FROM eventos WHERE suscripcion_id = $1 AND tipo = 'fianza_avisada'`, [s.id])
  assert.equal(ev.rows.length, 1)
})

test('fianza con Bizum: solo Bizum en el TPV, al pagar queda recibida como en el panel y sin factura', async () => {
  const { alta, sus } = await altaPagada()
  await A.firmarContrato(alta.token, A.validarFirma({ datos: PERSONA, acepta: true, firma: FIRMA }), { base: BASE })
  const facturasAntes = (await query('SELECT count(*)::int AS n FROM facturas')).rows[0].n

  const { pedido, pago } = await empezarFianzaBizum(sus.id, { origen: 'pasos' }, BASE)
  assert.ok(await esPagoDeFianza(pedido))
  assert.equal(pago.accion, '/pago-simulado')
  assert.equal(pago.campos.importe, '10000') // la fianza del plan, sin tocar
  assert.match(pago.campos.concepto, /^Solo Bizum · Fianza AR Studio · SUS-/)
  assert.equal(pago.campos.ok, `${BASE}/api/pagos/vuelta/fianza/${pedido}/ok`)

  // Rechazado: sigue pendiente
  const ko = await pagar(pago.campos, 'ko')
  assert.equal(ko.tipo, 'fianza')
  assert.equal(ko.aviso, 'fallido')
  assert.equal((await recargar(sus)).fianzaEstado, 'pendiente')

  // Otro intento, pagado: recibida por Bizum, hoy, como al marcarla en el panel
  const otro = await empezarFianzaBizum(sus.id, { origen: 'area' }, BASE)
  const r = await pagar(otro.pago.campos)
  assert.equal(r.aviso, 'fianza')
  assert.equal(r.origen, 'area')
  const s = await recargar(sus)
  assert.equal(s.fianzaEstado, 'cobrada')
  assert.equal(s.fianzaMetodo, 'bizum')
  assert.equal(s.fianzaCent, 10000)
  assert.equal(s.fianzaCobradaEn, HOY)
  const ev = await query(`SELECT detalle, autor FROM eventos WHERE suscripcion_id = $1 AND tipo = 'fianza' ORDER BY id DESC LIMIT 1`, [s.id])
  assert.equal(ev.rows[0].autor, 'sistema')
  assert.equal(ev.rows[0].detalle.accion, 'cobrada')
  assert.equal(ev.rows[0].detalle.metodo, 'bizum')
  assert.equal(ev.rows[0].detalle.pedido, otro.pedido)
  // No es un ingreso: ni factura ni cuota nueva
  assert.equal((await query('SELECT count(*)::int AS n FROM facturas')).rows[0].n, facturasAntes)
  // Ya está dentro y el aviso de la fianza desaparece
  assert.equal((await PP.leerPrimerosPasos(s)).dentro, true)
  const enSuArea = await AREA.datosArea(s.email)
  assert.equal(enSuArea.avisos.some((a) => a.tipo === 'fianza'), false)
  assert.equal(enSuArea.suscripcion.puedeReservar, true) // con Bizum, ya puede reservar

  // El aviso repetido del banco no cuenta dos veces
  const otraVez = await pagar(otro.pago.campos)
  assert.equal(otraVez.aviso, null)
  // Un segundo pago con la fianza ya recibida: no se toca y se avisa al estudio para devolverlo
  await assert.rejects(empezarFianzaBizum(sus.id, {}, BASE), (e) => e.codigo === 'estado')
  const { rows } = await query(
    `INSERT INTO pagos_fianza (suscripcion_id, proveedor, importe_cent, pedido) VALUES ($1, 'simulado', 10000, '2612' || lpad(nextval('pedido_seq')::text, 8, '0')) RETURNING pedido`,
    [sus.id]
  )
  const dup = await pagar({ pedido: rows[0].pedido, importe: '10000' })
  assert.equal(dup.aviso, 'duplicado')
  const revisar = await query(`SELECT detalle FROM eventos WHERE suscripcion_id = $1 AND tipo = 'pago_revisar'`, [sus.id])
  assert.equal(revisar.rows.at(-1).detalle.motivo, 'duplicado')
  assert.equal((await recargar(sus)).fianzaEstado, 'cobrada')
})

test('fianza con Bizum: importe distinto no la marca', async () => {
  const { alta, sus } = await altaPagada()
  await A.firmarContrato(alta.token, A.validarFirma({ datos: PERSONA, acepta: true, firma: FIRMA }), { base: BASE })
  const { pago } = await empezarFianzaBizum(sus.id, {}, BASE)
  const r = await pagar(pago.campos, 'ok', '5000')
  assert.equal(r.aviso, 'importe_distinto')
  assert.equal((await recargar(sus)).fianzaEstado, 'pendiente')
})

test('el estudio sigue marcando la fianza a mano en el panel (resolverFianza no cambia)', async () => {
  const { suscripcion: sus } = await SUS.crearSuscripcion({
    plan: 'starter', nombre: 'Panel', apellidos: 'Prueba', email: `panel${++n}@example.com`, telefono: '600000000',
    fechaInicio: HOY, metodoHabitual: 'transferencia', primeraPagada: { metodo: 'transferencia', fecha: HOY }, fianza: { estado: 'pendiente' },
  }, { confirmado: true })
  const s = await SUS.resolverFianza(sus.id, { accion: 'cobrada', metodo: 'transferencia', fecha: HOY })
  assert.equal(s.fianzaEstado, 'cobrada')
  const ev = await query(`SELECT autor FROM eventos WHERE suscripcion_id = $1 AND tipo = 'fianza'`, [sus.id])
  assert.equal(ev.rows[0].autor, 'panel')
})

test('«La haré luego»: ya está dentro, sin decir que la hizo; la bienvenida sale de sus datos de verdad', async () => {
  const { sus } = await altaPagada()
  // Mientras no está dentro, la bienvenida: su nombre, su plan y «Así funciona tu plan»
  let area = await AREA.datosArea(sus.email)
  const b = PP.datosBienvenida(area, await PP.leerPrimerosPasos(sus))
  assert.equal(b.nombre, 'Lucía')
  assert.equal(b.planNombre, 'Creator')
  assert.equal(b.claves.length, 5)
  assert.equal(b.pp.borrador, undefined) // sus datos no viajan a la bienvenida
  // El aviso del contrato lleva a sus primeros pasos, no al enlace del correo
  assert.equal(area.avisos.find((a) => a.tipo === 'contrato').enlace, '/miembros')

  await PP.guardarDatos(sus, { datos: PERSONA })
  await PP.firmarDesdeArea(await recargar(sus), { acepta: true, firma: FIRMA }, { base: BASE })
  assert.deepEqual(await PP.marcarFianzaVista(await recargar(sus), { hecha: false }), { ok: true, siguiente: '/miembros/primeros-pasos/listo' })
  const s = await recargar(sus)
  assert.ok(s.fianzaVistaEn)
  assert.equal(s.fianzaAvisadaEn, null)
  assert.equal(s.fianzaEstado, 'pendiente')
  assert.equal((await PP.leerPrimerosPasos(s)).dentro, true)
  area = await AREA.datosArea(s.email)
  const aviso = area.avisos.find((a) => a.tipo === 'fianza')
  assert.equal(aviso.tono, 'aviso')
  assert.equal(aviso.bizum, true) // con el TPV simulado se ofrece Bizum desde su Inicio
  assert.match(aviso.texto, /Págala con Bizum o haz la transferencia antes del/)
  assert.equal(area.suscripcion.puedeReservar, false)
  assert.match(area.suscripcion.motivoNoReservar, /falta tu fianza de 100 €/)
  assert.ok(area.contrato.firmadoEn)
})
