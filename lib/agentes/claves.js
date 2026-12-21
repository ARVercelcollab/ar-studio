// Claves para que un asistente (Claude, Grok…) use el panel por el conector de /api/mcp.
//
// - Cada clave va a nombre de la persona que la crea y actúa como ella. Hace falta haber entrado
//   con correo y contraseña (no con la contraseña compartida).
// - La clave se ve una sola vez, al crearla. En la base de datos solo queda su resumen (sha256) y
//   sus últimos caracteres para reconocerla.
// - Deja de valer al quitarla, al quitar el acceso a su persona (lib/admin/cuentas.js) o si su
//   persona se queda sin contraseña o desactivada.
// - Lo que hace cada clave queda en acciones_agente (lib/agentes/herramientas.js lo apunta).

import crypto from 'node:crypto'
import { query } from '../db/index.js'
import { ErrorReserva } from '../reservas/servicio.js'
import { iniciales } from '../admin/auth.js'

export const PREFIJO_CLAVE = 'arstudio_'
const FORMATO = /^arstudio_[A-Za-z0-9_-]{43}$/
export const MAX_CLAVES_POR_PERSONA = 5
// La última vez que se usó una clave se apunta como mucho cada 5 minutos
const APUNTAR_USO_MS = 5 * 60 * 1000

const resumen = (t) => crypto.createHash('sha256').update(String(t), 'utf8').digest('hex')
const texto = (v, max) => String(v ?? '').normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, max)

function exigirCuenta(quien) {
  if (!quien || quien.compartida || !Number.isInteger(quien.id) || quien.id < 1) {
    throw new ErrorReserva('cuenta', 'Para crear claves tienes que entrar en el panel con tu correo y tu contraseña.', 403)
  }
}

// Crea una clave para quien está en el panel. Devuelve la clave entera: no se vuelve a ver.
export async function crearClave(quien, { nombre } = {}, { ahora = new Date() } = {}) {
  exigirCuenta(quien)
  const n = texto(nombre, 40)
  if (!n) throw new ErrorReserva('nombre', 'Ponle un nombre (por ejemplo, Claude o Grok).', 400)
  const { rows: ya } = await query('SELECT count(*)::int AS n FROM claves_agente WHERE persona_id = $1 AND revocada_en IS NULL', [quien.id])
  if (ya[0].n >= MAX_CLAVES_POR_PERSONA) {
    throw new ErrorReserva('maximo', `Ya tienes ${MAX_CLAVES_POR_PERSONA} claves. Quita alguna que no uses antes de crear otra.`, 409)
  }
  const clave = PREFIJO_CLAVE + crypto.randomBytes(32).toString('base64url')
  const { rows } = await query(
    'INSERT INTO claves_agente (persona_id, nombre, token_hash, pista, creada_en) VALUES ($1, $2, $3, $4, $5) RETURNING id',
    [quien.id, n, resumen(clave), clave.slice(-4), ahora]
  )
  return { id: rows[0].id, nombre: n, clave }
}

// Las claves que ve quien está en el panel: las suyas y, si puede dar acceso, las de todos.
export async function listarClaves(quien) {
  if (!quien || quien.compartida) return []
  const { rows } = await query(
    `SELECT k.id, k.nombre, k.pista, k.creada_en, k.ultimo_uso_en, k.revocada_en, k.revocada_por, k.persona_id, p.nombre AS persona,
            (SELECT count(*)::int FROM acciones_agente a WHERE a.clave_id = k.id) AS acciones
       FROM claves_agente k JOIN personas_panel p ON p.id = k.persona_id
      WHERE ($1 OR k.persona_id = $2)
      ORDER BY k.revocada_en IS NOT NULL, k.creada_en DESC
      LIMIT 100`,
    [Boolean(quien.puedeDarAcceso), quien.id]
  )
  return rows.map((r) => ({
    id: r.id, nombre: r.nombre, pista: r.pista, personaId: r.persona_id, persona: r.persona, mia: r.persona_id === quien.id,
    creadaEn: r.creada_en, ultimoUsoEn: r.ultimo_uso_en, revocadaEn: r.revocada_en, revocadaPor: r.revocada_por, acciones: r.acciones,
  }))
}

// Quita una clave: la suya o, si puede dar acceso, la de cualquiera
export async function quitarClave(quien, id, { ahora = new Date() } = {}) {
  exigirCuenta(quien)
  if (!/^\d+$/.test(String(id))) throw new ErrorReserva('no_existe', 'Clave no encontrada.', 404)
  const { rows } = await query('SELECT id, persona_id, nombre, revocada_en FROM claves_agente WHERE id = $1', [Number(id)])
  const k = rows[0]
  if (!k || (k.persona_id !== quien.id && !quien.puedeDarAcceso)) throw new ErrorReserva('no_existe', 'Clave no encontrada.', 404)
  if (!k.revocada_en) {
    await query('UPDATE claves_agente SET revocada_en = $2, revocada_por = $3 WHERE id = $1 AND revocada_en IS NULL', [k.id, ahora, texto(quien.nombre, 120)])
  }
  return { id: k.id, nombre: k.nombre }
}

// Al quitar el acceso a una persona (dentro de su transacción)
export async function revocarClavesDe(q, personaId, { ahora = new Date(), por = null } = {}) {
  await q('UPDATE claves_agente SET revocada_en = $2, revocada_por = $3 WHERE persona_id = $1 AND revocada_en IS NULL', [personaId, ahora, por])
}

// La clave que manda el asistente -> { persona, clave } o null si no vale
export async function accesoDeClave(valor, { ahora = new Date() } = {}) {
  if (typeof valor !== 'string' || !FORMATO.test(valor)) return null
  const { rows } = await query(
    `SELECT k.id, k.nombre, k.ultimo_uso_en, p.id AS persona_id, p.nombre AS persona, p.email, p.puede_dar_acceso
       FROM claves_agente k JOIN personas_panel p ON p.id = k.persona_id
      WHERE k.token_hash = $1 AND k.revocada_en IS NULL AND p.activa AND p.clave_hash IS NOT NULL`,
    [resumen(valor)]
  )
  const k = rows[0]
  if (!k) return null
  if (!k.ultimo_uso_en || ahora.getTime() - new Date(k.ultimo_uso_en).getTime() > APUNTAR_USO_MS) {
    await query('UPDATE claves_agente SET ultimo_uso_en = $2 WHERE id = $1', [k.id, ahora]).catch(() => {})
  }
  return {
    clave: { id: k.id, nombre: k.nombre },
    persona: { id: k.persona_id, nombre: k.persona, email: k.email, puedeDarAcceso: Boolean(k.puede_dar_acceso), compartida: false, iniciales: iniciales(k.persona) },
  }
}

// La clave de la petición: «Authorization: Bearer …» (o la clave sola) o «X-API-Key: …»
export function claveDeLaPeticion(req) {
  const h = req?.headers || {}
  const auth = String(h.authorization || '').trim()
  if (auth) return auth.replace(/^Bearer\s+/i, '').trim()
  const api = h['x-api-key']
  return typeof api === 'string' ? api.trim() : null
}

// Lo que han hecho las claves: las de esa persona o, si puede dar acceso, las de todos
export async function listarAcciones(quien, { limite = 40 } = {}) {
  if (!quien || quien.compartida) return []
  const { rows } = await query(
    `SELECT a.id, a.herramienta, a.objeto, a.objeto_id, a.resumen, a.creada_en, a.deshecha_en, k.nombre AS clave, p.nombre AS persona, a.persona_id
       FROM acciones_agente a JOIN claves_agente k ON k.id = a.clave_id JOIN personas_panel p ON p.id = a.persona_id
      WHERE ($1 OR a.persona_id = $2)
      ORDER BY a.creada_en DESC, a.id DESC
      LIMIT $3`,
    [Boolean(quien.puedeDarAcceso), quien.id, Math.min(Math.max(Number(limite) || 40, 1), 200)]
  )
  return rows.map((r) => ({
    id: r.id, herramienta: r.herramienta, objeto: r.objeto, objetoId: r.objeto_id, resumen: r.resumen, clave: r.clave, persona: r.persona,
    mia: r.persona_id === quien.id, creadaEn: r.creada_en, deshechaEn: r.deshecha_en,
  }))
}
