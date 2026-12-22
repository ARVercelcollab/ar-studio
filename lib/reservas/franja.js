// La franja que se marca al elegir la hora: de la de entrada a la de salida, las dos incluidas.
// Se toca solo la de entrada (Carlos, 22-12-2026: marcando una sola hora parecía que había que
// tocar también la de salida).
import { REGLAS } from './config.js'
import { horaDeMinutos, minutosDeHora } from './tiempo.js'

export const horaDeSalida = (hora, horas) => horaDeMinutos(minutosDeHora(hora) + Math.round(Number(horas) * 60))

// libres: las horas en las que se puede empezar. Devuelve las celdas de la rejilla en orden:
// { hora, libre, tramo: null | 'entrada' | 'dentro' | 'salida' }. Las horas de la franja en las que
// no se puede empezar (la de cierre, o si después hay otra reserva) salen también, solo marcadas.
export function celdasDeHoras(libres = [], hora = null, horas = null, paso = REGLAS.pasoMinutos) {
  const celdas = new Map(libres.map((h) => [h, { hora: h, libre: true, tramo: null }]))
  if (hora && Number(horas) > 0 && celdas.has(hora)) {
    const desde = minutosDeHora(hora)
    const hasta = minutosDeHora(horaDeSalida(hora, horas))
    const marcar = (m, tramo) => {
      const h = horaDeMinutos(m)
      celdas.set(h, { hora: h, libre: celdas.has(h), tramo })
    }
    for (let m = desde + paso; m < hasta; m += paso) marcar(m, 'dentro')
    marcar(desde, 'entrada')
    marcar(hasta, 'salida')
  }
  return [...celdas.values()].sort((a, b) => (a.hora < b.hora ? -1 : 1))
}
