// Correos de las reservas (con Resend, como el resto de la web).
// Sin RESEND_API_KEY, en local se guardan en .data/correos/ para poder verlos.

import { datosWifi } from './wifi.js'
import { Resend } from 'resend'
import {
  ESTUDIO, TEXTO_CANCELACION, PLAN_TEXTO_CANCELACION, PLAN_COMUN, EN_EL_ESTUDIO, NORMAS_CLAVE, TEXTO_PARKING,
  formatoEuros, porcentajeReembolso, textoDuracion, textoFondo, textoEquipo as nombreEquipo,
} from './config.js'
import { textoFranja, textoFecha, fechaMadrid, horaMadrid } from './tiempo.js'
import { icsCliente } from './ics.js'

const REMITENTE = () => process.env.RESERVAS_EMAIL_FROM || 'AR Studio <reservas@studioar.es>'
const ESTUDIO_EMAIL = () => process.env.RESERVAS_EMAIL_ESTUDIO || ESTUDIO.email

export function esc(texto) {
  return String(texto ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
}

const MARRON = '#4b3828'
const BEIGE = '#d4c4b2'

function plantilla({ titulo, intro, filas = [], boton, bloques = [], pie }) {
  const tabla = filas.length
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;margin:20px 0">
        ${filas.map(([k, v]) => `<tr><td style="padding:8px 0;border-bottom:1px solid #eee;color:#8a7a6c;font-size:13px;width:38%;vertical-align:top">${esc(k)}</td><td style="padding:8px 0;border-bottom:1px solid #eee;color:${MARRON};font-size:14px">${v}</td></tr>`).join('')}
      </table>`
    : ''
  const btn = boton
    ? `<p style="margin:24px 0"><a href="${esc(boton.url)}" style="background:${MARRON};color:#fff;text-decoration:none;padding:12px 18px;font-size:14px;letter-spacing:.5px;text-transform:uppercase;display:inline-block">${esc(boton.texto)}</a></p>`
    : ''
  return `<!doctype html><html lang="es"><body style="margin:0;background:#f6f3ef;font-family:Helvetica,Arial,sans-serif">
  <div style="max-width:560px;margin:0 auto;background:#fff;padding:32px 28px">
    <p style="margin:0 0 24px;font-size:20px;letter-spacing:-.5px;color:${MARRON};text-transform:uppercase">AR Studio</p>
    <h1 style="margin:0 0 12px;font-size:22px;font-weight:400;color:${MARRON}">${esc(titulo)}</h1>
    ${intro ? `<p style="margin:0;color:${MARRON};font-size:15px;line-height:1.5">${intro}</p>` : ''}
    ${tabla}${btn}
    ${bloques.map((b) => `<div style="background:#f6f3ef;border-left:3px solid ${BEIGE};padding:12px 14px;margin:16px 0;color:${MARRON};font-size:13px;line-height:1.5">${b}</div>`).join('')}
    <p style="margin:28px 0 0;color:#8a7a6c;font-size:12px;line-height:1.5">${pie || `${esc(ESTUDIO.direccion)} · WhatsApp ${esc(ESTUDIO.whatsappVisible)} · ${esc(ESTUDIO.email)}`}</p>
  </div></body></html>`
}

async function enviar({ para, asunto, html, adjuntos, responderA, copiaOculta }) {
  const clave = process.env.RESEND_API_KEY
  if (!clave) {
    if (process.env.VERCEL) {
      // En Vercel sin clave no sale nada: quien llama lo sabe (las facturas no se marcan enviadas)
      console.warn('RESEND_API_KEY no configurada: no se envía', asunto)
      return { guardado: false, noEnviado: true, motivo: 'Falta la clave de correo (RESEND_API_KEY) en Vercel.' }
    }
    const fs = await import('node:fs/promises')
    const nombre = `${new Date().toISOString().replace(/[:.]/g, '-')}-${asunto.replace(/[^a-z0-9]+/gi, '-').slice(0, 50)}.html`
    await fs.mkdir('.data/correos', { recursive: true })
    await fs.writeFile(`.data/correos/${nombre}`, `<!-- Para: ${esc(para)}${copiaOculta ? ` | CCO: ${esc(copiaOculta)}` : ''} | Asunto: ${esc(asunto)} -->\n${html}`)
    for (const a of adjuntos || []) await fs.writeFile(`.data/correos/${nombre}-${a.filename}`, a.content)
    console.log(`[correo] ${asunto} -> ${para} (guardado en .data/correos/${nombre})`)
    return { guardado: true }
  }
  const resend = new Resend(clave)
  const { data, error } = await resend.emails.send({
    from: REMITENTE(),
    to: para,
    subject: asunto,
    html,
    replyTo: responderA,
    bcc: copiaOculta,
    attachments: adjuntos,
  })
  if (error) throw new Error(`Resend: ${error.message || JSON.stringify(error)}`)
  return data
}

const textoFondos = (r) => textoFondo(r.fondos, r.fondoMetros)
const textoEquipo = (lista) => (lista?.length ? lista.map(nombreEquipo).join(', ') : 'Nada')

const nombreCompleto = (r) => `${r.nombre} ${r.apellidos}`.trim()
const enlaceWa = (texto) => `https://wa.me/${ESTUDIO.whatsapp}?text=${encodeURIComponent(texto)}`

// Importe de una reserva; las sesiones de suscripción dicen qué va incluido y qué aparte
export function textoImporte(r) {
  const pago = r.pagoEstado === 'pagado' ? ' · pagado' : ' · pendiente de pago'
  if (r.origen !== 'plan') {
    const desglose = r.fondoCent > 0 ? ` · estudio ${formatoEuros(r.precioCent - r.fondoCent)} + fondo ${formatoEuros(r.fondoCent)}` : ''
    return `${formatoEuros(r.precioCent)} (IVA incluido)${pago}${desglose}`
  }
  if (!r.precioCent) return 'Incluida en tu suscripción'
  const extra = Math.max(0, r.duracionHoras - (r.horasPlan || 0))
  return `${textoDuracion(r.horasPlan || 0, { corto: true })} incluidas en tu suscripción · ${textoDuracion(extra, { corto: true })} aparte: ${formatoEuros(r.precioCent)} (IVA incluido)${pago}`
}

const horasHasta = (r) => Math.max(0, Math.round((new Date(r.inicio).getTime() - Date.now()) / 3600000))

function filasReserva(r, { conExtras = false } = {}) {
  return [
    ['Reserva', esc(r.codigo)],
    ['Cuándo', esc(textoFranja(r.inicio, r.fin))],
    ['Duración', textoDuracion(r.duracionHoras)],
    conExtras && r.fondos && r.fondos !== 'no' ? ['Fondo', esc(textoFondos(r))] : null,
    conExtras && r.equipo?.length ? ['Equipo', esc(`${textoEquipo(r.equipo)} (incluido)`)] : null,
    ['Importe', esc(textoImporte(r))],
    ['Dónde', `<a href="${ESTUDIO.mapa}" style="color:${MARRON}">${esc(ESTUDIO.direccion)}</a>`],
  ].filter(Boolean)
}

const enlace = (url, texto) => `<a href="${esc(url)}" style="color:${MARRON};font-weight:bold">${esc(texto)}</a>`

function bloqueExtras(r) {
  const extras = []
  if (r.fondos && r.fondos !== 'no') {
    extras.push(r.fondoCent > 0
      ? `${esc(textoFondos(r))}, ya pagado. El fondo lo montas y desmontas tú. Si ese día usas más metros, la diferencia se paga allí por Bizum.`
      // Reservas de antes del 03-12-2026: el fondo se pagaba el mismo día
      : `Fondos: ${esc(textoFondos(r))}. Se pagan 20 € + IVA por metro usado el mismo día, por Bizum o transferencia, y el montaje es por tu cuenta.`)
  }
  if (r.equipo?.length) extras.push(`${esc(textoEquipo(r.equipo))}: incluido, te lo dejamos preparado.`)
  return extras.length ? extras.join('<br>') : null
}

const bloqueLlegar = (r) =>
  `<strong>Cómo llegar y aparcar</strong><br>${esc(TEXTO_PARKING)} ${enlace(ESTUDIO.parking, 'Ver dónde aparcar')}. Puedes entrar a partir de las ${horaMadrid(r.inicio)}.`

const bloqueEstudio = (r, { conClave = false } = {}) => {
  const wifi = datosWifi()
  const lineaWifi = conClave && wifi.clave
    ? `<br>WiFi: <strong>${esc(wifi.red)}</strong> · clave <strong>${esc(wifi.clave)}</strong>`
    : wifi.clave ? '<br>La clave del WiFi la tienes en «Ver mi reserva».' : ''
  const extras = bloqueExtras(r)
  return `<strong>En el estudio tienes</strong><br>${esc(EN_EL_ESTUDIO.join(', '))}.${lineaWifi}${extras ? `<br>${extras}` : ''}`
}

const bloqueNormas = () =>
  `<strong>Antes de venir, léete las normas</strong><br>${NORMAS_CLAVE.map(([t, d]) => `· ${esc(t)}${d ? ` ${esc(d)}` : ''}`).join('<br>')}<br>${enlace(`${ESTUDIO.web}/condiciones`, 'Leer todas las condiciones')}`

// ---- Al cliente ----

export async function correoConfirmacion(reserva, { urlReserva, facturaAutomatica = false }) {
  const factura = facturaAutomatica
    ? reserva.factura
      ? '<strong>Tu factura</strong><br>La factura con tus datos te llega en un correo aparte en unos minutos.'
      : `<strong>¿Necesitas factura con tus datos?</strong><br>La factura simplificada (el ticket) te llega en un correo aparte en unos minutos. Si la necesitas a tu nombre o al de tu empresa, ${enlace(`${urlReserva}#factura`, 'rellena tus datos aquí')} y te mandamos la completa.`
    : reserva.factura
      ? '<strong>Tu factura</strong><br>Te enviaremos la factura con los datos que nos has dado.'
      : null
  const html = plantilla({
    titulo: 'Tu reserva está confirmada',
    intro: `Hola ${esc(reserva.nombre)}, ya tienes el estudio reservado. Te esperamos.`,
    filas: filasReserva(reserva, { conExtras: true }),
    boton: { texto: 'Ver mi reserva', url: urlReserva },
    bloques: [
      bloqueLlegar(reserva),
      bloqueEstudio(reserva),
      bloqueNormas(),
      factura,
      `<strong>Cambios y cancelaciones</strong><br>${(reserva.origen === 'plan' ? PLAN_TEXTO_CANCELACION : TEXTO_CANCELACION).map(esc).join('<br>')}<br>Lee las <a href="${ESTUDIO.web}/condiciones" style="color:${MARRON}">condiciones del estudio</a>.`,
    ].filter(Boolean),
  })
  return enviar({
    para: reserva.email,
    asunto: `Reserva confirmada · ${textoFecha(fechaMadrid(reserva.inicio))}, ${horaMadrid(reserva.inicio)}`,
    html,
    responderA: ESTUDIO_EMAIL(),
    adjuntos: [{ filename: `reserva-${reserva.codigo}.ics`, content: Buffer.from(icsCliente(reserva, urlReserva), 'utf8') }],
  })
}

export async function correoRecordatorio(reserva, { urlReserva }) {
  const html = plantilla({
    titulo: `Mañana tienes el estudio a las ${horaMadrid(reserva.inicio)}`,
    intro: `Hola ${esc(reserva.nombre)}, te recordamos tu reserva en AR Studio.`,
    filas: filasReserva(reserva, { conExtras: true }),
    boton: { texto: 'Cómo llegar', url: ESTUDIO.mapa },
    bloques: [bloqueLlegar(reserva), bloqueEstudio(reserva, { conClave: true }), `Recuerda: llega y sal a tu hora y deja el estudio como lo encontraste. ${enlace(urlReserva, 'Ver mi reserva')}`, `Si necesitas algo, escríbenos por <a href="${enlaceWa(`Hola, tengo la reserva ${reserva.codigo} mañana`)}" style="color:${MARRON}">WhatsApp</a>.`].filter(Boolean),
  })
  return enviar({ para: reserva.email, asunto: `Mañana a las ${horaMadrid(reserva.inicio)} en AR Studio`, html, responderA: ESTUDIO_EMAIL() })
}

export async function correoCambio(reserva, { urlReserva }) {
  const html = plantilla({
    titulo: 'Hemos cambiado tu reserva',
    intro: `Hola ${esc(reserva.nombre)}, así queda tu reserva:`,
    filas: filasReserva(reserva),
    boton: { texto: 'Ver mi reserva', url: urlReserva },
  })
  return enviar({
    para: reserva.email,
    asunto: `Tu reserva ahora es el ${textoFecha(fechaMadrid(reserva.inicio))}, ${horaMadrid(reserva.inicio)}`,
    html,
    responderA: ESTUDIO_EMAIL(),
    adjuntos: [{ filename: `reserva-${reserva.codigo}.ics`, content: Buffer.from(icsCliente(reserva, urlReserva), 'utf8') }],
  })
}

export async function correoCancelacion(reserva) {
  const devolucion = reserva.reembolsoCent ? `Te devolvemos ${formatoEuros(reserva.reembolsoCent)} a la misma tarjeta o cuenta con la que pagaste; puede tardar unos días en verse.` : null
  const esPlan = reserva.origen === 'plan'
  const plan = esPlan
    ? reserva.cuentaComoUsada
      ? `Como faltaban menos de ${PLAN_COMUN.avisoCancelacionH} horas, esta sesión cuenta como usada.`
      : 'Las horas vuelven a tu suscripción.'
    : null
  const otra = esPlan
    ? `Escríbenos por <a href="https://wa.me/${ESTUDIO.whatsapp}" style="color:${MARRON}">WhatsApp</a> para reservar otra.`
    : `Si quieres otra fecha, puedes reservar en <a href="${ESTUDIO.web}/reservar" style="color:${MARRON}">studioar.es/reservar</a>.`
  const html = plantilla({
    titulo: esPlan ? 'Tu sesión está cancelada' : 'Tu reserva está cancelada',
    intro: `Hola ${esc(reserva.nombre)}, hemos cancelado ${esPlan ? 'la sesión' : 'la reserva'} ${esc(reserva.codigo)} del ${esc(textoFranja(reserva.inicio, reserva.fin))}.`,
    bloques: [plan, devolucion, otra].filter(Boolean),
  })
  return enviar({ para: reserva.email, asunto: `Reserva ${reserva.codigo} cancelada`, html, responderA: ESTUDIO_EMAIL() })
}

// destinatario: { nombre, email }; concepto: 'de tu reserva AR-… del …' o 'de tu suscripción …'
// pedirCompleta: dónde puede pedir la factura con sus datos (si la que va es simplificada)
export async function correoFactura(destinatario, factura, pdf, { concepto, pedirCompleta = null }) {
  const simplificada = factura.tipo === 'simplificada'
  const nombreFactura = simplificada ? 'factura simplificada' : 'factura'
  const html = plantilla({
    titulo: `${simplificada ? 'Factura simplificada' : 'Factura'} ${factura.codigo}`,
    intro: `Hola ${esc(destinatario.nombre)}, te enviamos la ${nombreFactura} ${esc(concepto)}.`,
    filas: [
      ['Factura', esc(factura.codigo)],
      simplificada ? null : ['A nombre de', esc(`${factura.cliente.nombre} · ${factura.cliente.nif}`)],
      factura.sustituye ? ['Sustituye a', esc(`la factura simplificada ${factura.sustituye.codigo}`)] : null,
      ['Total', `${formatoEuros(factura.totalCent)} (IVA incluido)`],
    ].filter(Boolean),
    bloques: [
      'La tienes en PDF en este correo. Si hay que corregir algún dato, contesta a este correo.',
      simplificada
        ? pedirCompleta
          ? `Si necesitas factura con tu nombre, NIF y dirección (por ejemplo, para tu empresa), pídela <a href="${pedirCompleta}" style="color:${MARRON}">desde tu reserva</a> o contestando a este correo.`
          : 'Si necesitas factura con tu nombre, NIF y dirección (por ejemplo, para tu empresa), contesta a este correo.'
        : null,
    ].filter(Boolean),
  })
  return enviar({
    para: destinatario.email,
    asunto: `${simplificada ? 'Factura simplificada' : 'Factura'} ${factura.codigo} · AR Studio`,
    html,
    responderA: ESTUDIO_EMAIL(),
    copiaOculta: ESTUDIO_EMAIL(),
    adjuntos: [{ filename: `${simplificada ? 'Factura simplificada' : 'Factura'} ${factura.codigo}.pdf`, content: pdf }],
  })
}

// Al estudio: la factura de una cuota que no se ha podido emitir o enviar
export async function avisoFacturaCuotaFallida(sus, error, { urlFicha = null, periodo = null } = {}) {
  const html = plantilla({
    titulo: 'No se ha podido enviar una factura',
    intro: `La factura de la cuota${periodo ? ` del mes ${esc(periodo)}` : ''} de ${esc(`${sus.nombre} ${sus.apellidos || ''}`.trim())} no se ha podido emitir o enviar: ${esc(error)}. Entra en su ficha y, en la cuota, pulsa «Enviar factura» o «Emitir factura».`,
    filas: [['Suscripción', esc(sus.codigo)], ['Correo', esc(sus.email || '—')]],
    boton: urlFicha ? { texto: 'Abrir en el panel', url: urlFicha } : null,
  })
  return enviar({ para: ESTUDIO_EMAIL(), asunto: `Factura pendiente: ${sus.codigo}`, html })
}

export async function avisoFacturaFallida(reserva, error, { urlPanel }) {
  const html = plantilla({
    titulo: 'No se ha podido enviar una factura',
    intro: `La factura de la reserva ${esc(reserva.codigo)} no se ha podido emitir o enviar: ${esc(error)}. Entra en el panel y pulsa «Emitir y enviar factura».`,
    filas: filasEstudio(reserva),
    boton: { texto: 'Abrir en el panel', url: `${urlPanel}/reserva/${reserva.id}` },
  })
  return enviar({ para: ESTUDIO_EMAIL(), asunto: `Factura pendiente: ${reserva.codigo}`, html })
}

// ---- Al estudio ----

function filasEstudio(r) {
  return [
    ...filasReserva(r),
    ['Cliente', esc(nombreCompleto(r))],
    ['Correo', `<a href="mailto:${esc(r.email)}" style="color:${MARRON}">${esc(r.email)}</a>`],
    ['WhatsApp', r.telefono ? `<a href="https://wa.me/${esc(r.telefono.replace(/[^0-9]/g, ''))}" style="color:${MARRON}">${esc(r.telefono)}</a>` : '—'],
    ['Actividad', esc(r.actividad || '—')],
    ['Fondos', esc(`${textoFondos(r)}${r.fondoCent > 0 ? ` (pagado: ${formatoEuros(r.fondoCent)})` : ''}`)],
    ['Equipo', esc(textoEquipo(r.equipo))],
    ['Factura', r.factura ? esc(`Completa: ${r.factura.nombre} · ${r.factura.nif} · ${r.factura.direccion}`) : 'Simplificada (no ha dado datos)'],
    ['Comentarios', esc(r.comentarios || '—')],
  ]
}

export async function avisoNuevaReserva(reserva, { urlPanel }) {
  const html = plantilla({
    titulo: 'Nueva reserva pagada',
    filas: filasEstudio(reserva),
    boton: { texto: 'Abrir en el panel', url: `${urlPanel}/reserva/${reserva.id}` },
    bloques: [reserva.factura ? 'Ha pedido factura: hay que hacerla con los datos de arriba.' : null].filter(Boolean),
  })
  return enviar({
    para: ESTUDIO_EMAIL(),
    asunto: `Nueva reserva: ${nombreCompleto(reserva)} · ${fechaMadrid(reserva.inicio)} ${horaMadrid(reserva.inicio)} (${textoDuracion(reserva.duracionHoras, { corto: true })})`,
    html,
    responderA: reserva.email,
  })
}

const TEXTOS_ALERTA = {
  conflicto: 'Ha llegado un pago, pero la hora ya estaba ocupada o el importe no cuadra. Hay que hablar con el cliente: moverle la reserva o devolverle el dinero desde el TPV.',
  duplicado: 'Esta reserva ya estaba pagada y ha llegado otro cobro. Hay que devolver el segundo desde el TPV.',
  tras_cancelar: 'Ha llegado un pago de una reserva que ya estaba cancelada. Hay que devolverlo desde el TPV o reactivar la reserva.',
}

export async function alertaPago(reserva, aviso, { urlPanel }) {
  const html = plantilla({
    titulo: 'Revisa este pago',
    intro: esc(TEXTOS_ALERTA[aviso] || 'Hay algo raro con este pago.'),
    filas: filasEstudio(reserva),
    boton: { texto: 'Abrir en el panel', url: `${urlPanel}/reserva/${reserva.id}` },
  })
  return enviar({ para: ESTUDIO_EMAIL(), asunto: `Revisar pago de la reserva ${reserva.codigo}`, html })
}

export async function avisoSolicitud(reserva, { tipo, mensaje, urlPanel }) {
  const pct = porcentajeReembolso(reserva.inicio)
  const html = plantilla({
    titulo: tipo === 'cancelar' ? 'Piden cancelar una reserva' : 'Piden cambiar una reserva',
    intro: mensaje ? `«${esc(mensaje)}»` : null,
    filas: filasEstudio(reserva),
    boton: { texto: 'Abrir en el panel', url: `${urlPanel}/reserva/${reserva.id}` },
    bloques: [reserva.origen === 'plan'
      ? `Es una sesión de suscripción. Faltan ${horasHasta(reserva)} h: con menos de ${PLAN_COMUN.avisoCancelacionH} h la sesión cuenta como usada.`
      : tipo === 'cancelar' ? `Según la política, hoy le corresponde el ${pct} % (${formatoEuros(Math.round((reserva.precioCent * pct) / 100))}).` : 'Los cambios de fecha se piden con al menos 7 días de antelación.'],
  })
  return enviar({
    para: ESTUDIO_EMAIL(),
    asunto: `${tipo === 'cancelar' ? 'Cancelación' : 'Cambio'} pedido: ${reserva.codigo} · ${nombreCompleto(reserva)}`,
    html,
    responderA: reserva.email,
  })
}

// Para los correos de las suscripciones (alta por la web, contrato y cuotas)
export { plantilla, enviar, ESTUDIO_EMAIL }
