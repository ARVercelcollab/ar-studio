import test from 'node:test'
import assert from 'node:assert/strict'

const { cuentaComoReserva, cookieVuelta, tokenDeVuelta, datosParaMedir, COOKIE_VUELTA } = await import('../lib/reservas/vuelta.js')
const { datosDePagina } = await import('../lib/medicion.js')

const TOKEN = 'Abc_def-123456789012345678901234'

test('vuelta: solo cuenta los alquileres de la web que vuelven bien del banco', () => {
  assert.equal(cuentaComoReserva({ origen: 'web', estado: 'confirmada' }, 'ok'), true)
  assert.equal(cuentaComoReserva({ origen: 'web', estado: 'pendiente' }, 'ok'), true)
  assert.equal(cuentaComoReserva({ origen: 'web', estado: 'confirmada' }, 'ko'), false)
  assert.equal(cuentaComoReserva({ origen: 'web', estado: 'caducada' }, 'ok'), false)
  assert.equal(cuentaComoReserva({ origen: 'web', estado: 'conflicto' }, 'ok'), false)
  assert.equal(cuentaComoReserva({ origen: 'plan', estado: 'confirmada' }, 'ok'), false)
  assert.equal(cuentaComoReserva({ origen: 'calendly', estado: 'confirmada' }, 'ok'), false)
  assert.equal(cuentaComoReserva(null, 'ok'), false)
})

test('vuelta: la cookie lleva el código de la reserva, solo para el servidor y unos minutos', () => {
  const c = cookieVuelta(TOKEN, { segura: true })
  assert.match(c, new RegExp(`^${COOKIE_VUELTA}=${TOKEN};`))
  assert.match(c, /HttpOnly/)
  assert.match(c, /SameSite=Lax/)
  assert.match(c, /Max-Age=600/)
  assert.match(c, /Secure/)
  assert.doesNotMatch(cookieVuelta(TOKEN), /Secure/)
})

test('vuelta: borrar la cookie y no aceptar códigos raros', () => {
  assert.match(cookieVuelta(''), /Max-Age=0/)
  const rara = cookieVuelta('abc; Path=/x\r\nSet-Cookie: otra=1')
  assert.match(rara, new RegExp(`^${COOKIE_VUELTA}=;`))
  assert.match(rara, /Max-Age=0/)
})

test('vuelta: lee el código de la cabecera Cookie', () => {
  assert.equal(tokenDeVuelta(`otra=1; ${COOKIE_VUELTA}=${TOKEN}; ars_sesion=zzz`), TOKEN)
  assert.equal(tokenDeVuelta(`${COOKIE_VUELTA}=${TOKEN}`), TOKEN)
  assert.equal(tokenDeVuelta(`${COOKIE_VUELTA}=`), null)
  assert.equal(tokenDeVuelta(`${COOKIE_VUELTA}=corto`), null)
  assert.equal(tokenDeVuelta(`${COOKIE_VUELTA}=../../admin%2Fx`), null)
  assert.equal(tokenDeVuelta(`x${COOKIE_VUELTA}=${TOKEN}`), null)
  assert.equal(tokenDeVuelta(undefined), null)
})

test('vuelta: a la página pública solo llegan el importe y las horas', () => {
  const r = { token: TOKEN, email: 'x@y.es', nombre: 'Ana', precioCent: 4840, fondoCent: 2420, duracionHoras: 2, codigo: 'AR-1' }
  assert.deepEqual(datosParaMedir(r), { importeCent: 4840, horas: 2 })
  assert.deepEqual(datosParaMedir({}), { importeCent: 0, horas: null })
})

test('medición: tipos de página de reservar', () => {
  assert.deepEqual(datosDePagina('/reservar'), { pagina: '/reservar', tipo_pagina: 'reservar' })
  assert.deepEqual(datosDePagina('/reservar/hecha?x=1'), { pagina: '/reservar/hecha', tipo_pagina: 'reserva-hecha' })
})
