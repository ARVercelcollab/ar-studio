// Cuentas puras de Reservas (sin base de datos ni React, para poder probarlas): la rejilla del mes
// del Calendario y los filtros de estado de la Lista. Las usan datos.js y las vistas.
import { sumarDias, sumarMeses, diaSemana } from '../../../lib/reservas/tiempo.js'

// ---------- Calendario: vista de mes ----------
export const esMes = (t) => typeof t === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(t)

export const lunesDe = (fecha) => sumarDias(fecha, -((diaSemana(fecha) + 6) % 7))

// '2026-12' + 1 -> '2027-01'
export const sumarMes = (mes, n) => sumarMeses(`${mes}-01`, n).slice(0, 7)

// El mes al que "pertenece" una semana: el de su jueves (como hace el calendario ISO)
export const mesDeSemana = (lunes) => sumarDias(lunes, 3).slice(0, 7)

// Las semanas (de lunes a domingo) que hacen falta para ver el mes entero: 4, 5 o 6 filas de 7 fechas
export function semanasDelMes(mes) {
  const primero = `${mes}-01`
  const ultimo = sumarDias(sumarMeses(primero, 1), -1)
  const semanas = []
  for (let lunes = lunesDe(primero); lunes <= ultimo; lunes = sumarDias(lunes, 7)) {
    semanas.push(Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i)))
  }
  return semanas
}

// ---------- Lista: filtros de estado ----------
const ACTIVAS = ['pendiente', 'confirmada', 'conflicto']

// Lo que hay que cobrar o revisar (una cancelada o caducada nunca está sin pagar)
export const estaSinPagar = (r) =>
  ACTIVAS.includes(r.estado) && (r.estado === 'conflicto' || r.estado === 'pendiente' || (r.pagoEstado === 'pendiente' && r.precioCent > 0))

// ¿Esta reserva entra en el filtro de estado? `ahora` es un Date; r.fin, también
export function coincideEstado(r, estado, ahora) {
  const fin = new Date(r.fin).getTime()
  switch (estado) {
    case 'proximas': return ACTIVAS.includes(r.estado) && fin >= ahora.getTime()
    case 'pasadas': return (r.estado === 'confirmada' || r.estado === 'conflicto') && fin < ahora.getTime()
    case 'sin_pagar': return estaSinPagar(r)
    case 'revisar': return r.estado === 'conflicto'
    case 'canceladas': return r.estado === 'cancelada'
    case 'todas': return true // lo que se haya leído (con el buscador salen también las caducadas)
    default: return false
  }
}

export const ESTADOS_CONTADOS = ['proximas', 'pasadas', 'sin_pagar', 'canceladas', 'todas', 'revisar']

// Cuántas reservas hay en cada filtro de estado
export function contarEstados(lista, ahora) {
  return Object.fromEntries(ESTADOS_CONTADOS.map((e) => [e, lista.filter((r) => coincideEstado(r, e, ahora)).length]))
}
