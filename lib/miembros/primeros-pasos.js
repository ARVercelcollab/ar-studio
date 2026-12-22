// Los primeros pasos de un miembro nuevo en su área, como el «primer día» de las alumnas de AR
// Academy (A/lib/academia/primer-dia.ts): sus datos, firmar el contrato y la fianza (Bizum o
// transferencia); después «¡Listo!» y su primera sesión. Mientras no está «dentro», /miembros le
// enseña la bienvenida con esta lista en vez del Inicio. Lo que va haciendo se guarda.
//
// «Dentro» = contrato firmado y, además, ya pasó por el paso de la fianza (fianza_vista_en) o la
// fianza ya no está pendiente (pagada con Bizum, marcada en el panel o sin fianza). La primera
// sesión no cuenta: se reserva cuando la fianza ya ha llegado (motivoNoReservar en area.js). Quien no tiene contrato por la web (alta desde el panel) ya está dentro.

import { query } from '../db/index.js'
import { ErrorReserva, registrar } from '../reservas/servicio.js'
import { ESTUDIO, FIANZA_PLAZO_DIAS, formatoEuros } from '../reservas/config.js'
import { textoFechaCorta, fechaMadrid } from '../reservas/tiempo.js'
import { estadoDe } from '../suscripciones/reglas.js'
import { contratoDeSuscripcion, validarDatosContrato, validarFirma, firmarContrato, urlFicha } from '../suscripciones/alta.js'
import { avisoFianzaHecha } from '../suscripciones/correos.js'
import { bizumDisponible } from '../suscripciones/fianzaBizum.js'

export const RUTA_LISTO = '/miembros/primeros-pasos/listo'
export const RUTA_CONTRATO = '/miembros/primeros-pasos/contrato'

// En este orden (decisión 6: sus datos y la firma en dos páginas). «primera» no se abre desde
// la bienvenida: se hace desde «¡Listo!», como el grupo de WhatsApp en la academia.
export const PASOS = [
  { clave: 'datos', titulo: 'Tus datos para el contrato', minutos: 3, ruta: '/miembros/primeros-pasos/datos', boton: 'Empezar con tus datos' },
  { clave: 'contrato', titulo: 'Firma tu contrato', minutos: 2, ruta: '/miembros/primeros-pasos/contrato', boton: 'Seguir: firma tu contrato' },
  { clave: 'fianza', titulo: 'Tu fianza', minutos: 2, ruta: '/miembros/primeros-pasos/fianza', boton: 'Seguir: tu fianza' },
  { clave: 'primera', titulo: 'Reserva tu primera sesión', minutos: 2, ruta: '/miembros/reservar?primera=1', boton: null },
]

function detalleFianza(sus, { bizum }) {
  const como = bizum ? 'Bizum o transferencia' : 'Por transferencia'
  const importe = formatoEuros(sus.fianzaCent)
  if (sus.fianzaEstado === 'cobrada') return `${importe} · recibida`
  if (sus.fianzaEstado !== 'pendiente' || !(sus.fianzaCent > 0)) return 'Sin fianza'
  if (sus.fianzaLimite) return `${como} · ${importe} antes del ${textoFechaCorta(sus.fianzaLimite)}`
  return `${como} · ${importe}; tienes ${FIANZA_PLAZO_DIAS} días desde que firmes`
}

const DETALLE = {
  datos: () => 'DNI, dirección y, si la quieres, factura a empresa',
  contrato: () => 'Léelo y fírmalo con el dedo',
  fianza: detalleFianza,
  primera: () => 'Elige día y hora con las horas de tu plan',
}

// Sin base de datos (para las pruebas y la muestra): sus = aSuscripcion(), contrato = aContrato()
// (o null), conSesion = ya tiene alguna sesión reservada, bizum = se ofrece Bizum, finalizada =
// la suscripción ya terminó (entonces no hay primeros pasos que hacer).
export function calcularPrimerosPasos({ sus, contrato = null, conSesion = false, bizum = false, finalizada = false }) {
  const conContrato = !finalizada && ['pendiente', 'firmado'].includes(sus.contratoEstado)
  const firmado = sus.contratoEstado !== 'pendiente'
  const borrador = contrato?.estado === 'pendiente' ? contrato.datos : null
  const hecho = {
    datos: firmado || Boolean(borrador?.documento && borrador?.direccion),
    contrato: firmado,
    fianza: sus.fianzaEstado !== 'pendiente' || !(sus.fianzaCent > 0) || Boolean(sus.fianzaVistaEn),
    primera: Boolean(conSesion),
  }
  const pasos = PASOS.map((p) => ({ clave: p.clave, titulo: p.titulo, detalle: DETALLE[p.clave](sus, { bizum }), minutos: p.minutos, ruta: p.ruta, hecho: hecho[p.clave] }))
  const dentro = !conContrato || (hecho.contrato && hecho.fianza)
  const pendiente = PASOS.find((p) => p.clave !== 'primera' && !hecho[p.clave])
  return {
    pasos,
    hechos: pasos.filter((p) => p.hecho).length,
    total: pasos.length,
    // A dónde va ahora: el primer paso sin hacer o, ya dentro, su Inicio
    siguiente: dentro || !pendiente ? '/miembros' : pendiente.ruta,
    siguienteClave: dentro || !pendiente ? null : pendiente.clave,
    boton: dentro || !pendiente ? null : pendiente.boton,
    dentro,
    borrador: borrador ? { ...borrador } : null,
  }
}

export async function leerPrimerosPasos(sus) {
  const contrato = ['pendiente', 'firmado'].includes(sus.contratoEstado) ? await contratoDeSuscripcion(sus.id) : null
  const { rows } = await query(
    `SELECT 1 FROM reservas WHERE suscripcion_id = $1 AND estado IN ('confirmada', 'pendiente', 'conflicto') LIMIT 1`,
    [sus.id]
  )
  const finalizada = estadoDe(sus, fechaMadrid(new Date())) === 'finalizada'
  return calcularPrimerosPasos({ sus, contrato, conSesion: rows.length > 0, bizum: bizumDisponible(), finalizada })
}

// Para getServerSideProps de cada paso: sin sesión, a /miembros; si aún no le toca (o ya está
// dentro), a donde diga puedeAbrir. Si puede, { sesion: { email, sus }, pp }.
export async function prepararPaso(ctx, paso, { permitir = false } = {}) {
  const { sesionDelMiembro } = await import('./acceso.js')
  const sesion = await sesionDelMiembro(ctx.req)
  if (!sesion) return { redirect: { destination: '/miembros', permanent: false } }
  const pp = await leerPrimerosPasos(sesion.sus)
  const destino = permitir ? null : puedeAbrir(pp, paso)
  if (destino) return { redirect: { destination: destino, permanent: false } }
  return { sesion, pp }
}

// ¿Puede abrir esta pantalla ya? Si no, a dónde va (como puedeAbrir() de la academia):
// - un paso antes de tiempo, al primero sin hacer; ya dentro, a su Inicio;
// - sus datos se pueden cambiar hasta firmar («Cambiar» en la firma vuelve a ellos);
// - «¡Listo!» solo ya dentro.
export function puedeAbrir(pp, paso) {
  if (paso === 'listo') return pp.dentro ? null : pp.siguiente
  if (pp.dentro) return '/miembros'
  const hecho = (c) => Boolean(pp.pasos.find((p) => p.clave === c)?.hecho)
  if (paso === 'datos') return hecho('contrato') ? pp.siguiente : null
  if (paso === 'contrato') return hecho('datos') && !hecho('contrato') ? null : pp.siguiente
  if (paso === 'fianza') return hecho('contrato') ? null : pp.siguiente
  return pp.siguiente
}

// Lo que pinta la bienvenida: su nombre, el plan, sus horas y «Así funciona tu plan» (sesiones,
// franja, antelación, cancelación y que las horas no pasan de mes), sacados de datosArea().
export function datosBienvenida(area, pp) {
  const cond = area?.suscripcion?.condiciones || []
  const { borrador, ...resto } = pp // sus datos no hacen falta aquí
  return {
    nombre: area?.nombre || '',
    planNombre: area?.suscripcion?.planNombre || null,
    horasTexto: cond[0] ? cond[0].replace(/ al mes$/, '') : null,
    claves: cond.slice(1, 6),
    pp: resto,
  }
}

// ---------- Lo que hace en cada paso ----------

async function contratoPendiente(sus) {
  const contrato = await contratoDeSuscripcion(sus.id)
  if (!contrato) throw new ErrorReserva('no_existe', 'No tienes un contrato por firmar. Si crees que es un error, escríbenos.', 404)
  if (contrato.estado === 'firmado') throw new ErrorReserva('firmado', 'Tu contrato ya está firmado.', 409)
  return contrato
}

// Paso 1: guarda sus datos (sin firmar todavía) en el contrato. Mismas reglas que al firmar.
export async function guardarDatos(sus, body = {}) {
  const v = validarDatosContrato({ datos: body.datos, factura: body.factura || null })
  if (!v.ok) return v
  const contrato = await contratoPendiente(sus)
  await query(
    `UPDATE contratos SET datos = $2, actualizado_en = now() WHERE id = $1 AND estado = 'pendiente'`,
    [contrato.id, JSON.stringify({ ...v.datos, factura: v.factura })]
  )
  return { ok: true, siguiente: RUTA_CONTRATO }
}

// Paso 2: firma con los datos del paso 1 (lo mismo que /contrato/<token>: mismo PDF, mismo plazo
// de la fianza y mismo correo). El enlace del contrato no pasa por el navegador.
export async function firmarDesdeArea(sus, body = {}, { huella = null, base } = {}) {
  const contrato = await contratoPendiente(sus)
  const b = contrato.datos
  if (!b?.documento) throw new ErrorReserva('datos', 'Primero rellena tus datos.', 409)
  const { factura = null, ...datos } = b
  const v = validarFirma({ datos, factura, acepta: body.acepta === true, firma: body.firma })
  if (!v.ok) return v
  await firmarContrato(contrato.token, v, { huella, base })
  // Sin fianza pendiente (sin fianza o ya pagada) ya está dentro: a «¡Listo!»
  const { _cargarSuscripcion: cargar } = await import('../suscripciones/servicio.js')
  const pp = await leerPrimerosPasos(await cargar(query, sus.id))
  return { ok: true, siguiente: pp.dentro ? RUTA_LISTO : pp.siguiente }
}

// Paso 3 por transferencia: «Ya la he hecho» (hecha) o «La haré luego». Ninguno la da por
// recibida: eso lo marca el panel cuando llega (o el banco, si paga con Bizum).
export async function marcarFianzaVista(sus, { hecha = false, base = null } = {}) {
  if (sus.contratoEstado === 'pendiente') throw new ErrorReserva('contrato', 'Primero firma tu contrato.', 409)
  const { rows } = await query(
    `UPDATE suscripciones SET fianza_vista_en = coalesce(fianza_vista_en, now()),
        fianza_avisada_en = CASE WHEN $2 AND fianza_estado = 'pendiente' THEN coalesce(fianza_avisada_en, now()) ELSE fianza_avisada_en END
      WHERE id = $1 RETURNING fianza_avisada_en`,
    [sus.id, Boolean(hecha)]
  )
  if (hecha && !sus.fianzaAvisadaEn && rows[0]?.fianza_avisada_en) {
    await registrar(query, null, 'fianza_avisada', null, { suscripcionId: sus.id, autor: 'cliente' }).catch(() => {})
    // Al estudio: hasta que la marque recibida no puede reservar
    if (sus.fianzaEstado === 'pendiente') {
      await avisoFianzaHecha(sus, { urlFicha: urlFicha(base || ESTUDIO.web, sus.id) }).catch((e) => console.error('[fianza] aviso al estudio fallido', e.message))
    }
  }
  return { ok: true, siguiente: RUTA_LISTO }
}
