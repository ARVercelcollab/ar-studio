// Lo que comparten las herramientas del conector (herramientas.js y miembros.js): formatos,
// datos de entrada, esquemas y el registro de lo que hace cada clave (acciones_agente).

import { query } from '../db/index.js'
import { ErrorReserva } from '../reservas/servicio.js'
import { esFecha, textoFechaCorta } from '../reservas/tiempo.js'

const EUROS = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' })

export const eur = (c) => (c === null || c === undefined ? null : Math.round(c) / 100)
export const euros = (c) => EUROS.format((c || 0) / 100)
export const dia = (f) => textoFechaCorta(f, { anio: true })
export const sinAcentos = (s) => String(s ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
// Quita los campos vacíos para no gastar texto en nada
export const limpio = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ''))

export function fechaArg(v, porDefecto, campo = 'fecha') {
  if (v === undefined || v === null || v === '') {
    if (porDefecto === undefined) throw new ErrorReserva(campo, `Falta «${campo}» (AAAA-MM-DD).`, 400)
    return porDefecto
  }
  if (!esFecha(String(v))) throw new ErrorReserva(campo, `«${v}» no es una fecha válida: usa AAAA-MM-DD.`, 400)
  return String(v)
}

// ---------- Esquemas que se repiten ----------

export const S = {
  fecha: (d) => ({ type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: d }),
  hora: (d) => ({ type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$', description: d }),
  periodo: { type: 'string', pattern: '^\\d{4}(-\\d{2}|-T[1-4])?$', description: "Mes 'AAAA-MM', trimestre 'AAAA-T1'…'AAAA-T4' o año 'AAAA'. Si no se pone, el mes en curso." },
  euros: (d) => ({ type: 'number', minimum: 0.01, maximum: 1000000, description: d }),
  texto: (max, d) => ({ type: 'string', maxLength: max, description: d }),
  enlace: { type: 'string', maxLength: 500, pattern: '^https://', description: 'Enlace a la factura o al justificante (Drive…), que empiece por https://' },
}
export const LEER = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
export const APUNTAR = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false }

// ---------- Registro de lo que hace cada clave ----------

// datos: lo que hace falta para deshacerlo (p. ej. la hora de antes de mover una sesión)
export async function apuntarAccion(ctx, { herramienta, objeto, objetoId, version = null, resumen, datos = null }) {
  const { rows } = await query(
    `INSERT INTO acciones_agente (clave_id, persona_id, herramienta, objeto, objeto_id, version, resumen, datos)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
    [ctx.clave.id, ctx.persona.id, herramienta, objeto, objetoId, version, String(resumen).slice(0, 300), datos ? JSON.stringify(datos) : null]
  )
  return rows[0].id
}
