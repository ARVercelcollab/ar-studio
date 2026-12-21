// Herramientas del conector para asistentes (Claude, Grok…): lo que pueden ver y apuntar en el
// panel por /api/mcp. Usan las mismas funciones (y comprobaciones) que los formularios del panel.
//
// - Ver: cuentas, movimientos, agenda, huecos libres, pendientes de cobro y lo que hay para apuntar.
// - Apuntar: gastos, gastos fijos, otros ingresos, bloqueos y cuotas pagadas. Cada apunte queda en
//   acciones_agente (con la clave y su persona) y se puede deshacer si nadie lo ha cambiado después.
// - Nada mueve dinero: cobrar, devolver, cambiar precios o borrar lo que no ha apuntado el
//   asistente se hace en el panel.
// - Como mucho MAX_CAMBIOS_POR_HORA cambios por clave y hora.

import { query, dentroDelLimite } from '../db/index.js'
import { ErrorReserva, crearBloqueo, borrarBloqueo, listarReservas, listarBloqueos, consultarHoras } from '../reservas/servicio.js'
import { fechaMadrid, horaMadrid, madridAInstante, sumarDias, esFecha, textoFechaCorta } from '../reservas/tiempo.js'
import { METODOS_CUOTA } from '../reservas/config.js'
import * as F from '../finanzas/servicio.js'
import { listarMovimientos, filtrar, totalesDe } from '../finanzas/movimientos.js'
import { leerPeriodo, periodoActual, leerImporte, textoMes } from '../finanzas/calculos.js'
import { TIPOS_FACTURA, TIPOS_FACTURA_CORTO, METODOS_GASTO, METODOS_INGRESO, TIPOS_INGRESO, GRUPOS } from '../finanzas/config.js'
import { marcarCuotaPagada, desmarcarCuota } from '../suscripciones/servicio.js'
import { cuotasPendientes } from '../admin/anadir.js'
import { listarAcciones } from './claves.js'

export const MAX_CAMBIOS_POR_HORA = 60

const ids = (lista) => lista.map(([id]) => id)
const GRUPO = Object.fromEntries(GRUPOS)
const TEXTO_GASTO = Object.fromEntries(METODOS_GASTO)
const TEXTO_INGRESO = Object.fromEntries(METODOS_INGRESO)
const TEXTO_CUOTA = Object.fromEntries(METODOS_CUOTA)
const EUROS = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' })

const eur = (c) => (c === null || c === undefined ? null : Math.round(c) / 100)
const euros = (c) => EUROS.format((c || 0) / 100)
const dia = (f) => textoFechaCorta(f, { anio: true })
const sinAcentos = (s) => String(s ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
// Quita los campos vacíos para no gastar texto en nada
const limpio = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ''))

// ---------- Datos de entrada ----------

function fechaArg(v, porDefecto, campo = 'fecha') {
  if (v === undefined || v === null || v === '') {
    if (porDefecto === undefined) throw new ErrorReserva(campo, `Falta «${campo}» (AAAA-MM-DD).`, 400)
    return porDefecto
  }
  if (!esFecha(String(v))) throw new ErrorReserva(campo, `«${v}» no es una fecha válida: usa AAAA-MM-DD.`, 400)
  return String(v)
}

function importeArg(v, campo = 'importe') {
  const c = leerImporte(typeof v === 'number' ? v : String(v ?? ''))
  if (!Number.isInteger(c) || c < 1) throw new ErrorReserva(campo, `Pon «${campo}» en euros, por ejemplo 32.5.`, 400)
  return c
}

function periodoArg(v, hoy) {
  if (v === undefined || v === null || v === '') return periodoActual('mes', hoy)
  const p = leerPeriodo(String(v).trim(), hoy)
  if (!p) throw new ErrorReserva('periodo', `«${v}» no vale como periodo: usa un mes (2026-12), un trimestre (2026-T4) o un año (2026), y que no sea futuro.`, 400)
  return p
}

async function categoriaArg(v) {
  const cats = await F.listarCategorias()
  const t = String(v ?? '').trim()
  const lista = () => cats.map((c) => `${c.clave || c.id} (${c.nombre})`).join(', ')
  if (!t) throw new ErrorReserva('categoria', `Falta la categoría. Las que hay: ${lista()}.`, 400)
  const s = sinAcentos(t)
  let c = /^\d+$/.test(t) ? cats.find((x) => x.id === Number(t)) : null
  c ||= cats.find((x) => x.clave === s) || cats.find((x) => sinAcentos(x.nombre) === s)
  if (!c) {
    const parecidas = cats.filter((x) => sinAcentos(x.nombre).includes(s) || (x.clave && x.clave.includes(s)))
    if (parecidas.length === 1) c = parecidas[0]
  }
  if (!c) throw new ErrorReserva('categoria', `No encuentro la categoría «${t}». Las que hay: ${lista()}.`, 400)
  return c
}

// Comprueba los argumentos con el esquema de la herramienta (tipos, listas y obligatorios). Lo que
// sobra se ignora; los números que llegan como texto se aceptan.
export function validar(esquema, args) {
  const a = args && typeof args === 'object' && !Array.isArray(args) ? args : {}
  const props = esquema.properties || {}
  const r = {}
  for (const [k, def] of Object.entries(props)) {
    let v = a[k]
    if (v === undefined || v === null || v === '') continue
    if (def.type === 'integer' || def.type === 'number') {
      const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.'))
      if (!Number.isFinite(n) || (def.type === 'integer' && !Number.isInteger(n))) throw new ErrorReserva(k, `«${k}» tiene que ser un número.`, 400)
      if (def.minimum !== undefined && n < def.minimum) throw new ErrorReserva(k, `«${k}» tiene que ser ${def.minimum} o más.`, 400)
      if (def.maximum !== undefined && n > def.maximum) throw new ErrorReserva(k, `«${k}» tiene que ser ${def.maximum} o menos.`, 400)
      v = n
    } else if (def.type === 'string') {
      if (typeof v !== 'string' && typeof v !== 'number') throw new ErrorReserva(k, `«${k}» tiene que ser un texto.`, 400)
      v = String(v).trim()
      if (def.maxLength && v.length > def.maxLength) throw new ErrorReserva(k, `«${k}» es demasiado largo (máximo ${def.maxLength}).`, 400)
      if (def.pattern && !new RegExp(def.pattern).test(v)) throw new ErrorReserva(k, `«${k}» no tiene el formato que toca${def.description ? ` (${def.description})` : ''}.`, 400)
    } else if (def.type === 'boolean') {
      if (typeof v !== 'boolean') v = v === 'true' ? true : v === 'false' ? false : (() => { throw new ErrorReserva(k, `«${k}» tiene que ser true o false.`, 400) })()
    }
    if (def.enum && !def.enum.includes(v)) throw new ErrorReserva(k, `«${k}» tiene que ser uno de: ${def.enum.join(', ')}.`, 400)
    r[k] = v
  }
  for (const k of esquema.required || []) {
    if (r[k] === undefined) throw new ErrorReserva(k, `Falta «${k}».`, 400)
  }
  return r
}

// ---------- Registro de lo que hace cada clave ----------

async function apuntarAccion(ctx, { herramienta, objeto, objetoId, version = null, resumen }) {
  const { rows } = await query(
    `INSERT INTO acciones_agente (clave_id, persona_id, herramienta, objeto, objeto_id, version, resumen)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [ctx.clave.id, ctx.persona.id, herramienta, objeto, objetoId, version, String(resumen).slice(0, 300)]
  )
  return rows[0].id
}

// ---------- Esquemas que se repiten ----------

const S = {
  fecha: (d) => ({ type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: d }),
  hora: (d) => ({ type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$', description: d }),
  periodo: { type: 'string', pattern: '^\\d{4}(-\\d{2}|-T[1-4])?$', description: "Mes 'AAAA-MM', trimestre 'AAAA-T1'…'AAAA-T4' o año 'AAAA'. Si no se pone, el mes en curso." },
  euros: (d) => ({ type: 'number', minimum: 0.01, maximum: 1000000, description: d }),
  texto: (max, d) => ({ type: 'string', maxLength: max, description: d }),
  enlace: { type: 'string', maxLength: 500, pattern: '^https://', description: 'Enlace a la factura o al justificante (Drive…), que empiece por https://' },
}
const LEER = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
const APUNTAR = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false }

// ---------- Herramientas ----------

export const HERRAMIENTAS = [
  {
    name: 'resumen_cuentas',
    title: 'Cómo van las cuentas',
    description: 'Ingresos, gastos, beneficio e IVA de un mes, trimestre o año, como en Finanzas del panel (criterio de caja: cuenta el día del cobro o del pago). Los ingresos y el beneficio van sin IVA; los gastos cuentan lo que cuestan de verdad (sin el IVA que se descuenta). El IVA es orientativo. Incluye lo que queda por cobrar ahora.',
    inputSchema: { type: 'object', properties: { periodo: S.periodo }, additionalProperties: false },
    annotations: LEER,
    async run({ periodo }, ctx) {
      const p = periodoArg(periodo, ctx.hoy)
      const r = await F.resumenFinanzas(p, { ahora: ctx.ahora })
      const c = r.cifras
      const notas = []
      if (r.recorte?.sinDatos) notas.push(`Las cuentas del panel empiezan en ${textoMes(r.ajustes.desde)}: este periodo no tiene datos.`)
      else if (r.recorte?.recortado) notas.push(`Las cuentas del panel empiezan en ${textoMes(r.ajustes.desde)}: solo cuenta desde ahí.`)
      if (r.faltaCalendly?.length) notas.push(`Falta apuntar lo de Calendly de: ${r.faltaCalendly.map((m) => textoMes(m)).join(', ')} (Ajustes → Calendly).`)
      return limpio({
        periodo: p.clave,
        texto: p.textoSelector,
        ingresos: { sin_iva_eur: eur(c.facturacion.baseCent), iva_eur: eur(c.facturacion.ivaCent), con_iva_eur: eur(c.facturacion.totalCent) },
        gastos: { coste_eur: eur(c.gastos.costeCent), con_iva_eur: eur(c.gastos.conIvaCent), apuntes: c.gastos.n },
        beneficio_eur: eur(c.beneficioCent),
        de_cada_100_euros_queda: c.deCada100 ?? null,
        iva_orientativo: { cobrado_eur: eur(c.iva.repercutidoCent), descontable_de_gastos_eur: eur(c.iva.soportadoCent), diferencia_eur: eur(c.iva.netoCent) },
        ingresos_por_tipo: r.porFuente.map((f) => ({ tipo: f.texto, cobros: f.n, sin_iva_eur: eur(f.baseCent), con_iva_eur: eur(f.totalCent) })),
        devoluciones: r.devoluciones.n ? { n: r.devoluciones.n, con_iva_eur: eur(r.devoluciones.totalCent) } : null,
        gastos_por_grupo: r.porGrupo.filter((g) => g.n > 0).map((g) => ({
          grupo: g.texto, coste_eur: eur(g.costeCent), apuntes: g.n,
          categorias: g.categorias.map((x) => ({ categoria: x.nombre, coste_eur: eur(x.costeCent), apuntes: x.n })),
        })),
        sin_cobrar_ahora: {
          cuotas: { n: r.sinCobrar.cuotas.n, eur: eur(r.sinCobrar.cuotas.totalCent) },
          reservas: { n: r.sinCobrar.reservas.n, eur: eur(r.sinCobrar.reservas.totalCent) },
        },
        notas: notas.length ? notas : null,
      })
    },
  },
  {
    name: 'ver_movimientos',
    title: 'Movimientos',
    description: 'Lo que ha entrado y salido en un periodo (cobros, devoluciones y gastos), como en Movimientos del panel. Importes con IVA. Se puede filtrar por entra/sale y buscar por texto o importe.',
    inputSchema: {
      type: 'object',
      properties: {
        periodo: S.periodo,
        tipo: { type: 'string', enum: ['todos', 'entra', 'sale', 'fijos'], description: 'todos (por defecto), entra (cobros y devoluciones), sale (gastos) o fijos (gastos fijos)' },
        buscar: S.texto(80, 'Texto o importe que buscar (concepto, cliente, proveedor…)'),
        limite: { type: 'integer', minimum: 1, maximum: 300, description: 'Cuántos como mucho (por defecto 100)' },
      },
      additionalProperties: false,
    },
    annotations: LEER,
    async run({ periodo, tipo = 'todos', buscar = '', limite = 100 }, ctx) {
      const p = periodoArg(periodo, ctx.hoy)
      const r = await listarMovimientos(p, { ahora: ctx.ahora })
      const lista = filtrar(r.movimientos, { q: buscar, tipo })
      const t = totalesDe(lista)
      return {
        periodo: p.clave,
        texto: p.textoSelector,
        totales: { apuntes: t.n, entra_eur: eur(t.entraCent), sale_eur: eur(t.saleCent), diferencia_eur: eur(t.diferenciaCent) },
        mostrados: Math.min(lista.length, limite),
        movimientos: lista.slice(0, limite).map((m) => limpio({
          fecha: m.fecha, tipo: m.tipo, concepto: m.concepto, quien: m.quien, categoria: m.categoria?.nombre, metodo: m.metodo,
          total_eur: eur(m.totalCent), iva_eur: m.ivaCent ? eur(m.ivaCent) : null, fijo: m.fijo ? true : null, anulado: m.anulado ? true : null,
        })),
      }
    },
  },
  {
    name: 'ver_agenda',
    title: 'Agenda',
    description: 'Reservas y horas bloqueadas entre dos días (ambos incluidos; como mucho dos meses). Por defecto, de hoy a dentro de 6 días.',
    inputSchema: {
      type: 'object',
      properties: { desde: S.fecha('Primer día (AAAA-MM-DD). Por defecto, hoy.'), hasta: S.fecha('Último día (AAAA-MM-DD). Por defecto, 6 días después de «desde».') },
      additionalProperties: false,
    },
    annotations: LEER,
    async run({ desde, hasta }, ctx) {
      const d = fechaArg(desde, ctx.hoy, 'desde')
      const h = fechaArg(hasta, sumarDias(d, 6), 'hasta')
      if (h < d) throw new ErrorReserva('hasta', '«hasta» tiene que ser el mismo día que «desde» o después.', 400)
      if (sumarDias(d, 62) < h) throw new ErrorReserva('hasta', 'Como mucho dos meses de una vez.', 400)
      const ini = madridAInstante(d, '00:00')
      const fin = madridAInstante(sumarDias(h, 1), '00:00')
      const [rs, bl] = await Promise.all([listarReservas({ desde: ini, hasta: fin }), listarBloqueos({ desde: ini })])
      return {
        desde: d,
        hasta: h,
        reservas: rs.map((r) => limpio({
          codigo: r.codigo, dia: fechaMadrid(r.inicio), de: horaMadrid(r.inicio), a: horaMadrid(r.fin), estado: r.estado, pago: r.pagoEstado,
          cliente: `${r.nombre || ''} ${r.apellidos || ''}`.trim(), actividad: r.actividad, origen: r.origen, precio_eur: eur(r.precioCent),
          enlace: `${ctx.base}/admin/reserva/${r.id}`,
        })),
        bloqueos: bl.filter((b) => b.inicio < fin).map((b) => limpio({
          desde: `${fechaMadrid(b.inicio)} ${horaMadrid(b.inicio)}`, hasta: `${fechaMadrid(b.fin)} ${horaMadrid(b.fin)}`, motivo: b.motivo,
        })),
      }
    },
  },
  {
    name: 'ver_huecos_libres',
    title: 'Huecos libres',
    description: 'Horas a las que se puede empezar una reserva de N horas un día, y su precio: lo mismo que ve un cliente en la web (con la antelación mínima de la web).',
    inputSchema: {
      type: 'object',
      properties: { fecha: S.fecha('Día (AAAA-MM-DD)'), horas: { type: 'integer', minimum: 1, maximum: 14, description: 'Cuántas horas (por defecto 2)' } },
      required: ['fecha'],
      additionalProperties: false,
    },
    annotations: LEER,
    async run({ fecha, horas = 2 }, ctx) {
      const f = fechaArg(fecha)
      const r = await consultarHoras({ fecha: f, horas, ahora: ctx.ahora })
      return limpio({
        fecha: f, horas, tipo_de_dia: r.tipoDia, precio_eur: eur(r.precioCent), horas_de_inicio_libres: r.horas,
        nota: r.precioCent == null ? `Ese día no se reservan ${horas} horas seguidas desde la web.` : null,
      })
    },
  },
  {
    name: 'ver_pendientes',
    title: 'Pendiente de cobrar',
    description: 'Cuotas de suscripción pendientes (las empezadas y las del próximo mes, con su cuota_id para marcarlas pagadas) y reservas ya pasadas sin cobrar.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: LEER,
    async run(_a, ctx) {
      const cuotas = await cuotasPendientes(ctx.hoy)
      const { rows } = await query(
        `SELECT id, codigo, nombre, apellidos, inicio, precio_cent FROM reservas
          WHERE estado = 'confirmada' AND pago_estado = 'pendiente' AND precio_cent > 0 AND fin < now() AND origen <> 'calendly' ORDER BY inicio`
      )
      return {
        cuotas: cuotas.map((c) => limpio({
          cuota_id: c.id, miembro: c.nombre, plan: c.plan, periodo: c.periodo, empieza: c.desde, importe_eur: eur(c.importeCent),
          ya_empezada: c.desde <= ctx.hoy, cobro_automatico: c.cobroEstado || null,
        })),
        reservas_sin_cobrar: rows.map((r) => ({
          codigo: r.codigo, dia: fechaMadrid(new Date(r.inicio)), cliente: `${r.nombre || ''} ${r.apellidos || ''}`.trim(), importe_eur: eur(r.precio_cent),
          enlace: `${ctx.base}/admin/reserva/${r.id}`,
        })),
        nota: 'Una cuota se apunta como pagada con marcar_cuota_pagada. Las reservas sin cobrar se marcan desde su ficha en el panel.',
      }
    },
  },
  {
    name: 'datos_para_apuntar',
    title: 'Categorías y gastos fijos',
    description: 'Lo que hace falta para apuntar bien: categorías de gasto (con su factura, IVA y retención habituales), gastos fijos que ya hay, formas de pago y desde qué mes se llevan las cuentas. Míralo antes de apuntar un gasto o crear un gasto fijo.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: LEER,
    async run(_a, ctx) {
      const [cats, fijos, aj] = await Promise.all([F.listarCategorias(), F.listarGastosFijos({ hoy: ctx.hoy }), F.ajustesFinanzas(undefined, { hoy: ctx.hoy })])
      return {
        hoy: ctx.hoy,
        cuentas_desde: aj.desde,
        fechas: `Se puede apuntar del 1 de ${textoMes(aj.desde)} a hoy; nada con fecha futura.`,
        categorias_de_gasto: cats.map((c) => limpio({
          categoria: c.clave || String(c.id), nombre: c.nombre, grupo: GRUPO[c.grupo], factura_habitual: c.tipoFactura,
          iva_pct: c.ivaPct, retencion_pct: c.retencionPct || null, ayuda: c.ayuda,
        })),
        gastos_fijos: fijos.activos.map((f) => limpio({
          id: f.id, concepto: f.concepto, categoria: f.categoria, importe_eur: eur(f.importeActualCent), importe_es: f.importeEs === 'base' ? 'sin IVA' : 'lo pagado',
          dia: f.dia, cada_meses: f.cadaMeses, desde_mes: f.desdeMes?.slice(0, 7), hasta_mes: f.hastaMes?.slice(0, 7), meses_apuntados: f.mesesApuntados,
        })),
        tipos_de_factura: Object.fromEntries(TIPOS_FACTURA),
        formas_de_pago_de_gastos: Object.fromEntries(METODOS_GASTO),
        formas_de_cobro: Object.fromEntries(METODOS_INGRESO),
        formas_de_pago_de_cuotas: Object.fromEntries(METODOS_CUOTA),
        tipos_de_ingreso: Object.fromEntries(TIPOS_INGRESO),
      }
    },
  },
  {
    name: 'ver_lo_apuntado_por_agentes',
    title: 'Lo apuntado con tus claves',
    description: 'Lo último que se ha apuntado con las claves de esta persona (Claude, Grok…), con su accion_id para deshacerlo.',
    inputSchema: { type: 'object', properties: { limite: { type: 'integer', minimum: 1, maximum: 100, description: 'Cuántas (por defecto 20)' } }, additionalProperties: false },
    annotations: LEER,
    async run({ limite = 20 }, ctx) {
      const lista = await listarAcciones({ ...ctx.persona, puedeDarAcceso: false }, { limite })
      return {
        acciones: lista.map((a) => limpio({
          accion_id: a.id, cuando: `${fechaMadrid(new Date(a.creadaEn))} ${horaMadrid(new Date(a.creadaEn))}`, clave: a.clave, herramienta: a.herramienta,
          que: a.resumen, deshecha: a.deshechaEn ? true : null,
        })),
      }
    },
  },

  // ----- Apuntar -----
  {
    name: 'apuntar_gasto',
    title: 'Apuntar un gasto',
    description: 'Apunta un gasto pagado (no fijo) en Movimientos. Si no se dice, la factura, el IVA y la retención son los habituales de la categoría (ver datos_para_apuntar). Antes de apuntarlo, confirma con la persona importe, fecha y categoría.',
    inputSchema: {
      type: 'object',
      properties: {
        importe: S.euros('Lo que se pagó, en euros y con IVA (p. ej. 32.5)'),
        categoria: S.texto(60, "Categoría: su clave (p. ej. 'aquaservice', 'luz', 'material') o su nombre"),
        fecha: S.fecha('Día del pago o de la factura (AAAA-MM-DD). Por defecto, hoy.'),
        concepto: S.texto(120, 'Qué es (por defecto, el nombre de la categoría)'),
        proveedor: S.texto(80, 'A quién se pagó'),
        num_factura: S.texto(60, 'Número de la factura'),
        tipo_factura: { type: 'string', enum: ids(TIPOS_FACTURA), description: 'nif = factura con el NIF del estudio (el IVA se descuenta), ticket = sin NIF, sin_iva, extranjero = empresa de fuera de España' },
        iva_pct: { type: 'integer', enum: [21, 10, 4], description: 'IVA de la factura (solo nif o ticket)' },
        iva_eur: { type: 'number', minimum: 0, description: 'IVA exacto que pone la factura, en euros, si mezcla tipos de IVA (en vez de iva_pct)' },
        retencion_pct: { type: 'integer', enum: [0, 7, 15, 19], description: 'Retención: 19 alquiler, 15 o 7 profesional; 0 ninguna' },
        metodo_pago: { type: 'string', enum: ids(METODOS_GASTO) },
        enlace: S.enlace,
        nota: S.texto(500, 'Nota'),
      },
      required: ['importe', 'categoria'],
      additionalProperties: false,
    },
    annotations: APUNTAR,
    escribe: true,
    async run(a, ctx) {
      const cat = await categoriaArg(a.categoria)
      const tipoFactura = a.tipo_factura || cat.tipoFactura
      const conIva = ['nif', 'ticket'].includes(tipoFactura)
      const aMano = conIva && a.iva_eur !== undefined
      const r = await F.crearGasto({
        fecha: fechaArg(a.fecha, ctx.hoy), categoriaId: cat.id, concepto: a.concepto, proveedor: a.proveedor, numFactura: a.num_factura, tipoFactura,
        ivaPct: conIva ? (aMano ? 'mano' : a.iva_pct ?? cat.ivaPct ?? 21) : null, iva: aMano ? leerImporte(a.iva_eur) : undefined,
        importe: importeArg(a.importe), importeEs: 'pagado', retencionPct: a.retencion_pct ?? cat.retencionPct ?? 0,
        metodoPago: a.metodo_pago || null, enlace: a.enlace || null, nota: a.nota || null,
      }, { hoy: ctx.hoy })
      const { gasto: g } = await F.fichaGasto(r.id, { hoy: ctx.hoy })
      const resumen = `Gasto de ${euros(g.totalCent)} · ${g.concepto === g.categoria ? g.concepto : `${g.concepto} · ${g.categoria}`} · ${dia(g.fecha)}`
      const accion = await apuntarAccion(ctx, { herramienta: 'apuntar_gasto', objeto: 'gasto', objetoId: g.id, version: g.version, resumen })
      return {
        mensaje: `Apuntado. ${resumen}.`,
        accion_id: accion,
        gasto: limpio({
          fecha: g.fecha, categoria: g.categoria, concepto: g.concepto, proveedor: g.proveedor, factura: TIPOS_FACTURA_CORTO[g.tipoFactura],
          total_eur: eur(g.totalCent), base_eur: eur(g.baseCent), iva_eur: eur(g.ivaCent), retencion_eur: g.retencionCent ? eur(g.retencionCent) : null,
          metodo: TEXTO_GASTO[g.metodoPago] || null,
        }),
        enlace: `${ctx.base}/admin/movimientos?p=${g.fecha.slice(0, 7)}`,
      }
    },
  },
  {
    name: 'crear_gasto_fijo',
    title: 'Crear un gasto fijo',
    description: 'Crea un gasto que se repite (alquiler, alarma, internet…) y apunta solo cada mes. Si desde_mes ya ha pasado, apunta también los meses que van hasta hoy. Mira antes datos_para_apuntar por si ya existe. Confirma con la persona importe, día y desde qué mes.',
    inputSchema: {
      type: 'object',
      properties: {
        concepto: S.texto(120, 'Qué es (p. ej. Alquiler del local)'),
        categoria: S.texto(60, "Categoría: su clave (p. ej. 'alquiler', 'alarma', 'internet') o su nombre"),
        importe: S.euros('Importe de cada vez, en euros (lo pagado, con IVA, salvo importe_sin_iva)'),
        importe_sin_iva: { type: 'boolean', description: 'true si el importe es sin IVA (base)' },
        dia: { type: 'integer', minimum: 1, maximum: 31, description: 'Día del mes en que se paga' },
        desde_mes: { type: 'string', pattern: '^\\d{4}-\\d{2}$', description: "Primer mes que se paga ('AAAA-MM'). Por defecto, el mes en curso." },
        cada_meses: { type: 'integer', enum: [1, 2, 3, 6, 12], description: 'Cada cuántos meses (por defecto 1)' },
        proveedor: S.texto(80, 'A quién se paga'),
        tipo_factura: { type: 'string', enum: ids(TIPOS_FACTURA) },
        iva_pct: { type: 'integer', enum: [21, 10, 4] },
        retencion_pct: { type: 'integer', enum: [0, 7, 15, 19] },
        metodo_pago: { type: 'string', enum: ids(METODOS_GASTO) },
        nota: S.texto(500, 'Nota'),
      },
      required: ['concepto', 'categoria', 'importe', 'dia'],
      additionalProperties: false,
    },
    annotations: APUNTAR,
    escribe: true,
    async run(a, ctx) {
      const cat = await categoriaArg(a.categoria)
      const tipoFactura = a.tipo_factura || cat.tipoFactura
      const conIva = ['nif', 'ticket'].includes(tipoFactura)
      const desdeMes = a.desde_mes || ctx.hoy.slice(0, 7)
      const importe = importeArg(a.importe)
      const r = await F.crearGastoFijo({
        concepto: a.concepto, categoriaId: cat.id, proveedor: a.proveedor, tipoFactura, ivaPct: conIva ? a.iva_pct ?? cat.ivaPct ?? 21 : null,
        retencionPct: a.retencion_pct ?? cat.retencionPct ?? 0, metodoPago: a.metodo_pago || null, dia: a.dia, nota: a.nota || null,
        cadaMeses: a.cada_meses ?? 1, importeEs: a.importe_sin_iva ? 'base' : 'pagado', desdeMes, importe,
      }, { hoy: ctx.hoy })
      const { rows } = await query('SELECT version FROM gastos_fijos WHERE id = $1', [r.id])
      const resumen = `Gasto fijo «${r.concepto}»: ${euros(importe)}${a.importe_sin_iva ? ' + IVA' : ''} el día ${a.dia}, desde ${textoMes(desdeMes)}`
      const accion = await apuntarAccion(ctx, { herramienta: 'crear_gasto_fijo', objeto: 'gasto_fijo', objetoId: r.id, version: rows[0]?.version ?? null, resumen })
      return {
        mensaje: `Creado. ${resumen}. Meses ya apuntados: ${r.mesesApuntados ?? 0}.`,
        accion_id: accion,
        meses_apuntados: r.mesesApuntados ?? 0,
        enlace: `${ctx.base}/admin/movimientos?p=${ctx.hoy.slice(0, 7)}`,
      }
    },
  },
  {
    name: 'apuntar_ingreso',
    title: 'Apuntar otro ingreso',
    description: 'Apunta un cobro (o una devolución ya hecha) que el panel no ha registrado solo: fondos o equipo del día cobrados aparte (extras), una factura hecha a mano AR-M (factura_manual) u otro ingreso (otro). Solo lo apunta: no cobra ni devuelve nada. Las reservas y cuotas cobradas por la web ya cuentan solas. Confirma con la persona importe, fecha y qué es.',
    inputSchema: {
      type: 'object',
      properties: {
        tipo: { type: 'string', enum: ids(TIPOS_INGRESO), description: 'extras = fondos o equipo del día, factura_manual = factura AR-M, otro' },
        importe: S.euros('Importe cobrado, en euros y con IVA'),
        concepto: S.texto(160, 'Qué es'),
        fecha: S.fecha('Día del cobro (AAAA-MM-DD). Por defecto, hoy.'),
        sentido: { type: 'string', enum: ['cobro', 'devolucion'], description: 'cobro (por defecto) o devolucion (dinero que ya se ha devuelto)' },
        iva_pct: { type: 'integer', enum: [21, 10, 4, 0], description: 'IVA incluido en el importe (por defecto 21)' },
        iva_eur: { type: 'number', minimum: 0, description: 'IVA exacto en euros, si no es un tipo único (en vez de iva_pct)' },
        factura: S.texto(40, 'Número de la factura hecha a mano (obligatorio en factura_manual, p. ej. AR-M-2026-002)'),
        cliente_nombre: S.texto(120, 'Cliente de la factura hecha a mano'),
        cliente_nif: S.texto(20, 'NIF del cliente de la factura hecha a mano'),
        reserva: S.texto(20, 'Código de la reserva a la que va (p. ej. AR-XXXXXX)'),
        metodo_pago: { type: 'string', enum: ids(METODOS_INGRESO) },
        enlace: S.enlace,
        nota: S.texto(500, 'Nota'),
      },
      required: ['tipo', 'importe', 'concepto'],
      additionalProperties: false,
    },
    annotations: APUNTAR,
    escribe: true,
    async run(a, ctx) {
      let reservaId = null
      if (a.reserva) {
        const { rows } = await query('SELECT id FROM reservas WHERE upper(codigo) = upper($1)', [a.reserva])
        if (!rows[0]) throw new ErrorReserva('reserva', `No encuentro la reserva ${a.reserva}.`, 404)
        reservaId = rows[0].id
      }
      const aMano = a.iva_eur !== undefined
      const sentido = a.sentido || 'cobro'
      const r = await F.crearIngresoManual({
        tipo: a.tipo, sentido, fecha: fechaArg(a.fecha, ctx.hoy), concepto: a.concepto, importe: importeArg(a.importe),
        ivaPct: aMano ? 'mano' : a.iva_pct ?? 21, iva: aMano ? leerImporte(a.iva_eur) : undefined, reservaId, facturaRef: a.factura,
        clienteNombre: a.cliente_nombre, clienteNif: a.cliente_nif, metodoPago: a.metodo_pago || null, enlace: a.enlace || null, nota: a.nota || null,
      }, { hoy: ctx.hoy })
      const i = await F.fichaIngreso(r.id)
      const resumen = `${sentido === 'devolucion' ? 'Devolución' : 'Cobro'} de ${euros(i.totalCent)} · ${i.concepto}${i.facturaRef ? ` (${i.facturaRef})` : ''} · ${dia(i.fecha)}`
      const accion = await apuntarAccion(ctx, { herramienta: 'apuntar_ingreso', objeto: 'ingreso', objetoId: i.id, version: i.version, resumen })
      return {
        mensaje: `Apuntado. ${resumen}.`,
        accion_id: accion,
        ingreso: limpio({ fecha: i.fecha, concepto: i.concepto, total_eur: eur(i.totalCent), iva_eur: eur(i.ivaCent), metodo: TEXTO_INGRESO[i.metodoPago] || null }),
        enlace: `${ctx.base}/admin/movimientos?p=${i.fecha.slice(0, 7)}`,
      }
    },
  },
  {
    name: 'bloquear_horas',
    title: 'Bloquear horas',
    description: 'Cierra unas horas para que nadie pueda reservarlas (grabaciones propias, mantenimiento, vacaciones…). Si hay reservas en esas horas, no lo hace y dice cuáles. Confirma con la persona día y horas.',
    inputSchema: {
      type: 'object',
      properties: {
        fecha: S.fecha('Día (AAAA-MM-DD)'),
        desde: S.hora("Hora de inicio ('HH:MM')"),
        hasta: S.hora("Hora del final ('HH:MM')"),
        hasta_el_dia: S.fecha('Último día, si son varios días seguidos (AAAA-MM-DD)'),
        motivo: S.texto(200, 'Por qué (lo ve el equipo, no los clientes)'),
      },
      required: ['fecha', 'desde', 'hasta'],
      additionalProperties: false,
    },
    annotations: APUNTAR,
    escribe: true,
    async run(a, ctx) {
      const b = await crearBloqueo({ fecha: a.fecha, desde: a.desde, hasta: a.hasta, fechaFin: a.hasta_el_dia || null, motivo: a.motivo || '' })
      const ini = new Date(b.inicio)
      const fin = new Date(b.fin)
      const varios = fechaMadrid(ini) !== fechaMadrid(fin)
      const resumen = `Bloqueo ${varios ? `del ${dia(fechaMadrid(ini))} a las ${horaMadrid(ini)} al ${dia(fechaMadrid(fin))} a las ${horaMadrid(fin)}` : `el ${dia(fechaMadrid(ini))} de ${horaMadrid(ini)} a ${horaMadrid(fin)}`}${b.motivo ? ` · ${b.motivo}` : ''}`
      const accion = await apuntarAccion(ctx, { herramienta: 'bloquear_horas', objeto: 'bloqueo', objetoId: b.id, resumen })
      return { mensaje: `Hecho. ${resumen}.`, accion_id: accion, enlace: `${ctx.base}/admin/ajustes/bloqueos` }
    },
  },
  {
    name: 'marcar_cuota_pagada',
    title: 'Marcar una cuota pagada',
    description: 'Apunta como pagada una cuota de suscripción pendiente (cuota_id de ver_pendientes). Solo lo apunta: no cobra nada y no hace la factura (se hace desde la ficha del miembro). Confirma con la persona quién, qué periodo y cómo pagó.',
    inputSchema: {
      type: 'object',
      properties: {
        cuota_id: { type: 'integer', minimum: 1, description: 'cuota_id de ver_pendientes' },
        metodo: { type: 'string', enum: ids(METODOS_CUOTA), description: 'Cómo pagó' },
        fecha: S.fecha('Día del pago (AAAA-MM-DD). Por defecto, hoy.'),
        referencia: S.texto(200, 'Referencia del pago (concepto de la transferencia, nº de Bizum…)'),
        nota: S.texto(500, 'Nota'),
      },
      required: ['cuota_id', 'metodo'],
      additionalProperties: false,
    },
    annotations: APUNTAR,
    escribe: true,
    async run(a, ctx) {
      const r = await marcarCuotaPagada(a.cuota_id, { metodo: a.metodo, pagadaEn: a.fecha ? fechaArg(a.fecha) : null, referencia: a.referencia || null, nota: a.nota || null })
      const c = r.cuota
      const quien = `${r.suscripcion?.nombre || ''} ${r.suscripcion?.apellidos || ''}`.trim() || 'el miembro'
      const resumen = `Cuota ${c.periodo} de ${quien} pagada: ${euros(c.importeCent)} por ${(TEXTO_CUOTA[a.metodo] || a.metodo).toLowerCase()}`
      const accion = await apuntarAccion(ctx, { herramienta: 'marcar_cuota_pagada', objeto: 'cuota', objetoId: c.id, resumen })
      return {
        mensaje: `Hecho. ${resumen}. La factura no se ha hecho: si toca, hazla desde la ficha del miembro.`,
        accion_id: accion,
        enlace: `${ctx.base}/admin/miembros/${c.suscripcionId}`,
      }
    },
  },
  {
    name: 'deshacer',
    title: 'Deshacer algo apuntado',
    description: 'Deshace algo que se apuntó con las claves de esta persona (accion_id de la respuesta o de ver_lo_apuntado_por_agentes): borra el gasto, el gasto fijo (con sus meses), el ingreso o el bloqueo, o vuelve a poner la cuota como pendiente. Si se ha cambiado desde el panel después, no lo hace. Confirma antes con la persona.',
    inputSchema: {
      type: 'object',
      properties: { accion_id: { type: 'integer', minimum: 1, description: 'accion_id que se quiere deshacer' } },
      required: ['accion_id'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    escribe: true,
    async run({ accion_id: id }, ctx) {
      const { rows } = await query('SELECT * FROM acciones_agente WHERE id = $1 AND persona_id = $2', [id, ctx.persona.id])
      const x = rows[0]
      if (!x) throw new ErrorReserva('no_existe', 'No encuentro esa acción entre las de tus claves.', 404)
      if (x.deshecha_en) return { mensaje: `Ya estaba deshecho: ${x.resumen}.` }
      let yaNoEsta = false
      try {
        if (x.objeto === 'gasto') await F.borrarGasto(x.objeto_id, { version: x.version })
        else if (x.objeto === 'gasto_fijo') await F.borrarGastoFijo(x.objeto_id, { version: x.version })
        else if (x.objeto === 'ingreso') await F.borrarIngresoManual(x.objeto_id, { version: x.version })
        else if (x.objeto === 'cuota') await desmarcarCuota(x.objeto_id)
        else if (x.objeto === 'bloqueo') {
          const { rows: b } = await query('SELECT id FROM bloqueos WHERE id = $1', [x.objeto_id])
          if (b[0]) await borrarBloqueo(x.objeto_id)
          else yaNoEsta = true
        }
      } catch (e) {
        if (e instanceof ErrorReserva && e.codigo === 'no_existe') yaNoEsta = true
        else if (e instanceof ErrorReserva && e.codigo === 'cambiado') {
          throw new ErrorReserva('cambiado', 'Se ha cambiado desde el panel después de apuntarlo: si hay que quitarlo, hazlo desde el panel.', 409)
        } else throw e
      }
      await query('UPDATE acciones_agente SET deshecha_en = now() WHERE id = $1 AND deshecha_en IS NULL', [x.id])
      return { mensaje: yaNoEsta ? `Ya no estaba en el panel (lo han quitado desde allí): ${x.resumen}.` : `Deshecho: ${x.resumen}.` }
    },
  },
]

// Lo que se manda en tools/list
export function definicion(h) {
  return { name: h.name, title: h.title, description: h.description, inputSchema: h.inputSchema, annotations: { title: h.title, ...h.annotations } }
}

// Ejecuta una herramienta y devuelve el resultado de tools/call. Los errores de datos (ErrorReserva)
// vuelven como isError con su texto, para que el asistente lo corrija o se lo diga a la persona.
export async function ejecutarHerramienta(h, args, ctx) {
  try {
    const a = validar(h.inputSchema, args)
    if (h.escribe && !(await dentroDelLimite(`agente:${ctx.clave.id}`, MAX_CAMBIOS_POR_HORA, 60))) {
      throw new ErrorReserva('limite', `Con esta clave ya se han hecho ${MAX_CAMBIOS_POR_HORA} cambios en una hora: espera un poco o hazlo desde el panel.`, 429)
    }
    const r = await h.run(a, ctx)
    if (h.escribe) ctx.cambio = true
    return { content: [{ type: 'text', text: JSON.stringify(r) }], isError: false }
  } catch (e) {
    if (e instanceof ErrorReserva) return { content: [{ type: 'text', text: e.message }], isError: true }
    console.error('[mcp] herramienta', h.name, e)
    return { content: [{ type: 'text', text: 'Algo ha fallado en el panel. Prueba otra vez en un momento; si sigue fallando, hazlo desde el panel.' }], isError: true }
  }
}
