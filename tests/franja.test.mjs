// La franja que se marca al elegir la hora: de la entrada a la salida, con una sola pulsación.
import test from 'node:test'
import assert from 'node:assert/strict'
import { celdasDeHoras, horaDeSalida } from '../lib/reservas/franja.js'

const ver = (celdas) => celdas.map((c) => `${c.hora}${c.libre ? '' : '*'}${c.tramo ? `:${c.tramo}` : ''}`).join(' ')

test('franja: sin hora elegida, solo las horas libres', () => {
  assert.equal(ver(celdasDeHoras(['09:00', '09:30'], null, 2)), '09:00 09:30')
  // Una hora que ya no está libre (acaban de reservarla) no marca nada
  assert.equal(ver(celdasDeHoras(['09:00', '09:30'], '12:00', 2)), '09:00 09:30')
})

test('franja: 2 horas desde las 12:00 marca de 12:00 a 14:00, las dos incluidas', () => {
  const libres = ['11:30', '12:00', '12:30', '13:00', '13:30', '14:00', '14:30']
  assert.equal(ver(celdasDeHoras(libres, '12:00', 2)), '11:30 12:00:entrada 12:30:dentro 13:00:dentro 13:30:dentro 14:00:salida 14:30')
  assert.equal(horaDeSalida('12:00', 2), '14:00')
})

test('franja: las horas en las que no se puede empezar salen marcadas, pero no se pueden tocar', () => {
  // La última del día: acaba a la hora de cierre
  assert.equal(ver(celdasDeHoras(['19:30', '20:00'], '20:00', 2)), '19:30 20:00:entrada 20:30*:dentro 21:00*:dentro 21:30*:dentro 22:00*:salida')
  // Hay otra reserva después: el hueco siguiente sigue libre y en orden
  assert.equal(ver(celdasDeHoras(['12:00', '17:00'], '12:00', 2)), '12:00:entrada 12:30*:dentro 13:00*:dentro 13:30*:dentro 14:00*:salida 17:00')
})
