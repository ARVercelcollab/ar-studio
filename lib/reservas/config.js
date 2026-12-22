// Reglas de las reservas por horas de AR Studio.
//
// PARA CAMBIAR PRECIOS U HORARIOS: este es el único sitio. Los precios van en
// céntimos y con IVA incluido (96,80 € = 9680). Se copiaron de Calendly el
// 07-11-2026, cuando el estudio volvió al plan Standard.

export const ZONA_HORARIA = 'Europe/Madrid'

export const REGLAS = {
  // Cada cuánto empieza un hueco (09:00, 09:30, 10:00…)
  pasoMinutos: 30,
  // Tiempo libre entre una reserva y la siguiente, para recoger y preparar el estudio.
  // Calendly dejaba 30 minutos.
  margenEntreReservasMin: 30,
  // No se puede reservar en la web con menos de estas horas de antelación (hasta el 22-12-2026
  // eran 10, como en Calendly; Carlos pidió 16 para que ninguna reserva pille por sorpresa).
  // El panel sí deja apuntar reservas con menos.
  antelacionMinimaHoras: 16,
  // Hasta cuántos días en el futuro se enseña el calendario
  horizonteDias: 180,
  // Minutos que se guarda la hora mientras el cliente paga en el TPV
  minutosRetencionPago: 20,
}

// Horario de apertura. "finde" son sábados, domingos y festivos.
export const HORARIO = {
  laborable: { abre: '09:00', cierra: '22:00' },
  finde: { abre: '09:00', cierra: '22:00' },
}

// Duraciones a la venta. Si un precio es null, esa duración no se ofrece ese tipo de día
// (los fines de semana y festivos el mínimo son 4 horas).
export const DURACIONES = [
  { horas: 2, laborable: 9680, finde: null },
  { horas: 3, laborable: 14520, finde: null },
  { horas: 4, laborable: 18392, finde: 22748 },
  { horas: 6, laborable: 27588, finde: 32670 },
  { horas: 8, laborable: 33880, finde: 41624 },
  { horas: 10, laborable: 39930, finde: 48400 },
]

// Preguntas del formulario (las mismas que tenía Calendly)
export const ACTIVIDADES = ['Fotos', 'Creación de contenido', 'Podcast', 'Taller']

// Fondos. Desde el 03-12-2026 (Carlos) se pagan AL RESERVAR, por metros: 20 € + IVA el metro, y se
// suman al carrito. Si ese día usan más metros, la diferencia se paga allí por Bizum.
export const FONDOS = [
  { id: 'no', texto: 'No', colores: [] },
  { id: 'blanco', texto: 'Sí, el fondo blanco', colores: ['blanco'] },
  { id: 'negro', texto: 'Sí, el fondo negro', colores: ['negro'] },
  { id: 'blanco-negro', texto: 'Sí, el blanco y el negro', colores: ['blanco', 'negro'] },
]
export const FONDO_METRO_CENT = 2420
export const FONDO_METROS = [1, 2, 3]
export const TEXTO_FONDOS = 'Cada metro son 20 € + IVA (24,20 €) y se suma a tu reserva. El fondo lo montas y desmontas tú. Sin suelo PVC. Si ese día usas más metros, la diferencia se paga allí por Bizum.'

// Metros de cada color que pide una reserva: { blanco: 2 } o { blanco: 1, negro: 2 }. Solo los colores del fondo elegido.
export function metrosDeFondo(fondos, metros) {
  const f = FONDOS.find((x) => x.id === fondos)
  const out = {}
  for (const color of f?.colores || []) {
    const n = Number(metros?.[color])
    if (Number.isInteger(n) && n > 0) out[color] = n
  }
  return out
}

// Lo que se paga por el fondo, en céntimos (IVA incluido)
export function fondoCent(fondos, metros) {
  return Object.values(metrosDeFondo(fondos, metros)).reduce((t, n) => t + n * FONDO_METRO_CENT, 0)
}

const m = (n) => (n === 1 ? '1 metro' : `${n} metros`)
// 'Fondo blanco · 2 metros', 'Fondo blanco (2 m) y negro (1 m)' o, sin metros apuntados, el texto de la respuesta
export function textoFondo(fondos, metros) {
  const f = FONDOS.find((x) => x.id === fondos)
  if (!f || f.id === 'no') return 'No'
  const ms = metrosDeFondo(fondos, metros)
  const colores = Object.keys(ms)
  if (!colores.length) return f.texto
  if (colores.length === 1) return `Fondo ${colores[0]} · ${m(ms[colores[0]])}`
  return `Fondo ${colores.map((c) => `${c} (${ms[c]} m)`).join(' y ')}`
}

// Equipo: todo incluido (Carlos, 03-12-2026). Se pregunta para tenerlo preparado. El kit de podcast
// está fuera de uso: se queda en la lista (retirado) solo para leer reservas antiguas.
export const EQUIPO = [
  { id: 'teleprompter', texto: 'Teleprompter' },
  { id: 'proyector', texto: 'Proyector' },
  { id: 'luz-continua', texto: 'Luz continua Nanlite Forza 150B' },
  { id: 'podcast', texto: 'Kit podcast', retirado: true },
]
export const EQUIPO_DISPONIBLE = EQUIPO.filter((e) => !e.retirado)
export const TEXTO_EQUIPO = 'Está incluido en tu reserva. Nos lo dices para tenerlo preparado cuando llegues.'
export const textoEquipo = (id) => EQUIPO.find((e) => e.id === id)?.texto || id

// Lo que hay en el estudio (sale al confirmar la reserva). La clave del WiFi NO va aquí: va en la
// variable WIFI_CLAVE de Vercel y solo sale en la página de la reserva y en el recordatorio.
export const EN_EL_ESTUDIO = ['Agua y café', 'Aire acondicionado', 'Plancha de vapor', 'Altavoz bluetooth', 'Espejo grande y silla de maquillaje', 'Burro para la ropa']
export const WIFI_RED = 'AR ESTUDIO'
export const TEXTO_PARKING = 'No tenemos parking propio, pero puedes aparcar gratis muy cerca del estudio.'

// Las normas que más importan (las enteras, en /condiciones): [lo importante, el detalle]
export const NORMAS_CLAVE = [
  ['Llega y sal a tu hora.', 'Si te pasas más de 5 minutos, se cobra media hora más (25 € + IVA entre semana, 30 € + IVA el fin de semana).'],
  ['Nada de subirse a mesas ni sofás.', 'Ni descalzo. Son 30 € + IVA.'],
  ['Los muebles se levantan, no se arrastran.', 'Las plantas, con cuidado.'],
  ['Déjalo como lo encontraste.', 'Si hace falta limpieza a fondo, son 40 € + IVA.'],
  ['No se fuma dentro.', ''],
  ['El estudio no está insonorizado.', 'Puede oírse algo de la calle.'],
]

export const ESTUDIO = {
  nombre: 'AR Studio',
  direccion: 'C/ de Sant Vicent Màrtir, 338, Jesús, 46007 València',
  mapa: 'https://maps.google.com/?q=C%2F+de+Sant+Vicent+M%C3%A0rtir%2C+338%2C+46007+Val%C3%A8ncia',
  // Dónde aparcar gratis cerca (el mismo enlace que daba el chat de la web)
  parking: 'https://maps.app.goo.gl/pZTzzvE8xrTTMCYj8',
  email: 'arstudiospain@gmail.com',
  whatsapp: '34613395533',
  whatsappVisible: '+34 613 39 55 33',
  web: 'https://www.studioar.es',
}

export function duracion(horas) {
  return DURACIONES.find((d) => d.horas === Number(horas)) || null
}

// Precio en céntimos de una duración en un tipo de día, o null si no se vende
export function precioCent(horas, tipoDia) {
  const d = duracion(horas)
  if (!d) return null
  return d[tipoDia] ?? null
}

// 2 -> '2 horas', 2.5 -> '2 h 30 min'; corto: '2 h', '2 h 30 min'
export function textoDuracion(horas, { corto = false } = {}) {
  const total = Math.round(Number(horas) * 60)
  const h = Math.floor(total / 60)
  const m = total % 60
  if (!m) return corto ? `${h} h` : h === 1 ? '1 hora' : `${h} horas`
  return h ? `${h} h ${m} min` : `${m} min`
}

export function formatoEuros(cent) {
  if (cent == null) return ''
  const euros = cent / 100
  return euros.toLocaleString('es-ES', {
    minimumFractionDigits: Number.isInteger(euros) ? 0 : 2,
    maximumFractionDigits: 2,
  }) + ' €'
}

// Política de cancelación de /condiciones: porcentaje que se devuelve según
// los días que faltan para la sesión.
export function porcentajeReembolso(inicio, ahora = new Date()) {
  const dias = (new Date(inicio).getTime() - new Date(ahora).getTime()) / 86400000
  if (dias > 30) return 100
  if (dias >= 15) return 70
  if (dias >= 7) return 50
  return 0
}

export const TEXTO_CANCELACION = [
  'Más de 30 días antes: se devuelve el 100 %.',
  'Entre 30 y 15 días antes: el 70 %.',
  'Entre 15 y 7 días antes: el 50 %.',
  'En los últimos 7 días, o si no vienes sin avisar: no hay devolución.',
  'Los cambios de fecha se piden al menos 7 días antes de la nueva fecha y dependen de la disponibilidad.',
]

// ---------- Suscripciones (planes mensuales de /planmensual) ----------
// IVA incluido, en céntimos. Al dar de alta a alguien se COPIAN a su suscripción:
// cambiar esto no toca a quien ya es miembro (sus condiciones se cambian en su ficha).
export const PLANES = {
  starter: { nombre: 'Starter', cuotaCent: 12900, horasPeriodo: 4, duracionesH: [4], sesionMinH: 4, sesionMaxH: 4, maxSesiones: 1, franja: ['14:00', '20:00'] },
  creator: { nombre: 'Creator', cuotaCent: 19900, horasPeriodo: 8, duracionesH: [4, 8], sesionMinH: 4, sesionMaxH: 8, maxSesiones: 2, franja: ['09:00', '20:00'] },
  pro: { nombre: 'Pro', cuotaCent: 34900, horasPeriodo: 16, duracionesH: null, sesionMinH: 4, sesionMaxH: 8, maxSesiones: null, franja: ['09:00', '20:00'] },
}

// Comunes a todos los planes: 72 h para reservar, 48 h para cancelar sin perder la sesión,
// 3 meses de permanencia, renovación mes a mes sin preaviso y 100 € de fianza.
export const PLAN_COMUN = { antelacionH: 72, avisoCancelacionH: 48, permanenciaMeses: 3, renovacionMeses: 1, preavisoDias: 0, fianzaCent: 10000 }

// Días para hacer la transferencia de la fianza desde que se firma el contrato
export const FIANZA_PLAZO_DIAS = 7

// Horas que no entran en el plan (fuera de su horario, finde, festivo o cuando ya no le
// quedan). Si las pide el MISMO DÍA de la sesión, la tarifa de horas no contratadas de
// /condiciones: 50 €/h + IVA entre semana y 60 €/h + IVA finde y festivos. Si las pide
// con días de antelación, la tarifa normal de la web (DURACIONES), ver tarifaWebCent.
// En el panel sale rellenado y se puede cambiar (0 = de regalo).
export const PLAN_HORA_EXTRA_CENT = { laborable: 6050, finde: 7260 }

// Precio de la web para unas horas en un tipo de día: el de la tabla si esa duración se
// vende; si no (1 h, o 2 h en finde), las horas al precio por hora de la duración más corta
// que se vende ese tipo de día.
export function tarifaWebCent(horas, tipoDia) {
  const exacto = precioCent(horas, tipoDia)
  if (exacto != null) return exacto
  const base = DURACIONES.find((d) => d[tipoDia] != null)
  return Math.round((Number(horas) * base[tipoDia]) / base.horas)
}

export const PLAN_TEXTO_CANCELACION = [
  'Reserva cada sesión con al menos 72 horas de antelación.',
  'Si cancelas o cambias una sesión con menos de 48 horas, cuenta como usada.',
  'Las horas son de cada mes: las que no uses se pierden.',
]

export const METODOS_CUOTA = [
  ['transferencia', 'Transferencia'],
  ['bizum', 'Bizum'],
  ['efectivo', 'Efectivo'],
  ['tarjeta', 'Tarjeta (datáfono o TPV)'],
  ['stripe', 'Stripe (se cobra solo)'],
  ['otro', 'Otro'],
]
