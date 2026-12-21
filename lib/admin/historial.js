// Historial del panel: quién hizo qué, sobre qué y cuándo (Ajustes › Historial).
//
// - Se apunta solo, desde rutaAdmin (lib/admin/api.js): toda acción que cambia algo (POST) deja una
//   línea en historial_panel con la persona que la hizo. Aquí se decide qué línea es a partir de la
//   ruta y de la acción que manda el formulario (describirCambio). Una ruta nueva que no esté en la
//   tabla RUTAS deja igualmente una línea genérica: no se pierde ningún cambio.
// - Lo que hacen los agentes IA (conector /api/mcp) ya se apunta en acciones_agente: no se copia,
//   se junta al leer (listarHistorial), con el nombre de la clave como autor.
// - Apuntar nunca rompe la acción: apuntarHistorial se traga sus propios errores.
// - Solo lleva lo que el panel ya enseña: tipo, número del registro y una frase. Sin notas, correos
//   ni teléfonos.

import { query } from '../db/index.js'

export const TIPOS = {
  reserva: 'Reservas',
  miembro: 'Miembros',
  cuota: 'Cuotas',
  gasto: 'Gastos',
  gasto_fijo: 'Gastos fijos',
  ingreso: 'Ingresos',
  categoria: 'Categorías',
  calendly: 'Calendly',
  bloqueo: 'Bloqueos',
  festivo: 'Festivos',
  google: 'Google Calendar',
  ajustes: 'Ajustes de Finanzas',
  cliente: 'Clientes',
  persona: 'Personas con acceso',
  agente: 'Claves de agentes IA',
  otro: 'Otros',
}

// Para «Reserva 12», «Gasto 3»…
const TIPOS_UNO = {
  reserva: 'Reserva', miembro: 'Miembro', cuota: 'Cuota', gasto: 'Gasto', gasto_fijo: 'Gasto fijo', ingreso: 'Ingreso', categoria: 'Categoría',
  calendly: 'Calendly', bloqueo: 'Bloqueo', festivo: 'Festivo', google: 'Google Calendar', ajustes: 'Ajustes de Finanzas', cliente: 'Cliente',
  persona: 'Persona con acceso', agente: 'Clave de agente IA', otro: 'Otro',
}

const POR_PAGINA = 30
const MAX_POR_PAGINA = 100

const idDe = (c) => (c.query.id === undefined || c.query.id === null ? null : String(c.query.id))
const idDelCuerpo = (c) => (c.body.id === undefined || c.body.id === null ? null : String(c.body.id))
const idDeLaRespuesta = (c) => (c.resp && c.resp.id !== undefined && c.resp.id !== null ? String(c.resp.id) : null)

// Cada ruta de /api/admin: tipo, de dónde sale el número del registro y la frase de cada acción.
// acciones[x] = null -> esa acción no cambia nada (no se apunta). defecto: sin «accion» en el cuerpo.
const RUTAS = [
  { re: /^reservas\/nueva$/, tipo: 'reserva', ref: idDeLaRespuesta, accion: 'crear', defecto: 'Reserva creada a mano' },
  {
    re: /^reservas\/[^/]+$/, tipo: 'reserva', ref: idDe,
    acciones: {
      pagada: 'Reserva marcada como pagada', cancelar: 'Reserva cancelada', mover: 'Reserva movida de hora', reactivar: 'Reserva reactivada',
      notas: 'Notas de la reserva cambiadas', factura: 'Factura de la reserva emitida o enviada',
    },
  },
  { re: /^suscripciones\/nueva$/, tipo: 'miembro', ref: idDeLaRespuesta, accion: 'crear', defecto: 'Miembro dado de alta' },
  {
    re: /^suscripciones\/[^/]+$/, tipo: 'miembro', ref: idDe,
    acciones: {
      comprobar: null,
      reservar: 'Sesión reservada a un miembro', editar: 'Datos del miembro editados', condiciones: 'Condiciones del plan cambiadas',
      baja: 'Miembro dado de baja', deshacer_baja: 'Baja del miembro deshecha', cobro_auto: 'Cobro automático cambiado',
      cobro_externo_cancelado: 'Cobro externo marcado como cancelado', fianza: 'Fianza resuelta', enviar_acceso: 'Acceso al área enviado al miembro',
      cerrar_sesiones: 'Sesiones del miembro cerradas', notas: 'Notas del miembro cambiadas', borrar: 'Suscripción borrada',
    },
  },
  { re: /^contratos\/[^/]+$/, tipo: 'miembro', ref: idDe, accion: 'enviar', defecto: 'Enlace del contrato enviado al miembro' },
  {
    re: /^cuotas\/[^/]+$/, tipo: 'cuota', ref: idDe,
    acciones: {
      pagada: 'Cuota marcada como pagada', desmarcar: 'Cuota vuelta a pendiente', editar: 'Cuota editada', anular: 'Cuota anulada',
      devolver: 'Cuota devuelta', factura: 'Factura de la cuota emitida o enviada', cobrar_ahora: 'Cobro de la cuota lanzado',
      no_cobrado: 'Cuota marcada como no cobrada', enlace_pago: 'Enlace de pago de la cuota enviado',
    },
  },
  { re: /^finanzas\/gastos\/nuevo$/, tipo: 'gasto', ref: idDeLaRespuesta, accion: 'crear', defecto: 'Gasto apuntado' },
  {
    re: /^finanzas\/gastos\/[^/]+$/, tipo: 'gasto', ref: idDe,
    acciones: {
      editar: 'Gasto editado', borrar: 'Gasto borrado', anular_mes: 'Mes de un gasto fijo anulado', recuperar_mes: 'Mes de un gasto fijo recuperado',
      como_el_fijo: 'Gasto igualado al gasto fijo',
    },
  },
  { re: /^finanzas\/ingresos\/nuevo$/, tipo: 'ingreso', ref: idDeLaRespuesta, accion: 'crear', defecto: 'Ingreso apuntado' },
  { re: /^finanzas\/ingresos\/[^/]+$/, tipo: 'ingreso', ref: idDe, acciones: { editar: 'Ingreso editado', borrar: 'Ingreso borrado' } },
  { re: /^finanzas\/fijos\/nuevo$/, tipo: 'gasto_fijo', ref: idDeLaRespuesta, accion: 'crear', defecto: 'Gasto fijo creado' },
  {
    re: /^finanzas\/fijos\/[^/]+$/, tipo: 'gasto_fijo', ref: idDe,
    acciones: {
      editar: 'Gasto fijo editado', importe: 'Importe del gasto fijo cambiado', quitar_cambio: 'Cambio de importe del gasto fijo quitado',
      terminar: 'Gasto fijo terminado', quitar_final: 'Final del gasto fijo quitado', borrar: 'Gasto fijo borrado',
    },
  },
  {
    re: /^finanzas\/categorias$/, tipo: 'categoria', ref: idDelCuerpo,
    acciones: { crear: 'Categoría creada', editar: 'Categoría editada', ocultar: 'Categoría ocultada', mostrar: 'Categoría mostrada' },
  },
  { re: /^finanzas\/calendly$/, tipo: 'calendly', ref: (c) => c.body.mes || null, acciones: { borrar: 'Mes de Calendly borrado' }, defecto: 'Mes de Calendly guardado' },
  { re: /^finanzas\/ajustes$/, tipo: 'ajustes', ref: () => null, defecto: 'Ajustes de Finanzas guardados' },
  { re: /^finanzas\/avisos$/, omitir: true },
  { re: /^calendly\/importar$/, tipo: 'calendly', ref: () => null, omitirSi: (c) => !c.body.confirmar, defecto: 'Reservas importadas desde el CSV de Calendly' },
  { re: /^clientes\/notas$/, tipo: 'cliente', ref: () => null, defecto: 'Notas de un cliente cambiadas' },
  { re: /^bloqueos$/, tipo: 'bloqueo', ref: idDelCuerpo, accion: 'crear', acciones: { borrar: 'Bloqueo borrado' }, defecto: 'Bloqueo creado' },
  { re: /^festivos$/, tipo: 'festivo', ref: (c) => c.body.fecha || null, accion: 'crear', acciones: { borrar: 'Festivo borrado' }, defecto: 'Festivo añadido' },
  {
    re: /^google(\/.*)?$/, tipo: 'google', ref: () => null,
    acciones: { calendario: 'Calendario de Google elegido', desconectar: 'Google Calendar desconectado', sincronizar: 'Reservas sincronizadas con Google Calendar' },
  },
  {
    re: /^personas$/, tipo: 'persona', ref: idDelCuerpo,
    acciones: {
      dar_acceso: 'Acceso dado a una persona', reenviar: 'Invitación reenviada', cerrar_sesiones: 'Sesiones de una persona cerradas',
      quitar: 'Acceso quitado a una persona', cambiar_permiso: 'Permiso de dar acceso cambiado', volver: 'Acceso vuelto a dar',
    },
  },
  { re: /^agentes$/, tipo: 'agente', ref: idDelCuerpo, acciones: { crear: 'Clave de agente IA creada', quitar: 'Clave de agente IA quitada' } },
]

// Lo que cambia la acción de una petición: { accion, tipo, ref, resumen } o null si no hay nada que apuntar.
// c = { ruta: 'reservas/12', query, body, resp }
export function describirCambio(c) {
  const ruta = String(c.ruta || '').replace(/^\/+|\/+$/g, '')
  const contexto = { query: c.query || {}, body: c.body && typeof c.body === 'object' ? c.body : {}, resp: c.resp }
  const r = RUTAS.find((x) => x.re.test(ruta))
  if (!r) {
    const accion = textoCorto(contexto.body.accion, 40) || 'cambiar'
    return { accion, tipo: 'otro', ref: null, resumen: `Cambio en «${ruta || 'panel'}»` }
  }
  if (r.omitir || (r.omitirSi && r.omitirSi(contexto))) return null
  const pedida = typeof contexto.body.accion === 'string' ? contexto.body.accion : null
  let resumen
  let accion
  if (r.acciones && pedida && Object.prototype.hasOwnProperty.call(r.acciones, pedida)) {
    if (r.acciones[pedida] === null) return null
    resumen = r.acciones[pedida]
    accion = pedida
  } else if (r.acciones && pedida && !r.defecto) {
    resumen = `${TIPOS[r.tipo] || r.tipo} · ${textoCorto(pedida, 40)}`
    accion = textoCorto(pedida, 40)
  } else {
    resumen = r.defecto || `${TIPOS[r.tipo] || r.tipo} · cambio`
    accion = r.accion || (pedida ? textoCorto(pedida, 40) : 'guardar')
  }
  const ref = r.ref ? r.ref(contexto) : null
  return { accion, tipo: r.tipo, ref: ref === null || ref === undefined ? null : textoCorto(ref, 60), resumen }
}

function textoCorto(v, max) {
  if (v === null || v === undefined) return null
  const t = String(v).replace(/\s+/g, ' ').trim()
  return t ? t.slice(0, max) : null
}

// Apunta una línea. NUNCA lanza: un fallo aquí no puede estropear lo que ya se ha hecho.
export async function apuntarHistorial({ personaId = null, agente = null, accion, tipo, ref = null, resumen }, q = query) {
  try {
    const id = Number.isInteger(personaId) && personaId > 0 ? personaId : null
    await q(
      'INSERT INTO historial_panel (persona_id, agente, accion, tipo, ref, resumen) VALUES ($1, $2, $3, $4, $5, $6)',
      [id, textoCorto(agente, 40), textoCorto(accion, 40) || 'cambiar', textoCorto(tipo, 40) || 'otro', textoCorto(ref, 60), (textoCorto(resumen, 300) || 'Cambio en el panel')]
    )
    return true
  } catch (e) {
    console.error('[historial] no se pudo apuntar:', e.message)
    return false
  }
}

// Desde rutaAdmin, con la petición ya contestada con éxito
export async function apuntarCambioDeLaPeticion(req, { persona, respuesta = null } = {}) {
  try {
    if (!persona || req.method === 'GET' || req.method === 'HEAD') return false
    const ruta = String(req.url || '').split('?')[0].replace(/^\/api\/admin\/?/, '')
    const d = describirCambio({ ruta, query: req.query, body: req.body, resp: respuesta })
    if (!d) return false
    // Si la base tarda, la acción ya está hecha: se contesta igual y la línea se apunta cuando pueda
    const tope = new Promise((r) => setTimeout(() => r(false), 2000).unref?.())
    return await Promise.race([apuntarHistorial({ personaId: persona.compartida ? null : persona.id, ...d }), tope])
  } catch (e) {
    console.error('[historial] no se pudo describir el cambio:', e.message)
    return false
  }
}

// ---------- Enlaces a la ficha ----------

const ENLACES = {
  reserva: (ref) => `/admin/reserva/${ref}`,
  miembro: (ref) => `/admin/miembros/${ref}`,
  gasto: (ref) => `/admin/movimientos/gastos/${ref}`,
  ingreso: (ref) => `/admin/movimientos/ingresos/${ref}`,
  gasto_fijo: () => '/admin/ajustes/fijos',
  categoria: () => '/admin/movimientos/categorias',
  calendly: () => '/admin/ajustes/calendly',
  bloqueo: () => '/admin/ajustes/bloqueos',
  festivo: () => '/admin/ajustes/festivos',
  google: () => '/admin/ajustes/google',
  persona: () => '/admin/ajustes/personas',
  agente: () => '/admin/ajustes/agentes',
  cliente: () => '/admin/reservas/clientes',
}
const SIN_FICHA = new Set(['borrar'])

// A dónde lleva una línea (null si ya no hay ficha: se borró, o no tiene página)
export function enlaceDe({ tipo, ref, accion, suscripcionId = null, deshecha = false }) {
  if (deshecha || SIN_FICHA.has(accion)) return null
  if (tipo === 'cuota') return suscripcionId ? `/admin/miembros/${suscripcionId}` : null
  const f = ENLACES[tipo]
  if (!f) return null
  if (['reserva', 'miembro', 'gasto', 'ingreso'].includes(tipo) && !/^\d+$/.test(String(ref ?? ''))) return null
  return f(ref)
}

// Tabla donde vive la ficha de cada tipo con enlace a un registro concreto (los demás enlaces van a una lista)
const TABLA_DE = { reserva: 'reservas', miembro: 'suscripciones', gasto: 'gastos', ingreso: 'ingresos_manuales', cuota: 'suscripciones' }

// Ids que siguen existiendo, por tipo, entre las líneas de una página: { reserva: Set, miembro: Set, … }
async function fichasQueExisten(rows, q) {
  const ids = {}
  for (const r of rows) {
    const id = r.tipo === 'cuota' ? r.suscripcion_id : r.ref
    if (!TABLA_DE[r.tipo] || !/^\d{1,15}$/.test(String(id ?? ''))) continue
    ;(ids[r.tipo === 'cuota' ? 'miembro' : r.tipo] ||= new Set()).add(String(id))
  }
  const hay = {}
  await Promise.all(Object.entries(ids).map(async ([tipo, set]) => {
    const { rows: f } = await q(`SELECT id FROM ${TABLA_DE[tipo]} WHERE id = ANY($1::bigint[])`, [[...set]])
    hay[tipo] = new Set(f.map((x) => String(x.id)))
  }))
  return hay
}

function enlaceSiExiste(enlace, r, existentes) {
  if (!enlace || !TABLA_DE[r.tipo]) return enlace
  const tipo = r.tipo === 'cuota' ? 'miembro' : r.tipo
  const id = r.tipo === 'cuota' ? r.suscripcion_id : r.ref
  return existentes[tipo]?.has(String(id)) ? enlace : null
}

// ---------- Leer ----------

const FECHA = /^\d{4}-\d{2}-\d{2}$/

// quien: '' (todos) | 'p:<id>' (una persona del panel) | 'p:0' (la contraseña compartida)
//        | 'agentes' (todas las claves) | 'a:<nombre>' (una clave por su nombre)
export function leerFiltros(q = {}) {
  const uno = (v) => (Array.isArray(v) ? v[0] : v)
  const quien = String(uno(q.quien) || '')
  const desde = FECHA.test(String(uno(q.desde) || '')) ? String(uno(q.desde)) : ''
  const hasta = FECHA.test(String(uno(q.hasta) || '')) ? String(uno(q.hasta)) : ''
  const tipo = Object.prototype.hasOwnProperty.call(TIPOS, String(uno(q.tipo) || '')) ? String(uno(q.tipo)) : ''
  const pagina = Math.max(1, Math.floor(Number(uno(q.pagina)) || 1))
  return { quien: /^(p:\d+|agentes|a:.{1,40})$/.test(quien) ? quien : '', desde, hasta, tipo, pagina }
}

// Todo junto: lo apuntado por el panel y lo que han hecho las claves de los agentes, de nuevo a viejo.
export async function listarHistorial(filtros = {}, { porPagina = POR_PAGINA, q = query } = {}) {
  const f = leerFiltros(filtros)
  const limite = Math.min(Math.max(Math.floor(Number(porPagina)) || POR_PAGINA, 1), MAX_POR_PAGINA)
  const valores = []
  const donde = []
  const p = (v) => {
    valores.push(v)
    return `$${valores.length}`
  }
  if (f.quien === 'agentes') donde.push('agente IS NOT NULL')
  else if (f.quien.startsWith('a:')) donde.push(`agente = ${p(f.quien.slice(2))}`)
  else if (f.quien === 'p:0') donde.push('(persona_id IS NULL AND agente IS NULL)')
  else if (f.quien.startsWith('p:')) donde.push(`(persona_id = ${p(Number(f.quien.slice(2)))} AND agente IS NULL)`)
  if (f.tipo) donde.push(`tipo = ${p(f.tipo)}`)
  // Los días se cuentan en hora de Madrid
  if (f.desde) donde.push(`creado_en >= (${p(f.desde)}::date)::timestamp AT TIME ZONE 'Europe/Madrid'`)
  if (f.hasta) donde.push(`creado_en < ((${p(f.hasta)}::date) + 1)::timestamp AT TIME ZONE 'Europe/Madrid'`)
  const filtro = donde.length ? `WHERE ${donde.join(' AND ')}` : ''
  const union = `
    WITH todo AS (
      SELECT 'h' || h.id AS clave, h.id AS orden_id, h.persona_id, h.agente, h.accion, h.tipo, h.ref, h.resumen, h.creado_en, false AS deshecha
        FROM historial_panel h
      UNION ALL
      SELECT 'a' || a.id, a.id, a.persona_id, k.nombre, a.herramienta,
             CASE a.objeto WHEN 'sesion' THEN 'reserva' ELSE a.objeto END, a.objeto_id::text, a.resumen, a.creada_en, a.deshecha_en IS NOT NULL
        FROM acciones_agente a JOIN claves_agente k ON k.id = a.clave_id
    )`
  const { rows: cuenta } = await q(`${union} SELECT count(*)::int AS n FROM todo ${filtro}`, valores)
  const total = cuenta[0].n
  const paginas = Math.max(1, Math.ceil(total / limite))
  const pagina = Math.min(f.pagina, paginas)
  const { rows } = await q(
    `${union}
     SELECT t.*, p.nombre AS persona, c.suscripcion_id
       FROM (SELECT * FROM todo ${filtro} ORDER BY creado_en DESC, orden_id DESC, clave DESC LIMIT ${p(limite)} OFFSET ${p((pagina - 1) * limite)}) t
       LEFT JOIN personas_panel p ON p.id = t.persona_id
       LEFT JOIN cuotas c ON t.tipo = 'cuota' AND c.id::text = t.ref
      ORDER BY t.creado_en DESC, t.orden_id DESC, t.clave DESC`,
    valores
  )
  // Solo se enlaza a una ficha que sigue existiendo (un gasto borrado llevaría a un 404): una consulta
  // por tipo con los ids de esta página, no una por línea
  const existentes = await fichasQueExisten(rows, q)
  const lineas = rows.map((r) => ({
    clave: r.clave,
    personaId: r.persona_id,
    persona: r.persona || null,
    agente: r.agente || null,
    accion: r.accion,
    tipo: r.tipo,
    tipoTexto: TIPOS_UNO[r.tipo] || r.tipo,
    ref: r.ref,
    resumen: r.resumen,
    creadoEn: r.creado_en,
    deshecha: Boolean(r.deshecha),
    enlace: enlaceSiExiste(enlaceDe({ tipo: r.tipo, ref: r.ref, accion: r.agente ? null : r.accion, suscripcionId: r.suscripcion_id, deshecha: Boolean(r.deshecha) }), r, existentes),
  }))
  return { lineas, total, pagina, paginas, porPagina: limite, filtros: { ...f, pagina } }
}

// Para el desplegable «Quién»: las personas del panel y las claves de agentes que aparecen
export async function opcionesDeQuien(q = query) {
  const { rows: personas } = await q('SELECT id, nombre FROM personas_panel ORDER BY lower(nombre), id')
  const { rows: agentes } = await q(
    `SELECT nombre FROM (
       SELECT agente AS nombre FROM historial_panel WHERE agente IS NOT NULL
       UNION SELECT nombre FROM claves_agente
     ) x GROUP BY nombre ORDER BY lower(nombre), nombre`
  )
  return { personas: personas.map((p) => ({ id: p.id, nombre: p.nombre })), agentes: agentes.map((a) => a.nombre) }
}
