// Une las piezas: reserva + TPV + correos. Las rutas de la API solo llaman aquí.

import { proveedorActivo, proveedorPorId, comprobarProveedor } from '../pagos/index.js'
import { crearReservaWeb, reintentarPago, registrarResultadoPago, registrarEvento } from './servicio.js'
import { correoConfirmacion, avisoNuevaReserva, alertaPago } from './correos.js'
import { formatoEuros, textoDuracion } from './config.js'
import { textoFranja } from './tiempo.js'
import { facturasAutomaticas, seFactura } from '../facturas/servicio.js'
import { facturaAutomatica } from '../facturas/envio.js'
import { sincronizarTrasCambio } from '../google/calendario.js'
import { esPagoDeSuscripcion, recibirResultadoSuscripcion } from '../suscripciones/alta.js'
import { esPagoDeFianza, recibirResultadoFianza } from '../suscripciones/fianzaBizum.js'
import { correosSesionMiembro } from '../miembros/correos.js'

export const urlReserva = (base, reserva) => `${base}/reserva/${reserva.token}`
export const urlPanel = (base) => `${base}/admin`

// Formulario que el navegador envía al TPV (también el de las horas aparte de los miembros)
export function formularioPago(proveedor, { reserva, pago }, base) {
  const vuelta = `${base}/api/pagos/vuelta/${reserva.token}`
  const extra = Math.max(0, reserva.duracionHoras - (reserva.horasPlan || 0))
  return proveedor.crearPago({
    pedido: pago.pedido,
    importeCent: pago.importeCent,
    descripcion: reserva.origen === 'plan'
      ? `Horas aparte AR Studio ${textoDuracion(extra, { corto: true })} · ${textoFranja(reserva.inicio, reserva.fin)} · ${reserva.codigo}`
      : `Alquiler AR Studio ${textoDuracion(reserva.duracionHoras, { corto: true })} · ${textoFranja(reserva.inicio, reserva.fin)} · ${reserva.codigo}`,
    titular: `${reserva.nombre} ${reserva.apellidos}`.trim(),
    email: reserva.email,
    urlOk: `${vuelta}/ok`,
    urlKo: `${vuelta}/ko`,
    urlNotificacion: proveedor.id === 'addon' ? `${base}/api/pagos/addon/respuesta` : `${base}/api/pagos/${proveedor.id}/notificacion`,
  })
}

export async function empezarReserva(datos, base, { huella = null } = {}) {
  const proveedor = await comprobarProveedor(proveedorActivo())
  const creada = await crearReservaWeb(datos, { proveedor: proveedor.id, huella })
  return {
    token: creada.reserva.token,
    codigo: creada.reserva.codigo,
    importe: formatoEuros(creada.pago.importeCent),
    expiraEn: creada.reserva.expiraEn,
    pago: formularioPago(proveedor, creada, base),
  }
}

export async function volverAPagar(token, base) {
  const proveedor = await comprobarProveedor(proveedorActivo())
  const r = await reintentarPago(token, { proveedor: proveedor.id })
  return { token, pago: formularioPago(proveedor, r, base), expiraEn: r.reserva.expiraEn }
}

// Llega el resultado del TPV (aviso del servidor o vuelta del cliente).
// Comprueba la firma, apunta el pago y manda los correos la primera vez.
export async function recibirResultado(proveedorId, entrada, base) {
  const proveedor = await comprobarProveedor(proveedorPorId(proveedorId))
  const resultado = proveedor.verificar(entrada)
  // Pagos de las suscripciones (alta por la web o cuota con enlace): van por su lado
  if (await esPagoDeSuscripcion(resultado.pedido)) return recibirResultadoSuscripcion(proveedor.id, resultado, base)
  // La fianza de un miembro pagada con Bizum (no es un ingreso: sin factura)
  if (await esPagoDeFianza(resultado.pedido)) return recibirResultadoFianza(proveedor.id, resultado, base)
  const { reserva, aviso } = await registrarResultadoPago({ proveedor: proveedor.id, ...resultado })
  try {
    if (aviso === 'confirmada' && reserva.origen === 'plan') {
      // Sesión de un miembro con horas aparte pagadas desde su área: sus correos (no los del alquiler)
      await correosSesionMiembro(reserva, 'reservada', base, { autor: 'cliente' })
    } else if (aviso === 'confirmada') {
      const auto = seFactura(reserva) && facturasAutomaticas()
      await correoConfirmacion(reserva, { urlReserva: urlReserva(base, reserva), facturaAutomatica: auto })
      await avisoNuevaReserva(reserva, { urlPanel: urlPanel(base) })
      await registrarEvento(reserva.id, 'correos_confirmacion', null)
    } else if (['conflicto', 'duplicado', 'tras_cancelar'].includes(aviso)) {
      await alertaPago(reserva, aviso, { urlPanel: urlPanel(base) })
    }
  } catch (e) {
    console.error('[reservas] fallo al enviar correos', e)
    await registrarEvento(reserva.id, 'correo_fallido', { error: String(e.message || e) }).catch(() => {})
  }
  // La factura (completa o simplificada) va aparte: si fallan los correos de arriba, se
  // intenta igual (y avisa al estudio si falla)
  if (aviso === 'confirmada' && seFactura(reserva) && facturasAutomaticas()) {
    await facturaAutomatica(reserva, { urlPanel: urlPanel(base), urlReserva: urlReserva(base, reserva) })
  }
  // Al calendario de Google del estudio (si falla, se reintenta luego; el pago sigue igual)
  await sincronizarTrasCambio(base)
  return { tipo: 'reserva', reserva, aviso, resultado, codigo: reserva.codigo }
}
