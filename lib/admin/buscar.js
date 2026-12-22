// Buscador global del panel (/admin/buscar): una caja que busca a la vez en clientes, reservas,
// miembros, facturas y movimientos. Solo lee. SOLO SERVIDOR: lo que no toca la base de datos (interpretar
// lo escrito, grupos y límites) está en buscar-vista.js, que también se usa en el navegador.
//
// Qué se busca:
//   - texto (nombre, correo, concepto, proveedor…): cada palabra tiene que aparecer, sin mayúsculas ni tildes;
//   - teléfono: si lo escrito son cifras (con espacios, + o guiones), por las cifras del teléfono;
//   - códigos: reserva (AR-XXXXXX), miembro (SUS-XXXXXX), factura (AR-S-…, AR-W-…, AR-M-…);
//   - importe: «96,80», «96.80», «1.499,00», «96 €» (el importe exacto con IVA).
// El texto va siempre como parámetro de la consulta; los comodines de LIKE se escapan.

import { query } from '../db/index.js'
import { SQL_CLAVE } from '../reservas/clientes.js'
import { fechaMadrid } from '../reservas/tiempo.js'
import { LIMITE_POR_GRUPO, MINIMO_LETRAS, GRUPOS, normalizar, importeDeTexto, interpretarBusqueda, buscable } from './buscar-vista.js'

export { LIMITE_POR_GRUPO, MINIMO_LETRAS, GRUPOS, normalizar, importeDeTexto, interpretarBusqueda, buscable }

const escaparLike = (t) => t.replace(/[\\%_]/g, (c) => `\\${c}`)

// ---------- Trozos de SQL ----------

// Minúsculas y sin tildes en SQL (igual que normalizar)
const norm = (col) => `translate(lower(coalesce(${col}::text, '')), 'áàäâéèëêíìïîóòöôúùüûñç', 'aaaaeeeeiiiioooouuuunc')`

// Condición de texto + teléfono + importe sobre unas columnas. Añade sus valores a `params`.
//   texto: columnas de texto; tel: columna de teléfono (o null); importe: columna de céntimos (o null)
function condicion(b, params, { texto = [], tel = null, importe = [] }) {
  const o = []
  if (b.palabras.length && texto.length) {
    const junto = texto.map(norm).join(` || ' ' || `)
    const partes = b.palabras.map((p) => {
      params.push(`%${escaparLike(p)}%`)
      return `(${junto}) LIKE $${params.length}`
    })
    o.push(`(${partes.join(' AND ')})`)
  }
  if (b.cifras && tel) {
    params.push(`%${b.cifras}%`)
    o.push(`regexp_replace(coalesce(${tel}, ''), '[^0-9]', '', 'g') LIKE $${params.length}`)
  }
  if (b.importeCent && importe.length) {
    params.push(b.importeCent)
    o.push(`(${importe.map((c) => `${c} = $${params.length}`).join(' OR ')})`)
  }
  return o.length ? `(${o.join(' OR ')})` : 'false'
}

const nombreDe = (r) => `${r.nombre || ''} ${r.apellidos || ''}`.trim()
const recortar = (filas) => ({ items: filas.slice(0, LIMITE_POR_GRUPO), hayMas: filas.length > LIMITE_POR_GRUPO })
const dia = (v) => (v ? (v instanceof Date ? fechaMadrid(v) : String(v).slice(0, 10)) : null)

// ---------- Grupos ----------

async function clientes(b) {
  const params = []
  const c = condicion(b, params, { texto: ['nombre', 'apellidos', 'email'], tel: 'telefono' })
  // Mismos clientes que Reservas › Clientes: una persona por correo (o teléfono), sin las reservas sin pagar;
  // las canceladas no cuentan en «N reservas» (como en la ficha: «reservas en total»)
  const { rows } = await query(
    `WITH r AS (
       SELECT ${SQL_CLAVE} AS clave, r.nombre, r.apellidos, r.email, r.telefono, r.inicio, r.estado
         FROM reservas r WHERE r.estado IN ('confirmada', 'conflicto', 'cancelada')
     )
     SELECT clave, (array_agg(nombre ORDER BY inicio DESC))[1] AS nombre, (array_agg(apellidos ORDER BY inicio DESC))[1] AS apellidos,
            (array_agg(email ORDER BY inicio DESC))[1] AS email, (array_agg(telefono ORDER BY inicio DESC))[1] AS telefono,
            count(*) FILTER (WHERE estado IN ('confirmada', 'conflicto'))::int AS n, max(inicio) AS ultima
       FROM r WHERE clave IS NOT NULL AND ${c}
      GROUP BY clave ORDER BY max(inicio) DESC LIMIT ${LIMITE_POR_GRUPO + 1}`,
    params,
  )
  return recortar(rows.map((r) => ({
    id: r.clave,
    titulo: nombreDe(r) || r.email,
    sub: [r.email, r.telefono].filter(Boolean).join(' · '),
    href: `/admin/reservas/clientes?c=${encodeURIComponent(r.clave)}`,
    etiqueta: [`${r.n} ${r.n === 1 ? 'reserva' : 'reservas'}`, 'gris'],
    fecha: dia(r.ultima),
    importeCent: null,
  })))
}

const ESTADO_RESERVA = {
  pendiente: ['Esperando pago', 'aviso'], conflicto: ['Revisar pago', 'mal'], cancelada: ['Cancelada', 'borde'], caducada: ['Caducada', 'borde'],
}

async function reservas(b) {
  const params = []
  const c = condicion(b, params, { texto: ['codigo', 'nombre', 'apellidos', 'email'], tel: 'telefono', importe: ['precio_cent'] })
  const { rows } = await query(
    `SELECT id, codigo, nombre, apellidos, email, estado, pago_estado, precio_cent, origen, inicio
       FROM reservas WHERE ${c} ORDER BY inicio DESC, id DESC LIMIT ${LIMITE_POR_GRUPO + 1}`,
    params,
  )
  return recortar(rows.map((r) => {
    const est = ESTADO_RESERVA[r.estado]
      || (r.origen === 'plan' && !r.precio_cent ? ['Incluida en el plan', 'marron']
        : r.pago_estado === 'pendiente' && r.precio_cent > 0 ? ['Sin pagar', 'aviso']
          : r.pago_estado === 'reembolsado' ? ['Devuelta', 'borde']
            : ['Pagada', 'bien'])
    return {
      id: r.id, titulo: nombreDe(r), sub: `${r.codigo}${r.email ? ` · ${r.email}` : ''}`,
      href: `/admin/reserva/${r.id}`, etiqueta: est, fecha: dia(r.inicio), importeCent: r.precio_cent,
    }
  }))
}

const PLANES = { starter: 'Starter', creator: 'Creator', pro: 'Pro' }

async function miembros(b) {
  const params = []
  const c = condicion(b, params, { texto: ['s.codigo', 's.nombre', 's.apellidos', 's.email'], tel: 's.telefono', importe: ['s.cuota_cent'] })
  // También por el importe de alguna de sus cuotas
  let extra = ''
  if (b.importeCent) {
    params.push(b.importeCent)
    extra = ` OR EXISTS (SELECT 1 FROM cuotas q WHERE q.suscripcion_id = s.id AND q.importe_cent = $${params.length})`
  }
  const { rows } = await query(
    `SELECT s.id, s.codigo, s.plan, s.nombre, s.apellidos, s.email, s.cuota_cent, s.fecha_inicio::text AS fecha_inicio,
            s.ultimo_dia::text AS ultimo_dia, (s.ultimo_dia IS NULL OR s.ultimo_dia >= (now() AT TIME ZONE 'Europe/Madrid')::date) AS sigue
       FROM suscripciones s WHERE (${c}${extra})
      ORDER BY sigue DESC, s.fecha_inicio DESC, s.id DESC LIMIT ${LIMITE_POR_GRUPO + 1}`,
    params,
  )
  return recortar(rows.map((r) => ({
    id: r.id, titulo: nombreDe(r), sub: `${r.codigo} · ${PLANES[r.plan] || r.plan}${r.email ? ` · ${r.email}` : ''}`,
    href: `/admin/miembros/${r.id}`, etiqueta: r.sigue ? ['Miembro', 'marron'] : ['Baja', 'borde'],
    fecha: dia(r.fecha_inicio), importeCent: r.cuota_cent,
  })))
}

async function facturas(b) {
  const params = []
  const cFactura = condicion(b, params, {
    texto: ['f.codigo', 'f.cliente->>\'nombre\'', 'f.cliente->>\'nif\'', 'r.codigo', 'r.nombre', 'r.apellidos', 's.nombre', 's.apellidos'],
    importe: ['f.total_cent'],
  })
  const cManual = condicion(b, params, { texto: ['i.factura_ref', 'i.cliente_nombre', 'i.cliente_nif', 'i.concepto'], importe: ['i.total_cent'] })
  const { rows } = await query(
    `SELECT * FROM (
       SELECT 'f' AS origen, f.id, f.codigo, f.fecha_emision::text AS fecha, f.tipo, f.total_cent,
              coalesce(nullif(f.cliente->>'nombre', ''), nullif(btrim(coalesce(r.nombre, '') || ' ' || coalesce(r.apellidos, '')), ''),
                       nullif(btrim(coalesce(s.nombre, '') || ' ' || coalesce(s.apellidos, '')), ''), '') AS cliente,
              f.reserva_id, c.suscripcion_id, (f.sustituida_en IS NOT NULL) AS sustituida
         FROM facturas f
         LEFT JOIN reservas r ON r.id = f.reserva_id
         LEFT JOIN cuotas c ON c.id = f.cuota_id
         LEFT JOIN suscripciones s ON s.id = c.suscripcion_id
        WHERE ${cFactura}
       UNION ALL
       SELECT 'm', i.id, i.factura_ref, i.fecha::text, 'manual', i.total_cent, coalesce(i.cliente_nombre, ''), NULL, NULL, false
         FROM ingresos_manuales i WHERE i.tipo = 'factura_manual' AND i.sentido = 'cobro' AND ${cManual}
     ) x ORDER BY fecha DESC, id DESC LIMIT ${LIMITE_POR_GRUPO + 1}`,
    params,
  )
  return recortar(rows.map((r) => {
    // Cada factura abre su ficha (la reserva o el miembro, donde está el botón del PDF); si no hay, el PDF
    const href = r.origen === 'm' ? `/admin/movimientos/ingresos/${r.id}`
      : r.reserva_id ? `/admin/reserva/${r.reserva_id}`
        : r.suscripcion_id ? `/admin/miembros/${r.suscripcion_id}`
          : `/api/admin/facturas/${r.id}`
    const etiqueta = r.sustituida ? ['Sustituida', 'borde'] : r.origen === 'm' ? ['A mano', 'gris'] : r.tipo === 'simplificada' ? ['Simplificada', 'gris'] : ['Completa', 'gris']
    return {
      id: `${r.origen}${r.id}`, titulo: r.codigo, sub: r.cliente || 'Sin nombre en la factura',
      href, etiqueta, fecha: dia(r.fecha), importeCent: r.total_cent, externo: href.startsWith('/api/'),
    }
  }))
}

async function movimientos(b) {
  const params = []
  const cGasto = condicion(b, params, { texto: ['g.concepto', 'g.proveedor', 'g.num_factura', 'g.nota'], importe: ['g.total_cent'] })
  const cIngreso = condicion(b, params, { texto: ['i.concepto', 'i.cliente_nombre', 'i.factura_ref', 'i.nota'], importe: ['i.total_cent'] })
  const { rows } = await query(
    `SELECT * FROM (
       SELECT 'g' AS origen, g.id, g.fecha::text AS fecha, g.concepto, g.proveedor AS quien, g.total_cent, (g.estado = 'anulado') AS anulado, 'gasto' AS sentido
         FROM gastos g WHERE ${cGasto}
       UNION ALL
       SELECT 'i', i.id, i.fecha::text, i.concepto, coalesce(i.cliente_nombre, ''), i.total_cent, false, i.sentido
         FROM ingresos_manuales i WHERE i.tipo <> 'factura_manual' AND ${cIngreso}
     ) x ORDER BY fecha DESC, id DESC LIMIT ${LIMITE_POR_GRUPO + 1}`,
    params,
  )
  return recortar(rows.map((r) => ({
    id: `${r.origen}${r.id}`, titulo: r.concepto, sub: r.quien || '',
    href: r.origen === 'g' ? `/admin/movimientos/gastos/${r.id}` : `/admin/movimientos/ingresos/${r.id}`,
    etiqueta: r.anulado ? ['Anulado', 'borde'] : r.origen === 'g' ? ['Gasto', 'gris'] : r.sentido === 'devolucion' ? ['Devolución', 'aviso'] : ['Ingreso', 'bien'],
    fecha: dia(r.fecha), importeCent: r.total_cent,
  })))
}

const VACIO = () => Object.fromEntries(GRUPOS.map((g) => [g, { items: [], hayMas: false }]))

// Busca en todo el panel. Devuelve { q, total, grupos: { clientes, reservas, miembros, facturas, movimientos } },
// cada grupo con { items, hayMas } (como mucho LIMITE_POR_GRUPO resultados).
export async function buscar(q) {
  const b = interpretarBusqueda(q)
  const resultado = { q: b.texto, total: 0, grupos: VACIO() }
  if (!buscable(b.texto)) return resultado
  const [c, r, m, f, mv] = await Promise.all([clientes(b), reservas(b), miembros(b), facturas(b), movimientos(b)])
  resultado.grupos = { clientes: c, reservas: r, miembros: m, facturas: f, movimientos: mv }
  resultado.total = GRUPOS.reduce((s, g) => s + resultado.grupos[g].items.length, 0)
  return resultado
}

// Ejemplos reales para el estado vacío («Prueba con…»): lo último que hay de cada cosa
export async function sugerencias() {
  const [r, f, c] = await Promise.all([
    query(`SELECT codigo FROM reservas WHERE estado IN ('confirmada', 'conflicto') ORDER BY inicio DESC, id DESC LIMIT 1`),
    query(`SELECT codigo FROM facturas ORDER BY creado_en DESC, id DESC LIMIT 1`),
    query(`SELECT nombre, total_cent FROM (
             SELECT nombre, precio_cent AS total_cent, inicio FROM reservas WHERE estado IN ('confirmada', 'conflicto') AND precio_cent > 0
           ) x ORDER BY inicio DESC LIMIT 1`),
  ])
  const lista = []
  if (c.rows[0]?.nombre) lista.push({ texto: c.rows[0].nombre.trim(), tipo: 'un nombre' })
  if (r.rows[0]) lista.push({ texto: r.rows[0].codigo, tipo: 'una reserva' })
  if (f.rows[0]) lista.push({ texto: f.rows[0].codigo, tipo: 'una factura' })
  if (c.rows[0]) lista.push({ texto: (c.rows[0].total_cent / 100).toFixed(2).replace('.', ','), tipo: 'un importe' })
  return lista
}
