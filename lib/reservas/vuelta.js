// Vuelta del banco de una reserva hecha en la web: antes de enseñar la reserva, el cliente pasa un
// momento por la página pública /reservar/hecha, que la cuenta en Google Analytics y en Meta (con
// el mismo permiso de cookies que el resto de la web) y le lleva a su reserva.
//
// La dirección de la reserva (/reserva/<código>) es la llave de su página (datos, WiFi, factura):
// nunca pasa por una página con medición, ni en la dirección ni como página anterior. Viaja en una
// cookie HttpOnly de pocos minutos que solo lee el servidor (/api/pagos/vuelta/seguir).

export const COOKIE_VUELTA = 'ars_vuelta'
export const MINUTOS_VUELTA = 10

const TOKEN = /^[A-Za-z0-9_-]{20,100}$/

// Cuenta como reserva hecha: vuelve bien del banco y es un alquiler de la web (no la sesión de un
// miembro, que va a su área) que ya está confirmado o a la espera del aviso del banco.
export function cuentaComoReserva(reserva, resultado) {
  return resultado === 'ok' && reserva?.origen === 'web' && ['confirmada', 'pendiente'].includes(reserva.estado)
}

export function cookieVuelta(token, { segura = false, maxAge = MINUTOS_VUELTA * 60 } = {}) {
  const valor = token && TOKEN.test(token) ? token : ''
  const partes = [`${COOKIE_VUELTA}=${valor}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${valor ? maxAge : 0}`]
  if (segura) partes.push('Secure')
  return partes.join('; ')
}

// El código de la reserva guardado en la cookie de la vuelta (o null)
export function tokenDeVuelta(cabeceraCookie) {
  for (const trozo of String(cabeceraCookie || '').split(';')) {
    const i = trozo.indexOf('=')
    if (i < 0 || trozo.slice(0, i).trim() !== COOKIE_VUELTA) continue
    const valor = trozo.slice(i + 1).trim()
    return TOKEN.test(valor) ? valor : null
  }
  return null
}

// Lo único que sabe la página pública: cuánto se ha pagado (estudio y fondo, IVA incluido) y cuántas horas
export function datosParaMedir(reserva) {
  return {
    importeCent: Math.max(0, Math.round(Number(reserva?.precioCent) || 0)),
    horas: Number(reserva?.duracionHoras) || null,
  }
}

export const cookieSegura = () => Boolean(process.env.VERCEL) || process.env.NODE_ENV === 'production'
