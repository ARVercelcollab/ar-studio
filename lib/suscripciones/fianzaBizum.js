// La fianza de un miembro pagada con Bizum, por el mismo TPV del banco que las reservas y las
// cuotas (Redsys, solo Bizum: DS_MERCHANT_PAYMETHODS = 'z').
//
// - Se pide desde su área (paso «Tu fianza» o el aviso de «Para ti»): pagos_fianza guarda el pedido.
// - Cuando el banco avisa de que se ha pagado (su aviso es la fuente de verdad; se puede recibir
//   varias veces y solo cuenta la primera), la fianza pasa a «cobrada» con el método «bizum»,
//   exactamente como cuando el estudio la marca recibida en el panel (resolverFianzaEn).
// - La fianza NO es un ingreso: no lleva factura ni IVA y finanzas la sigue contando como fianza.
// - Si el importe no cuadra o la fianza ya no estaba pendiente, no se toca y se avisa al estudio.
//
// La transferencia sigue como siempre (IBAN de config, concepto «Fianza <código>», 7 días).

import { query, transaction } from '../db/index.js'
import { proveedorActivo, comprobarProveedor } from '../pagos/index.js'
import { ErrorReserva, registrar } from '../reservas/servicio.js'
import { fechaMadrid } from '../reservas/tiempo.js'
import { resolverFianzaEn, _cargarSuscripcion as cargarSuscripcion } from './servicio.js'
import { estadoDe } from './reglas.js'
import { avisoPagoSuscripcion } from './correos.js'
import { bizumFianzaActivo } from '../miembros/decisiones.js'

// TPV que saben cobrar solo con Bizum (el de pruebas lo imita)
export const admiteBizum = (proveedor) => ['redsys', 'simulado'].includes(proveedor?.id)

// ¿Se le ofrece Bizum para la fianza? (para las pantallas; al pagar se comprueba de nuevo)
export function bizumDisponible() {
  if (!bizumFianzaActivo()) return false
  try {
    return admiteBizum(proveedorActivo())
  } catch {
    return false
  }
}

const NO_BIZUM = 'Ahora mismo la fianza solo se puede pagar por transferencia. Si tienes dudas, escríbenos por WhatsApp.'

// Crea el pago y devuelve el formulario para ir al TPV. origen: 'pasos' (sus primeros pasos) o
// 'area' (el aviso de su Inicio): decide a dónde vuelve.
export async function empezarFianzaBizum(susId, { origen = 'pasos' } = {}, base) {
  if (!bizumFianzaActivo()) throw new ErrorReserva('bizum', NO_BIZUM, 409)
  const proveedor = await comprobarProveedor(proveedorActivo())
  if (!admiteBizum(proveedor)) throw new ErrorReserva('bizum', NO_BIZUM, 409)
  return transaction(async (tx) => {
    const q = tx.query
    const sus = await cargarSuscripcion(q, susId, { bloquear: true })
    if (estadoDe(sus, fechaMadrid(new Date())) === 'finalizada') throw new ErrorReserva('estado', 'Tu suscripción ha terminado.', 409)
    if (sus.fianzaEstado !== 'pendiente' || !(sus.fianzaCent > 0)) throw new ErrorReserva('estado', 'Tu fianza ya no está pendiente.', 409)
    if (sus.contratoEstado === 'pendiente') throw new ErrorReserva('contrato', 'Primero firma tu contrato.', 409)
    // Ya llegó un pago suyo que el estudio está revisando (p. ej. con otro importe): no otro
    const { rows: hay } = await q(`SELECT 1 FROM pagos_fianza WHERE suscripcion_id = $1 AND estado = 'pagado' LIMIT 1`, [sus.id])
    if (hay.length) throw new ErrorReserva('estado', 'Ya nos ha llegado un pago de tu fianza: lo estamos comprobando y, si hace falta algo, te escribimos.', 409)
    const { rows } = await q(
      `INSERT INTO pagos_fianza (suscripcion_id, proveedor, importe_cent, pedido, origen)
       VALUES ($1, $2, $3, to_char(now() AT TIME ZONE 'Europe/Madrid', 'YYMM') || lpad(nextval('pedido_seq')::text, 8, '0'), $4)
       RETURNING *`,
      [sus.id, proveedor.id, sus.fianzaCent, origen === 'area' ? 'area' : 'pasos']
    )
    const pago = rows[0]
    const vuelta = `${base}/api/pagos/vuelta/fianza/${pago.pedido}`
    return {
      pedido: pago.pedido,
      pago: proveedor.crearPago({
        pedido: pago.pedido,
        importeCent: pago.importe_cent,
        descripcion: `Fianza AR Studio · ${sus.codigo}`,
        titular: `${sus.nombre} ${sus.apellidos}`,
        email: sus.email,
        urlOk: `${vuelta}/ok`,
        urlKo: `${vuelta}/ko`,
        urlNotificacion: `${base}/api/pagos/${proveedor.id}/notificacion`,
        metodos: 'z',
      }),
    }
  })
}

export async function esPagoDeFianza(pedido) {
  const { rows } = await query('SELECT 1 FROM pagos_fianza WHERE pedido = $1', [String(pedido || '')])
  return rows.length > 0
}

// Cómo está un pago de fianza: { estado, origen, susId } o null
export async function pagoDeFianza(pedido) {
  const { rows } = await query(
    `SELECT p.estado, p.origen, p.suscripcion_id, s.fianza_estado FROM pagos_fianza p JOIN suscripciones s ON s.id = p.suscripcion_id WHERE p.pedido = $1`,
    [String(pedido || '')]
  )
  return rows[0] ? { estado: rows[0].estado, origen: rows[0].origen, susId: rows[0].suscripcion_id, fianzaEstado: rows[0].fianza_estado } : null
}

// Llega el resultado del TPV. Devuelve { tipo: 'fianza', aviso, suscripcion, codigo, origen }:
// aviso 'fianza' (recibida), 'fallido', 'importe_distinto', 'duplicado' o null (ya contado).
export async function recibirResultadoFianza(proveedorId, resultado, base) {
  const { pedido, pagado, importeCent = null, codigo = null, autorizacion = null, datos = null } = resultado
  const r = await transaction(async (tx) => {
    const q = tx.query
    const { rows } = await q('SELECT * FROM pagos_fianza WHERE pedido = $1 FOR UPDATE', [pedido])
    const pago = rows[0]
    if (!pago) throw new ErrorReserva('no_existe', 'Pago desconocido.', 404)
    if (pago.proveedor !== proveedorId) throw new ErrorReserva('proveedor', 'El pago es de otro TPV.', 400)
    const base0 = { susId: pago.suscripcion_id, origen: pago.origen }
    if (pago.estado === 'pagado') return { ...base0, aviso: null }
    const datosJson = datos ? JSON.stringify(datos) : null
    if (!pagado) {
      if (pago.estado === 'iniciado') {
        await q(`UPDATE pagos_fianza SET estado = 'fallido', codigo_respuesta = $2, datos = $3, actualizado_en = now() WHERE id = $1`, [pago.id, codigo, datosJson])
      }
      return { ...base0, aviso: 'fallido' }
    }
    await q(`UPDATE pagos_fianza SET estado = 'pagado', codigo_respuesta = $2, autorizacion = $3, datos = $4, actualizado_en = now() WHERE id = $1`,
      [pago.id, codigo, autorizacion, datosJson])
    if (importeCent !== null && Number(importeCent) !== pago.importe_cent) {
      await registrar(q, null, 'pago_revisar', { pedido, importeCent, esperado: pago.importe_cent, motivo: 'importe_distinto', fianza: true }, { suscripcionId: pago.suscripcion_id, autor: 'sistema' })
      return { ...base0, aviso: 'importe_distinto' }
    }
    const sus = await cargarSuscripcion(q, pago.suscripcion_id, { bloquear: true })
    if (!['pendiente', 'sin_fianza'].includes(sus.fianzaEstado)) {
      // Ya estaba cobrada (dos pagos, o la marcó el estudio a la vez): se devuelve este
      await registrar(q, null, 'pago_revisar', { pedido, motivo: 'duplicado', fianza: true }, { suscripcionId: sus.id, autor: 'sistema' })
      return { ...base0, aviso: 'duplicado' }
    }
    // Igual que «Marcar como cobrada» en el panel, con el método Bizum y la fecha de hoy
    await resolverFianzaEn(q, sus.id, { accion: 'cobrada', importeCent: pago.importe_cent, metodo: 'bizum', fecha: fechaMadrid(new Date()) },
      { autor: 'sistema', detalle: { pedido, tpv: proveedorId } })
    return { ...base0, aviso: 'fianza' }
  })
  const sus = r.susId ? await cargarSuscripcion(query, r.susId) : null
  if (['importe_distinto', 'duplicado'].includes(r.aviso)) {
    try {
      await avisoPagoSuscripcion(sus, r.aviso, { urlFicha: sus ? `${base}/admin/miembros/${sus.id}` : null, pedido })
    } catch (e) {
      console.error('[fianza] aviso al estudio fallido', e.message)
      if (sus) await registrar(query, null, 'correo_fallido', { error: String(e.message || e) }, { suscripcionId: sus.id, autor: 'sistema' }).catch(() => {})
    }
  }
  return { tipo: 'fianza', aviso: r.aviso, suscripcion: sus, codigo: sus?.codigo || pedido, origen: r.origen, resultado }
}
