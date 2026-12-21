// Herramientas del conector para los miembros (planes mensuales): verlos y llevar sus sesiones.
// Usan las mismas funciones que la ficha del miembro en el panel (lib/suscripciones/servicio.js).
//
// - Ver: la lista de miembros, la ficha de uno y si cabe una sesión (horas, avisos, huecos).
// - Sesiones: reservar, mover y cancelar, solo con horas del plan. Lo que lleva horas aparte (se
//   cobran) o ya tiene algo pagado se hace en el panel. Cada una queda en acciones_agente.
// - Deshacer: una sesión reservada se cancela y una movida vuelve a su hora, si nadie la ha
//   tocado después. Una cancelada no se puede recuperar (se reserva otra vez).
// - Dar de baja, cambiar cuotas o condiciones, fianzas y altas: en el panel (más adelante, con la
//   confirmación en el panel).

import { query } from '../db/index.js'
import { ErrorReserva, aReserva, registrarEvento } from '../reservas/servicio.js'
import { fechaMadrid, horaMadrid, textoFechaCorta } from '../reservas/tiempo.js'
import { textoDuracion } from '../reservas/config.js'
import { correoConfirmacion, correoCambio, correoCancelacion } from '../reservas/correos.js'
import { urlReserva } from '../reservas/flujo.js'
import { listarSuscripciones, fichaSuscripcion, comprobarSesion, crearSesionPlan, moverSesionPlan, cancelarSesionPlan } from '../suscripciones/servicio.js'
import { ESTADOS_SUSCRIPCION, TEXTOS_CHIP_CUOTA } from '../suscripciones/reglas.js'
import { eur, dia, sinAcentos, limpio, fechaArg, S, LEER, APUNTAR, apuntarAccion } from './comun.js'

const AUTOR = 'agente'
const EPS = 1e-9
const FONDOS = ['no', 'blanco', 'negro', 'blanco-negro']
const h = (n) => textoDuracion(n, { corto: true })
const cuando = (r) => `${dia(fechaMadrid(r.inicio))} de ${horaMadrid(r.inicio)} a ${horaMadrid(r.fin)}`
const nombreDe = (x) => `${x.nombre || ''} ${x.apellidos || ''}`.trim()

// ---------- Datos de entrada ----------

// Un miembro por su miembro_id o su nombre (sin acentos; vale una parte si solo hay uno)
async function miembroArg(v, ctx, { tambienFinalizados = false } = {}) {
  const t = String(v ?? '').trim()
  if (!t) throw new ErrorReserva('miembro', 'Falta el miembro (su miembro_id o su nombre).', 400)
  const vistas = tambienFinalizados ? ['activas', 'finalizadas'] : ['activas']
  const filas = (await Promise.all(vistas.map((vista) => listarSuscripciones({ vista, ahora: ctx.ahora })))).flatMap((r) => r.filas)
  const donde = tambienFinalizados ? 'entre los miembros' : 'entre los miembros activos'
  if (/^\d+$/.test(t)) {
    const f = filas.find((x) => x.id === Number(t))
    if (!f) throw new ErrorReserva('miembro', `No hay ningún miembro_id ${t} ${donde}. Mira ver_miembros.`, 404)
    return f
  }
  const s = sinAcentos(t)
  const exactos = filas.filter((x) => sinAcentos(x.nombre) === s || sinAcentos(x.codigo) === s)
  const lista = exactos.length ? exactos : filas.filter((x) => sinAcentos(x.nombre).includes(s))
  if (lista.length === 1) return lista[0]
  if (!lista.length) throw new ErrorReserva('miembro', `No encuentro a «${t}» ${donde}. Mira ver_miembros.`, 404)
  throw new ErrorReserva('miembro', `Hay varios: ${lista.map((x) => `${x.nombre} (miembro_id ${x.id})`).join(', ')}. Di cuál.`, 409)
}

// Una sesión de un plan por su sesion_id o su código de reserva
async function sesionArg(v) {
  const t = String(v ?? '').trim()
  const { rows } = /^\d+$/.test(t)
    ? await query('SELECT * FROM reservas WHERE id = $1', [Number(t)])
    : await query('SELECT * FROM reservas WHERE upper(codigo) = upper($1)', [t])
  const r = aReserva(rows[0])
  if (!r) throw new ErrorReserva('no_existe', `No encuentro la sesión «${t}». Usa el sesion_id de ver_miembro.`, 404)
  if (r.origen !== 'plan' || !r.suscripcionId) throw new ErrorReserva('plan', 'Esa reserva no es una sesión de un plan: las reservas normales se cambian desde el panel.', 409)
  return r
}

// Lo que no hace un agente con una sesión: horas aparte (se cobran), algo pagado o ya empezada
function exigirSoloPlan(r, ctx, que) {
  if (r.inicio.getTime() <= ctx.ahora.getTime()) throw new ErrorReserva('pasada', `Esa sesión ya ha empezado o ha pasado: ${que} desde el panel.`, 409)
  if (r.precioCent > 0 || r.duracionHoras - (r.horasPlan || 0) > EPS) {
    throw new ErrorReserva('extra', `Esa sesión tiene horas aparte (que se cobran): ${que} desde el panel.`, 409)
  }
}

// Comprueba la sesión como la ficha del panel y explica qué falta para hacerla
async function exigirSesion(susId, datos, avisosAceptados, ctx, { excluirId = null } = {}) {
  const v = await comprobarSesion(susId, { ...datos, excluirId }, { ahora: ctx.ahora })
  if (v.errores.length) throw new ErrorReserva('reglas', `No se puede: ${v.errores.map((e) => e.texto).filter(Boolean).join(' ')}`, 409)
  if (v.horasExtra > EPS) {
    throw new ErrorReserva('extra', `Se pasa de las horas de su plan: ${h(v.horasExtra)} irían aparte y se cobran. Eso se hace desde el panel.`, 409)
  }
  const aceptados = new Set(avisosAceptados || [])
  const faltan = v.avisos.filter((a) => !aceptados.has(a.codigo))
  if (faltan.length) {
    throw new ErrorReserva('avisos',
      `Antes cuéntale a la persona estos avisos: ${faltan.map((a) => `[${a.codigo}] ${a.texto}`).join(' ')} ` +
      `Si quiere seguir igualmente, vuelve a llamar con avisos_aceptados: ${JSON.stringify(v.avisos.map((a) => a.codigo))}.`, 409)
  }
  return v
}

// El correo al miembro: si falla, la sesión queda hecha y se dice (y se apunta en su historial)
async function avisar(reserva, enviar) {
  if (!reserva.email) return ' No tiene correo: avísale por WhatsApp.'
  try {
    await enviar()
    return ` Se le ha mandado un correo a ${reserva.email}.`
  } catch (e) {
    await registrarEvento(reserva.id, 'correo_fallido', { error: String(e.message || e) }, { suscripcionId: reserva.suscripcionId, autor: AUTOR }).catch(() => {})
    return ' No se ha podido mandar el correo: avísale por WhatsApp.'
  }
}

async function actualizadoEn(id) {
  const { rows } = await query('SELECT actualizado_en FROM reservas WHERE id = $1', [id])
  return rows[0] ? new Date(rows[0].actualizado_en).toISOString() : null
}

function vistaComprobacion(v) {
  return limpio({
    se_puede: v.errores.length === 0 && !(v.horasExtra > EPS),
    errores: v.errores.length ? v.errores.map((e) => e.texto).filter(Boolean) : null,
    horas_aparte: v.horasExtra > EPS ? { horas: v.horasExtra, nota: 'Se cobran: una sesión con horas aparte se reserva desde el panel.' } : null,
    avisos: v.avisos.length ? v.avisos.map((a) => ({ codigo: a.codigo, texto: a.texto })) : null,
    notas: v.notas.length ? v.notas.map((n) => n.texto).filter(Boolean) : null,
    resumen: v.linea || null,
    horas_del_plan: v.horasPlan,
    le_quedan_despues: v.periodo ? v.restantesDespues : null,
    horas_de_inicio_libres_ese_dia: v.huecos?.length ? v.huecos : null,
  })
}

const sesionCampos = { sesion_id: { type: 'string', maxLength: 40, description: 'sesion_id (de ver_miembro) o código de la reserva' } }
const avisosCampo = {
  type: 'array', items: { type: 'string', maxLength: 40 }, maxItems: 10,
  description: 'Códigos de los avisos que la persona ha visto y acepta (salen en comprobar_sesion_miembro). Solo si ella lo ha dicho.',
}
const correoCampo = { type: 'boolean', description: 'Mandarle el correo al miembro (por defecto sí, como en el panel)' }

// ---------- Herramientas ----------

export const HERRAMIENTAS_MIEMBROS = [
  {
    name: 'ver_miembros',
    title: 'Miembros',
    description: 'Los miembros de los planes mensuales, como en Miembros del panel: plan, horas de este periodo y las que le quedan, cuota, si debe algo y su próxima sesión. Con su miembro_id para ver_miembro.',
    inputSchema: {
      type: 'object',
      properties: {
        vista: { type: 'string', enum: ['activos', 'sin_pagar', 'finalizados'], description: 'activos (por defecto), sin_pagar (con alguna cuota sin pagar) o finalizados' },
        buscar: S.texto(80, 'Parte del nombre'),
      },
      additionalProperties: false,
    },
    annotations: LEER,
    async run({ vista = 'activos', buscar = '' }, ctx) {
      const r = await listarSuscripciones({ vista: { activos: 'activas', sin_pagar: 'sin_pagar', finalizados: 'finalizadas' }[vista], ahora: ctx.ahora })
      const s = sinAcentos(buscar)
      const filas = s ? r.filas.filter((f) => sinAcentos(f.nombre).includes(s)) : r.filas
      return {
        cifras: {
          activos: r.cifras.activas,
          cuotas_sin_pagar: { n: r.cifras.cuotasSinPagar.n, eur: eur(r.cifras.cuotasSinPagar.totalCent) },
          cuotas_al_mes_eur: eur(r.cifras.cuotasAlMesCent),
        },
        miembros: filas.map((f) => limpio({
          miembro_id: f.id,
          nombre: f.nombre,
          plan: f.planNombre,
          estado: ESTADOS_SUSCRIPCION[f.estado] || f.estado,
          en_prueba: f.enPrueba || null,
          periodo: f.periodoTexto,
          horas_del_periodo: f.horas,
          le_quedan: f.restantes,
          cuota: f.cuota ? `${f.cuota.importe} · ${TEXTOS_CHIP_CUOTA[f.cuota.chip] || f.cuota.chip}` : null,
          debe: f.debe ? `${f.debe.importe} desde el ${textoFechaCorta(f.debe.desde)}${f.sinPagar > 1 ? ` (${f.sinPagar} cuotas)` : ''}` : null,
          impago: f.impago || null,
          proxima_sesion: f.proximaSesion,
          ultimo_dia: f.ultimoDia,
          enlace: `${ctx.base}/admin/miembros/${f.id}`,
        })),
      }
    },
  },
  {
    name: 'ver_miembro',
    title: 'Ficha de un miembro',
    description: 'Todo de un miembro: contacto, plan y condiciones, horas de este periodo y del siguiente, cuotas, sesiones (con su sesion_id para moverlas o cancelarlas), cobro, contrato y fianza. Y qué último día tendría si avisara hoy de la baja.',
    inputSchema: {
      type: 'object',
      properties: { miembro: S.texto(80, 'miembro_id o nombre') },
      required: ['miembro'],
      additionalProperties: false,
    },
    annotations: LEER,
    async run({ miembro }, ctx) {
      const m = await miembroArg(miembro, ctx, { tambienFinalizados: true })
      const f = await fichaSuscripcion(m.id, { ahora: ctx.ahora })
      const sus = f.sus
      const ahora = ctx.ahora.getTime()
      const vistaSesion = (r) => limpio({
        sesion_id: r.id, codigo: r.codigo, cuando: cuando(r), horas: r.duracionHoras, horas_del_plan: r.horasPlan,
        estado: r.estado === 'cancelada' ? `cancelada${r.cuentaComoUsada ? ' (cuenta como usada)' : ''}` : r.estado,
        horas_aparte: r.duracionHoras - (r.horasPlan || 0) > EPS ? r.duracionHoras - (r.horasPlan || 0) : null,
      })
      const proximas = f.sesiones.filter((r) => r.fin.getTime() > ahora && r.estado !== 'cancelada')
      const pasadas = f.sesiones.filter((r) => r.fin.getTime() <= ahora || r.estado === 'cancelada').slice(-8)
      const resumen = (x) => x && limpio({ periodo: x.texto, horas: x.horas, usadas: x.usadas, reservadas: x.reservadas, le_quedan: x.restantes, caducan_el: x.ultimoDia })
      return limpio({
        miembro_id: sus.id,
        codigo: sus.codigo,
        nombre: nombreDe(sus),
        email: sus.email,
        telefono: sus.telefono,
        plan: sus.planNombre,
        estado: ESTADOS_SUSCRIPCION[f.estado] || f.estado,
        en_prueba: f.enPrueba || null,
        condiciones: f.condiciones,
        empezo: sus.fechaInicio,
        permanencia_hasta: f.ultimoDiaPermanencia,
        baja: sus.ultimoDia ? limpio({ ultimo_dia: sus.ultimoDia, aviso: sus.bajaAvisadaEn, motivo: sus.motivoBaja }) : null,
        si_avisa_hoy_de_baja: f.propuestaBajaHoy ? { ultimo_dia: f.propuestaBajaHoy.ultimoDia, por: f.propuestaBajaHoy.motivo === 'prueba' ? 'mes de prueba' : 'permanencia y preaviso del contrato' } : null,
        este_periodo: resumen(f.resumenActual),
        siguiente_periodo: resumen(f.resumenSiguiente),
        impago: f.impago,
        cobro: limpio({
          automatico_con_tarjeta: sus.cobroAuto ? true : null,
          tarjeta_caduca: sus.tarjeta?.caduca,
          externo: sus.cobroExterno,
          forma_habitual: sus.metodoHabitual,
        }),
        cuotas: f.cuotas.slice(-6).map((c) => limpio({
          cuota_id: c.id, periodo: c.periodo, desde: c.desde, hasta: c.hasta, importe_eur: eur(c.importeCent), horas: c.horas, horas_usadas: c.horasUsadas,
          estado: TEXTOS_CHIP_CUOTA[c.chip] || c.chip, pagada_el: c.pagadaEn, factura: c.factura?.codigo,
        })),
        proximas_sesiones: proximas.map(vistaSesion),
        ultimas_sesiones: pasadas.map(vistaSesion),
        contrato: sus.contratoEstado,
        fianza: sus.fianzaCent ? limpio({ eur: eur(sus.fianzaCent), estado: sus.fianzaEstado }) : null,
        notas_del_equipo: sus.notasInternas,
        enlace: `${ctx.base}/admin/miembros/${sus.id}`,
      })
    },
  },
  {
    name: 'comprobar_sesion_miembro',
    title: 'Comprobar una sesión',
    description: 'Antes de reservar o mover una sesión de un miembro: si cabe en su plan y en la agenda, cuántas horas gasta, cuántas le quedan, los avisos (que la persona tiene que ver y aceptar) y a qué horas se puede empezar ese día. No cambia nada.',
    inputSchema: {
      type: 'object',
      properties: {
        miembro: S.texto(80, 'miembro_id o nombre'),
        fecha: S.fecha('Día (AAAA-MM-DD)'),
        desde: S.hora("Hora de inicio ('HH:MM')"),
        hasta: S.hora("Hora del final ('HH:MM')"),
        ...sesionCampos,
      },
      required: ['miembro', 'fecha', 'desde', 'hasta'],
      additionalProperties: false,
    },
    annotations: LEER,
    async run(a, ctx) {
      const m = await miembroArg(a.miembro, ctx)
      let excluirId = null
      if (a.sesion_id) {
        const r = await sesionArg(a.sesion_id)
        if (r.suscripcionId !== m.id) throw new ErrorReserva('sesion', 'Esa sesión es de otro miembro.', 409)
        excluirId = r.id
      }
      const v = await comprobarSesion(m.id, { fecha: fechaArg(a.fecha), desde: a.desde, hasta: a.hasta, excluirId }, { ahora: ctx.ahora })
      return { miembro: m.nombre, ...vistaComprobacion(v) }
    },
  },
  {
    name: 'reservar_sesion_miembro',
    title: 'Reservar una sesión a un miembro',
    description: 'Reserva una sesión con horas de su plan, como desde su ficha en el panel, y le manda el correo de confirmación. No hace sesiones con horas aparte (se cobran). Antes, usa comprobar_sesion_miembro y confirma con la persona día, horas y si se le avisa por correo.',
    inputSchema: {
      type: 'object',
      properties: {
        miembro: S.texto(80, 'miembro_id o nombre'),
        fecha: S.fecha('Día (AAAA-MM-DD)'),
        desde: S.hora("Hora de inicio ('HH:MM')"),
        hasta: S.hora("Hora del final ('HH:MM')"),
        fondos: { type: 'string', enum: FONDOS, description: 'Fondo que usará (por defecto no)' },
        nota: S.texto(500, 'Nota para el equipo (no la ve el miembro)'),
        avisos_aceptados: avisosCampo,
        avisar_por_correo: correoCampo,
      },
      required: ['miembro', 'fecha', 'desde', 'hasta'],
      additionalProperties: false,
    },
    annotations: APUNTAR,
    escribe: true,
    async run(a, ctx) {
      const m = await miembroArg(a.miembro, ctx)
      const datos = { fecha: fechaArg(a.fecha), desde: a.desde, hasta: a.hasta }
      const v = await exigirSesion(m.id, datos, a.avisos_aceptados, ctx)
      const { reserva, resumen: r } = await crearSesionPlan(m.id, {
        ...datos, horasPlan: null, fondos: a.fondos || 'no', notasInternas: a.nota || null, avisosAceptados: v.avisos.map((x) => x.codigo),
      }, { ahora: ctx.ahora, autor: AUTOR })
      const correo = a.avisar_por_correo !== false
      const resumen = `Sesión de ${m.nombre} el ${cuando(reserva)} (${h(reserva.horasPlan)} del plan)`
      const accion = await apuntarAccion(ctx, {
        herramienta: 'reservar_sesion_miembro', objeto: 'sesion', objetoId: reserva.id, resumen,
        datos: { tipo: 'reservada', actualizado: await actualizadoEn(reserva.id), correo },
      })
      const extra = correo ? await avisar(reserva, () => correoConfirmacion(reserva, { urlReserva: urlReserva(ctx.base, reserva), facturaAutomatica: false })) : ' Sin correo al miembro.'
      return {
        mensaje: `Reservada. ${resumen}. Le quedan ${h(r.restantes)} hasta el ${textoFechaCorta(r.ultimoDia)}.${extra}`,
        accion_id: accion,
        sesion_id: reserva.id,
        enlace: `${ctx.base}/admin/reserva/${reserva.id}`,
      }
    },
  },
  {
    name: 'mover_sesion_miembro',
    title: 'Mover una sesión de un miembro',
    description: 'Cambia de día u hora una sesión de un miembro (sesion_id de ver_miembro) y le manda el correo con el cambio. Solo sesiones con horas del plan que aún no han empezado. Antes, usa comprobar_sesion_miembro con el sesion_id y confirma con la persona.',
    inputSchema: {
      type: 'object',
      properties: {
        ...sesionCampos,
        fecha: S.fecha('Día nuevo (AAAA-MM-DD)'),
        desde: S.hora("Hora de inicio nueva ('HH:MM')"),
        hasta: S.hora("Hora del final nueva ('HH:MM')"),
        avisos_aceptados: avisosCampo,
        avisar_por_correo: correoCampo,
      },
      required: ['sesion_id', 'fecha', 'desde', 'hasta'],
      additionalProperties: false,
    },
    annotations: APUNTAR,
    escribe: true,
    async run(a, ctx) {
      const r = await sesionArg(a.sesion_id)
      if (r.estado !== 'confirmada') throw new ErrorReserva('estado', `Esa sesión está ${r.estado}: no se puede mover.`, 409)
      exigirSoloPlan(r, ctx, 'muévela')
      const datos = { fecha: fechaArg(a.fecha), desde: a.desde, hasta: a.hasta }
      const v = await exigirSesion(r.suscripcionId, datos, a.avisos_aceptados, ctx, { excluirId: r.id })
      const nueva = await moverSesionPlan(r.id, { ...datos, horasPlan: null, avisosAceptados: v.avisos.map((x) => x.codigo) }, { ahora: ctx.ahora, autor: AUTOR })
      const correo = a.avisar_por_correo !== false
      const resumen = `Sesión de ${nombreDe(r)} movida del ${cuando(r)} al ${cuando(nueva)}`
      const accion = await apuntarAccion(ctx, {
        herramienta: 'mover_sesion_miembro', objeto: 'sesion', objetoId: r.id, resumen,
        datos: {
          tipo: 'movida', correo, actualizado: await actualizadoEn(r.id),
          antes: { fecha: fechaMadrid(r.inicio), desde: horaMadrid(r.inicio), hasta: horaMadrid(r.fin) },
        },
      })
      const extra = correo ? await avisar(nueva, () => correoCambio(nueva, { urlReserva: urlReserva(ctx.base, nueva) })) : ' Sin correo al miembro.'
      return { mensaje: `Hecho. ${resumen}.${extra}`, accion_id: accion, enlace: `${ctx.base}/admin/reserva/${r.id}` }
    },
  },
  {
    name: 'cancelar_sesion_miembro',
    title: 'Cancelar una sesión de un miembro',
    description: 'Cancela una sesión de un miembro (sesion_id de ver_miembro) y le manda el correo. Según su plan, si avisa con poco tiempo la sesión cuenta como usada (no recupera las horas); la persona puede decidir otra cosa con cuenta_como_usada. No devuelve dinero: las sesiones con algo pagado se cancelan desde el panel. No se puede deshacer (habría que reservarla otra vez): confirma antes con la persona.',
    inputSchema: {
      type: 'object',
      properties: {
        ...sesionCampos,
        motivo: S.texto(300, 'Por qué se cancela'),
        cuenta_como_usada: { type: 'boolean', description: 'Solo si la persona lo decide: true = no recupera las horas; false = las recupera. Si no se pone, lo que diga su plan.' },
        avisar_por_correo: correoCampo,
      },
      required: ['sesion_id', 'motivo'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
    escribe: true,
    async run(a, ctx) {
      const r = await sesionArg(a.sesion_id)
      if (r.estado !== 'confirmada') throw new ErrorReserva('estado', `Esa sesión está ${r.estado}: no se puede cancelar desde aquí.`, 409)
      exigirSoloPlan(r, ctx, 'cancélala')
      const c = await cancelarSesionPlan(r.id, { motivo: a.motivo, cuentaComoUsada: a.cuenta_como_usada ?? null, reembolsoCent: 0 }, { ahora: ctx.ahora, autor: AUTOR })
      const correo = a.avisar_por_correo !== false
      const horas = c.cuentaComoUsada ? `cuenta como usada: no recupera sus ${h(r.horasPlan)}` : `recupera sus ${h(r.horasPlan)}`
      const resumen = `Sesión de ${nombreDe(r)} del ${cuando(r)} cancelada (${horas})`
      const accion = await apuntarAccion(ctx, { herramienta: 'cancelar_sesion_miembro', objeto: 'sesion', objetoId: r.id, resumen, datos: { tipo: 'cancelada', correo } })
      const extra = correo ? await avisar(c, () => correoCancelacion(c)) : ' Sin correo al miembro.'
      return { mensaje: `Hecho. ${resumen}.${extra}`, accion_id: accion, enlace: `${ctx.base}/admin/reserva/${r.id}` }
    },
  },
]

// ---------- Deshacer (desde la herramienta deshacer) ----------

// x: la fila de acciones_agente. Devuelve true si ya no estaba (la han quitado desde el panel).
export async function deshacerSesion(x, ctx) {
  const d = x.datos || {}
  if (d.tipo === 'cancelada') {
    throw new ErrorReserva('no_se_puede', 'Una sesión cancelada no se puede recuperar: resérvala otra vez con reservar_sesion_miembro.', 409)
  }
  const { rows } = await query('SELECT * FROM reservas WHERE id = $1', [x.objeto_id])
  const r = aReserva(rows[0])
  if (!r || r.estado === 'cancelada') return true
  if ((await actualizadoEn(r.id)) !== d.actualizado) {
    throw new ErrorReserva('cambiado', 'Esa sesión se ha cambiado después: si hay que deshacerlo, hazlo desde el panel.', 409)
  }
  if (r.inicio.getTime() <= ctx.ahora.getTime()) throw new ErrorReserva('pasada', 'Esa sesión ya ha empezado o ha pasado: hazlo desde el panel.', 409)
  if (d.tipo === 'reservada') {
    const c = await cancelarSesionPlan(r.id, { motivo: 'Reservada por error (deshecho)', cuentaComoUsada: false, reembolsoCent: 0 }, { ahora: ctx.ahora, autor: AUTOR })
    if (d.correo && c.email) await avisar(c, () => correoCancelacion(c))
    return false
  }
  if (d.tipo === 'movida') {
    // Vuelve a su hora de antes, si sigue libre (los avisos ya se aceptaron al reservarla)
    const v = await comprobarSesion(r.suscripcionId, { ...d.antes, excluirId: r.id }, { ahora: ctx.ahora })
    if (v.errores.length || v.horasExtra > EPS) {
      throw new ErrorReserva('reglas', `No puede volver a su hora de antes: ${v.errores.map((e) => e.texto).filter(Boolean).join(' ') || 'llevaría horas aparte.'}`, 409)
    }
    const vuelta = await moverSesionPlan(r.id, { ...d.antes, horasPlan: null, avisosAceptados: v.avisos.map((a) => a.codigo) }, { ahora: ctx.ahora, autor: AUTOR })
    if (d.correo && vuelta.email) await avisar(vuelta, () => correoCambio(vuelta, { urlReserva: urlReserva(ctx.base, vuelta) }))
    return false
  }
  throw new ErrorReserva('no_se_puede', 'Esto no se puede deshacer desde aquí: hazlo desde el panel.', 409)
}
