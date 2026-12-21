// Las tarjetas del índice de Ajustes y el chip de estado de cada una. Función pura: los datos
// los trae pages/admin/ajustes/index.jsx y la prueba está en tests/ajustes-apartados.test.mjs.

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`

function chipGoogle(g) {
  if (!g.configurado) return { texto: 'Sin configurar', tono: 'aviso' }
  if (g.revocado) return { texto: 'Cortada por Google', tono: 'mal' }
  if (!g.conectado) return { texto: 'Sin conectar', tono: 'aviso' }
  if (g.errores > 0) return { texto: `Conectado · ${plural(g.errores, 'sin pasar', 'sin pasar')}`, tono: 'mal', punto: true }
  if (g.pendientes > 0) return { texto: `Conectado · ${g.pendientes} pendientes`, tono: 'aviso', punto: true }
  return { texto: 'Conectado', tono: 'bien', punto: true }
}

function chipCalendly(c) {
  if (c.falta) return { texto: `Falta apuntar ${c.falta}`, tono: 'aviso' }
  if (c.sigue) return { texto: 'Al día', tono: 'bien', punto: true }
  return { texto: c.hasta ? `Hasta ${c.hasta}` : 'Ya no se cobra', tono: 'borde' }
}

function chipPersonas(a) {
  if (a.compartida) return { texto: 'Contraseña compartida', tono: 'aviso' }
  if (!a.activas) return { texto: 'Sin configurar', tono: 'aviso' }
  return { texto: plural(a.activas, 'persona activa', 'personas activas'), tono: 'borde' }
}

export function armarApartados({ nDuraciones, nPlanes, nFijos, google, calendly, nFestivos, nBloqueos, acceso = null, nClaves = 0 }) {
  const lista = [
    { href: '/admin/ajustes/reglas', icono: 'etiqueta', titulo: 'Precios y reglas', frase: 'Lo que cuesta cada sesión, el horario, las reglas de reserva y los planes mensuales.', chip: { texto: `${plural(nDuraciones, 'duración', 'duraciones')} · ${plural(nPlanes, 'plan', 'planes')}`, tono: 'borde' } },
    { href: '/admin/ajustes/fijos', icono: 'fijos', titulo: 'Gastos fijos', frase: 'Lo que se paga cada mes y se apunta solo en Movimientos.', chip: nFijos ? { texto: plural(nFijos, 'fijo activo', 'fijos activos'), tono: 'borde' } : { texto: 'Sin configurar', tono: 'aviso' } },
    { href: '/admin/ajustes/google', icono: 'calendario', titulo: 'Google Calendar', frase: 'Cada reserva entra sola en el calendario del estudio y se actualiza si cambia.', chip: chipGoogle(google) },
    { href: '/admin/ajustes/calendly', icono: 'calendly', titulo: 'Calendly', frase: 'Lo cobrado por Calendly cada mes y la importación de reservas.', chip: chipCalendly(calendly) },
    { href: '/admin/ajustes/festivos', icono: 'festivo', titulo: 'Festivos', frase: 'Días que se reservan como fin de semana: mínimo 4 horas y precio de finde.', chip: nFestivos ? { texto: plural(nFestivos, 'festivo', 'festivos'), tono: 'borde' } : { texto: 'Sin configurar', tono: 'aviso' } },
    { href: '/admin/ajustes/bloqueos', icono: 'bloqueo', titulo: 'Bloqueos', frase: 'Horas en las que nadie puede reservar: grabaciones propias, vacaciones…', chip: { texto: nBloqueos ? plural(nBloqueos, 'próximo', 'próximos') : 'Ninguno próximo', tono: 'borde' } },
  ]
  if (acceso) lista.push({ href: '/admin/ajustes/personas', icono: 'personas', titulo: 'Personas con acceso', frase: 'Quién entra al panel, cada una con su correo y su contraseña.', chip: chipPersonas(acceso) })
  lista.push(
    { href: '/admin/ajustes/agentes', icono: 'agentes', titulo: 'Agentes IA', frase: 'Claves para que Claude u otra IA use el panel por ti.', chip: { texto: nClaves ? plural(nClaves, 'clave activa', 'claves activas') : 'Sin claves', tono: 'borde' } },
    { href: '/admin/ajustes/historial', icono: 'historial', titulo: 'Historial', frase: 'Quién cambió qué, cuándo y por qué.', chip: { texto: 'Quién hizo qué', tono: 'borde' } },
  )
  return lista
}
