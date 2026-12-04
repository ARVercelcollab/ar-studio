// Lo que ve el cliente de su reserva (sin datos internos del estudio)

import { ESTUDIO, formatoEuros, porcentajeReembolso, textoDuracion, textoFondo, textoEquipo } from './config.js'
import { fechaMadrid, horaMadrid, textoFranja } from './tiempo.js'

export function vistaPublica(r) {
  if (!r) return null
  return {
    codigo: r.codigo,
    estado: r.estado,
    pagoEstado: r.pagoEstado,
    origen: r.origen,
    fecha: fechaMadrid(r.inicio),
    horaInicio: horaMadrid(r.inicio),
    horaFin: horaMadrid(r.fin),
    franja: textoFranja(r.inicio, r.fin),
    inicioIso: r.inicio.toISOString(),
    duracionHoras: r.duracionHoras,
    duracionTexto: textoDuracion(r.duracionHoras),
    finIso: r.fin.toISOString(),
    tipoDia: r.tipoDia,
    importe: r.origen === 'plan' && !r.precioCent ? 'Incluida en tu suscripción' : formatoEuros(r.precioCent),
    esPlan: r.origen === 'plan',
    horasPlan: r.horasPlan,
    horasHastaInicio: Math.round((r.inicio.getTime() - Date.now()) / 3600000),
    nombre: r.nombre,
    email: r.email,
    expiraEn: r.expiraEn ? r.expiraEn.toISOString() : null,
    pasada: r.fin.getTime() < Date.now(),
    reembolsoHoy: porcentajeReembolso(r.inicio),
    reembolso: r.reembolsoCent ? formatoEuros(r.reembolsoCent) : null,
    direccion: ESTUDIO.direccion,
    mapa: ESTUDIO.mapa,
    parking: ESTUDIO.parking,
    // El fondo pagado al reservar (por metros) y el equipo pedido, que va incluido
    fondo: r.fondos && r.fondos !== 'no' ? textoFondo(r.fondos, r.fondoMetros) : null,
    fondoImporte: r.fondoCent > 0 ? formatoEuros(r.fondoCent) : null,
    estudioImporte: r.fondoCent > 0 ? formatoEuros(r.precioCent - r.fondoCent) : null,
    equipo: (r.equipo || []).map(textoEquipo),
  }
}
