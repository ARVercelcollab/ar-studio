// SOLO PARA LA PÁGINA DE MUESTRA (pages/miembros/muestra-local.jsx): datos inventados con la
// forma de datosArea() y datosReservar(), y una API falsa para recorrer el reservador y los
// primeros pasos (no guarda ni cobra nada). El plan de la muestra es el Creator de verdad
// (PLANES.creator): 8 h al mes, 2 sesiones de 4 u 8 h, de 09:00 a 20:00.
// Nombres, correos, DNI e IBAN de mentira: el repositorio es público.
import { sumarDias, diaSemana, minutosDeHora, horaDeMinutos } from '../../lib/reservas/tiempo'
import { PLANES, PLAN_COMUN, FIANZA_PLAZO_DIAS, formatoEuros } from '../../lib/reservas/config'

// Los casos, en el orden en que los vive una persona nueva (las capturas van numeradas igual)
export const CASOS = {
  alta: 'Hazte miembro',
  'alta-pagado': 'Vuelta del banco',
  'bienvenida-0': 'Bienvenida',
  'bienvenida-1': 'Bienvenida (1 hecho)',
  'bienvenida-2': 'Bienvenida (2 hechos)',
  datos: 'Tus datos',
  'contrato-firmar': 'Firma tu contrato',
  'fianza-paso': 'Tu fianza',
  'fianza-paso-ko': 'Tu fianza (Bizum sin completar)',
  'fianza-paso-tarde': 'Tu fianza (fuera de plazo)',
  'listo-bizum': '¡Listo! (Bizum)',
  'listo-transferencia': 'Transferencia en camino',
  'listo-luego': 'Fianza para luego',
  'reservar-fianza': 'Reservar sin la fianza',
  'reservar-primera': 'Primera sesión',
  'primera-hecha': 'Primera sesión reservada',
  normal: 'Normal',
  menu: 'Menú del móvil',
  'fianza-bizum': 'Fianza pagada con Bizum',
  'fianza-avisada': 'Fianza: «ya la he hecho»',
  'fianza-tarde': 'Fianza fuera de plazo',
  'sin-horas': 'Sin horas',
  impago: 'Cuota sin pagar',
  contrato: 'Contrato por firmar',
  fianza: 'Fianza pendiente',
  usada: 'Cancelar cuenta como usada',
  'pago-ko': 'Pago sin completar',
  pagos: 'Pagos',
  'pagos-pendiente': 'Pagos con contrato y fianza',
  'pagos-fianza': 'Pagos con la fianza pendiente',
  entrada: 'Entrada (sin sesión)',
  entrar: 'Enlace del correo',
  reservar: 'Reservar',
  'reservar-extra': 'Reservar con horas aparte',
  cambiar: 'Cambiar una sesión',
}

// Días en que no hay plan: fin de semana y, en la muestra, estos festivos (los de verdad están en el panel)
const cerrado = (f) => [0, 6].includes(diaSemana(f)) || ['12-25', '01-01', '01-06'].includes(f.slice(5))

// Siguiente día de lunes a viernes a partir de «desde» (incluido) + n días laborables
function laborable(desde, n = 0) {
  let f = desde
  let vistos = -1
  for (;;) {
    if (!cerrado(f)) vistos++
    if (vistos >= n) return f
    f = sumarDias(f, 1)
  }
}

const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const DIAS_LARGOS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']

// Como aSesion() del servidor
function sesion(codigo, fecha, desde, horas, extra = {}) {
  const hasta = horaDeMinutos(minutosDeHora(desde) + horas * 60)
  return {
    codigo, fecha, fechaTexto: `${DIAS_LARGOS[diaSemana(fecha)]} ${Number(fecha.slice(8))} de ${MESES_LARGOS[Number(fecha.slice(5, 7)) - 1]}`,
    desde, hasta, horas, horasPlan: horas, horasExtra: 0, extraTexto: null, estado: 'confirmada',
    puedeCambiar: true, puedeCancelar: true, motivoNoCambiar: null, cancelarCuentaComoUsada: false,
    textoCancelar: 'Las horas vuelven a tu plan.', ...extra,
  }
}

export function datosMuestra(casoPedido, hoy) {
  // Las páginas de pagos usan los datos de «Normal» y de «Contrato por firmar»
  const caso = { pagos: 'normal', 'pagos-pendiente': 'contrato', 'pagos-fianza': 'fianza' }[casoPedido] || casoPedido
  const desde = sumarDias(hoy, -9)
  const ultimoDia = sumarDias(hoy, 20)
  const proxima = laborable(sumarDias(hoy, 4))
  const otra = laborable(sumarDias(hoy, 11))
  const manana = laborable(sumarDias(hoy, 1))
  const sinHoras = caso === 'sin-horas'
  // Con la fianza (o el contrato) pendiente aún no ha podido reservar: sin sesiones y con sus horas enteras
  const nueva = ['fianza', 'fianza-avisada', 'fianza-tarde', 'contrato'].includes(caso)
  const periodo = {
    texto: `${Number(desde.slice(8))} ${MES[Number(desde.slice(5, 7)) - 1]} – ${Number(ultimoDia.slice(8))} ${MES[Number(ultimoDia.slice(5, 7)) - 1]}`,
    desde, hasta: sumarDias(ultimoDia, 1), ultimoDia, horas: 8,
    usadas: nueva ? 0 : sinHoras ? 8 : 4, reservadas: nueva ? 0 : sinHoras ? 8 : 4, restantes: nueva ? 8 : sinHoras ? 0 : 4, diasParaCaducar: 20,
    sesionesUsadas: nueva ? 0 : sinHoras ? 2 : 1,
  }
  const proximas = nueva
    ? []
    : caso === 'pago-ko'
    ? [sesion('AR-7KQ2MP', proxima, '10:00', 4), sesion('AR-2WX9QL', otra, '09:00', 8, { horasPlan: 0, horasExtra: 8, extraTexto: '8 h aparte · 484 € · sin pagar', estado: 'pendiente', puedeCambiar: false, motivoNoCambiar: 'Falta pagar las horas aparte.', textoCancelar: 'Se suelta la hora y no se cobra nada.' })]
    : caso === 'usada'
    ? [sesion('AR-7KQ2MP', manana, '10:00', 4, { cancelarCuentaComoUsada: true, puedeCambiar: false, motivoNoCambiar: 'Faltan menos de 48 horas: para cambiarla, escríbenos.', textoCancelar: 'Faltan menos de 48 horas para la sesión: si la cancelas ahora, sus 4 horas cuentan como usadas y no vuelven a tu plan.' })]
    : sinHoras
      ? [sesion('AR-7KQ2MP', proxima, '10:00', 4), sesion('AR-9TR4WD', otra, '09:30', 8, { horasPlan: 4, horasExtra: 4, extraTexto: '4 h aparte · 242 € · pagadas', puedeCambiar: false, puedeCancelar: false, motivoNoCambiar: 'Tiene horas aparte: escríbenos para cambiarla.' })]
      : [sesion('AR-7KQ2MP', proxima, '10:00', 4)]
  const pasadas = nueva ? [] : [
    sesion('AR-3HD8NC', laborable(sumarDias(hoy, -13)), '11:00', 4, { puedeCambiar: false, puedeCancelar: false, motivoNoCambiar: 'Ya ha pasado.' }),
    sesion('AR-5PL2XV', laborable(sumarDias(hoy, -20)), '09:00', 4, { puedeCambiar: false, puedeCancelar: false, motivoNoCambiar: 'Ya ha pasado.' }),
  ]
  const avisos = []
  if (caso === 'impago') avisos.push({ tipo: 'impago', titulo: 'Tienes una cuota sin pagar', texto: 'La cuota del 11 nov (199 €) está sin pagar: hasta pagarla no puedes usar el estudio.', enlace: '/miembros/muestra-local?caso=impago', textoEnlace: 'Pagar la cuota', transferencia: null })
  if (caso === 'contrato') avisos.push({ tipo: 'contrato', titulo: 'Firma tu contrato', texto: 'Para empezar a reservar, firma tu contrato. Son dos minutos y lo puedes hacer desde el móvil.', enlace: '/miembros/muestra-local?caso=contrato', textoEnlace: 'Firmar el contrato', transferencia: null })
  // La fianza: por Bizum (al momento) o por transferencia, con su plazo
  const limite = caso === 'fianza-tarde' ? sumarDias(hoy, -2) : sumarDias(hoy, 5)
  const limiteTexto = `${Number(limite.slice(8))} ${MES[Number(limite.slice(5, 7)) - 1]}`
  const transferencia = { iban: 'ES00 0000 0000 0000 0000 0000', titular: 'Titular de ejemplo', importeTexto: FIANZA, concepto: 'Fianza SUS-MUESTRA' }
  if (caso === 'fianza' || caso === 'contrato') avisos.push({ tipo: 'fianza', bizum: true, titulo: `Falta la fianza de ${FIANZA}`, texto: `Págala con Bizum o haz la transferencia antes del ${limiteTexto}. Cuando la tengamos podrás reservar. Se devuelve al terminar tu suscripción si el estudio y el equipo quedan bien.`, enlace: null, textoEnlace: null, transferencia })
  if (caso === 'fianza-avisada') avisos.push({ tipo: 'fianza', tono: 'info', avisada: true, titulo: 'Estamos comprobando tu fianza', texto: `Nos dijiste que hiciste la transferencia el ${Number(hoy.slice(8))} ${MES[Number(hoy.slice(5, 7)) - 1]}. En cuanto nos llegue te avisamos por correo y ya podrás reservar.`, enlace: null, textoEnlace: null, transferencia: null })
  if (caso === 'fianza-tarde') avisos.push({ tipo: 'fianza', tono: 'mal', bizum: true, fuera: true, titulo: `Falta la fianza de ${FIANZA}`, texto: `El plazo acabó el ${limiteTexto}. Págala con Bizum o haz la transferencia cuanto antes: cuando la tengamos podrás reservar.`, enlace: null, textoEnlace: null, transferencia })
  const suscripcion = {
    codigo: 'SUS-MUESTRA', planNombre: 'Creator', estado: 'activa', fechaInicio: nueva ? desde : sumarDias(desde, -61), ultimoDia: null,
    estadoTexto: 'Activa',
    condiciones: CONDICIONES,
    franjaDesde: CREATOR.franja[0], franjaHasta: CREATOR.franja[1], duraciones: CREATOR.duracionesH, antelacionH: PLAN_COMUN.antelacionH, avisoCancelacionH: PLAN_COMUN.avisoCancelacionH, maxSesiones: CREATOR.maxSesiones,
    puedeReservar: !sinHoras && !nueva && caso !== 'impago',
    motivoNoReservar: sinHoras ? 'Ya has reservado todas las horas de este mes. Desde el día de tu próxima cuota tendrás horas nuevas.' : caso === 'impago' ? 'Tienes sin pagar la cuota del 11 nov (199 €): cuando la pagues podrás reservar.' : caso === 'contrato' ? 'Firma tu contrato para empezar a reservar.' : caso === 'fianza-avisada' ? 'Estamos comprobando tu fianza: en cuanto nos llegue te avisamos por correo y ya podrás reservar.' : nueva ? `Para reservar falta tu fianza de ${FIANZA}. La dejas desde el inicio de tu área.` : null,
  }
  const cuota = (n, d, estado, extra = {}) => ({
    id: n, periodoTexto: `${Number(d.slice(8))} ${MES[Number(d.slice(5, 7)) - 1]} – ${Number(sumarDias(d, 29).slice(8))} ${MES[Number(sumarDias(d, 29).slice(5, 7)) - 1]}`,
    importeTexto: '199 €', estado, estadoTexto: estado === 'pagada' ? `Pagada el ${Number(d.slice(8))} ${MES[Number(d.slice(5, 7)) - 1]}` : 'Sin pagar',
    factura: estado === 'pagada' ? { id: 900 + n, numero: `AR-W-2026-00${30 + n}`, url: '#factura' } : null, enlacePago: null, ...extra,
  })
  const siguiente = sumarDias(ultimoDia, 1)
  const cuotas = [
    cuota(4, siguiente, 'proxima', { estadoTexto: `Se cobra sola el ${Number(siguiente.slice(8))} ${MES[Number(siguiente.slice(5, 7)) - 1]}` }),
    cuota(3, desde, caso === 'impago' ? 'pendiente' : 'pagada', caso === 'impago' ? { enlacePago: '/miembros/muestra-local?caso=impago' } : {}),
    ...(nueva ? [] : [cuota(2, sumarDias(desde, -30), 'pagada'), cuota(1, sumarDias(desde, -61), 'pagada')]),
  ]
  return {
    nombre: 'Lucía',
    email: 'lucia@ejemplo.com',
    suscripcion,
    periodo,
    proximas,
    pasadas,
    avisos,
    cuotas,
    facturasSesiones: sinHoras ? [{ id: 950, numero: 'AR-S-2026-0007', fechaTexto: `${Number(sumarDias(hoy, -2).slice(8))} ${MES[Number(sumarDias(hoy, -2).slice(5, 7)) - 1]}`, importeTexto: '121 €', url: '#factura' }] : [],
    contrato: caso === 'contrato' ? { estado: 'pendiente', url: null, enlaceFirmar: '/miembros/muestra-local?caso=contrato-firmar' } : { estado: 'firmado', firmadoEn: nueva ? desde : sumarDias(desde, -61), url: '#contrato', enlaceFirmar: null },
    tarjeta: { ultimos: '4242', caduca: '12/28', cobroAutomatico: true },
  }
}

const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic']
const CREATOR = PLANES.creator
const FIANZA = formatoEuros(PLAN_COMUN.fianzaCent)
// Como condicionesCortas() del servidor, con el Creator de verdad
const CONDICIONES = [
  `${CREATOR.horasPeriodo} h al mes`,
  `${CREATOR.maxSesiones} sesiones de ${CREATOR.duracionesH.join(' u ')} h al mes`,
  `De lunes a viernes, de ${CREATOR.franja[0]} a ${CREATOR.franja[1]}`,
  `Reserva con ${PLAN_COMUN.antelacionH} h de antelación`,
  `Cambia o cancela con ${PLAN_COMUN.avisoCancelacionH} h de antelación`,
  'Las horas que no uses en el mes se pierden',
]
const fechaCortita = (f) => `${Number(f.slice(8))} ${MES[Number(f.slice(5, 7)) - 1]}`

// ---------- Primeros pasos y «Hazte miembro» (datos inventados) ----------

// Los cuatro pasos de la caja «Tus primeros pasos», con «hechos» ya hechos (0 a 3)
export function pasosMuestra(hechos, hoy) {
  const limite = sumarDias(hoy, FIANZA_PLAZO_DIAS)
  const firmado = hechos >= 2
  const pasos = [
    { clave: 'datos', titulo: 'Tus datos para el contrato', detalle: 'DNI, dirección y, si la quieres, factura a empresa', minutos: 3, boton: 'Empezar con tus datos' },
    { clave: 'contrato', titulo: 'Firma tu contrato', detalle: 'Léelo y fírmalo con el dedo', minutos: 2, boton: 'Seguir: firma tu contrato' },
    { clave: 'fianza', titulo: 'Tu fianza', detalle: firmado ? `Bizum o transferencia · ${FIANZA} antes del ${fechaCortita(limite)}` : `Bizum o transferencia · ${FIANZA}; tienes ${FIANZA_PLAZO_DIAS} días desde que firmes`, minutos: 2, boton: 'Seguir: tu fianza' },
    { clave: 'primera', titulo: 'Reserva tu primera sesión', detalle: 'Elige día y hora con las horas de tu plan', minutos: 2, boton: null },
  ].map((p, i) => ({ ...p, hecho: i < hechos }))
  const siguiente = pasos.find((p) => !p.hecho) || null
  return { pasos, hechos, total: pasos.length, siguienteClave: siguiente?.clave || null, boton: siguiente?.boton || null }
}

// Lo que pinta cada pantalla de los primeros pasos y de «Hazte miembro»
export function primerosPasosMuestra(caso, hoy) {
  const area = datosMuestra('normal', hoy)
  if (caso.startsWith('bienvenida-')) {
    return {
      nombre: 'Lucía', planNombre: 'Creator', horasTexto: `${CREATOR.horasPeriodo} h`,
      claves: CONDICIONES.slice(1),
      pp: pasosMuestra(Number(caso.slice(-1)), hoy),
    }
  }
  const persona = { nombre: 'Lucía', apellidos: 'Martín Gil', telefono: '600 000 000', documento: '00000000T', direccion: 'Calle de Ejemplo 1, 46001 Valencia', email: 'lucia@ejemplo.com' }
  if (caso === 'datos') return { inicial: { nombre: persona.nombre, apellidos: persona.apellidos, telefono: persona.telefono } }
  if (caso === 'contrato-firmar') return { persona, factura: null, estudio: { nombre: 'Titular de ejemplo', nif: null }, iban: 'ES00 0000 0000 0000 0000 0000', codigo: 'SUS-MUESTRA' }
  if (caso.startsWith('fianza-paso')) {
    const tarde = caso === 'fianza-paso-tarde'
    const limite = tarde ? sumarDias(hoy, -2) : sumarDias(hoy, FIANZA_PLAZO_DIAS)
    return {
      importeCent: PLAN_COMUN.fianzaCent, importeTexto: FIANZA, limite, fuera: tarde, codigo: 'SUS-MUESTRA',
      iban: 'ES00 0000 0000 0000 0000 0000', titular: 'Titular de ejemplo', bizum: true, estado: caso === 'fianza-paso-ko' ? 'ko' : null,
    }
  }
  if (caso.startsWith('listo-')) {
    return {
      horasTexto: `${CREATOR.horasPeriodo} h`, restantesTexto: `${CREATOR.horasPeriodo} h`, periodoTexto: area.periodo.texto,
      fianzaBizum: caso === 'listo-bizum', fianzaPendiente: caso !== 'listo-bizum', fianzaAvisada: caso === 'listo-transferencia', fianzaTexto: FIANZA,
    }
  }
  return {}
}

export function reservarMuestra(caso, hoy) {
  const area = datosMuestra('normal', hoy)
  const primera = caso === 'reservar-primera' || caso === 'primera-hecha'
  // Primera sesión: día y hora ya elegidos, para ver el botón final («Reservar el … de … a …»)
  let dia = laborable(sumarDias(hoy, 5))
  if (Number(dia.slice(8)) % 7 === 3) dia = laborable(dia, 1) // ese día la API de muestra no tiene huecos
  return {
    nombre: 'Lucía',
    planNombre: 'Creator',
    franjaDesde: CREATOR.franja[0],
    franjaHasta: CREATOR.franja[1],
    duraciones: CREATOR.duracionesH.map((x) => ({ horas: x, texto: `${x} h` })),
    duracionPorDefecto: 4,
    desde: sumarDias(hoy, 3),
    hasta: sumarDias(hoy, 50),
    periodos: [
      { numero: 3, texto: area.periodo.texto, ultimoDia: area.periodo.ultimoDia, horas: CREATOR.horasPeriodo, restantes: primera || caso === 'reservar-fianza' ? CREATOR.horasPeriodo : 4 },
      { numero: 4, texto: 'mes siguiente', ultimoDia: sumarDias(area.periodo.ultimoDia, 30), horas: CREATOR.horasPeriodo, restantes: CREATOR.horasPeriodo },
    ],
    pagoExtraDisponible: !caso.startsWith('cambiar'),
    cambiando: caso === 'cambiar' ? area.proximas[0] : null,
    primera,
    eleccion: primera ? { fecha: dia, hora: '10:00', hecho: caso === 'primera-hecha', restantes: CREATOR.horasPeriodo - 4 } : null,
    puedeReservar: caso !== 'reservar-fianza',
    motivoNoReservar: caso === 'reservar-fianza' ? `Para reservar falta tu fianza de ${FIANZA}. La dejas desde el inicio de tu área.` : null,
    dejarFianza: caso === 'reservar-fianza',
  }
}

// API falsa del reservador (en el navegador)
export function apiMuestra(caso) {
  const espera = (x) => new Promise((r) => setTimeout(() => r(x), 250))
  return {
    dias: ({ desde, hasta }) => {
      const dias = []
      for (let f = desde; f <= hasta; f = sumarDias(f, 1)) {
        if (cerrado(f)) continue
        dias.push({ fecha: f, huecos: Number(f.slice(8)) % 7 === 3 ? 0 : 4 })
      }
      return espera({ dias })
    },
    huecos: ({ horas }) => {
      const lista = []
      for (let m = minutosDeHora(CREATOR.franja[0]); m + horas * 60 <= minutosDeHora(CREATOR.franja[1]); m += 30) lista.push(horaDeMinutos(m))
      return espera({ huecos: lista.filter((x) => x !== '12:30') })
    },
    comprobar: ({ horas }) => {
      const quedan = caso === 'reservar-primera' || caso === 'primera-hecha' ? CREATOR.horasPeriodo : 4
      if (horas > quedan) {
        // Lo que no cabe en el plan va aparte, a la tarifa de entre semana (PLAN_HORA_EXTRA_CENT)
        return espera({ ok: true, errores: [], notas: [], horasPlan: quedan, horasExtra: horas - quedan, precioExtraCent: 6050 * (horas - quedan), restantesDespues: 0 })
      }
      return espera({ errores: [], notas: [], horasPlan: horas, horasExtra: 0, precioExtraCent: 0, restantesDespues: quedan - horas })
    },
    reservar: () => espera({ estado: 'confirmada', codigo: 'AR-MUESTRA' }),
    cambiar: ({ codigo }) => espera({ estado: 'confirmada', codigo }),
    // Primeros pasos: no guardan nada; solo dicen a qué caso de la muestra ir después
    datos: () => espera({ ok: true }),
    firmar: () => espera({ ok: true, siguiente: '/miembros/muestra-local?caso=fianza-paso' }),
    // Bizum: en vez del banco, como si ya hubiera pagado. «Ya la he hecho» y «La haré luego»: «¡Listo!» sin poder reservar aún
    fianza: ({ accion, origen, hecha }) => espera({
      ok: true,
      siguiente: accion !== 'bizum' ? `/miembros/muestra-local?caso=${hecha ? 'listo-transferencia' : 'listo-luego'}` : origen === 'area' ? '/miembros/muestra-local?caso=fianza-bizum' : '/miembros/muestra-local?caso=listo-bizum',
    }),
    // Hazte miembro: en vez del banco, la vuelta del banco de la muestra
    alta: () => espera({ ok: true, siguiente: '/miembros/muestra-local?caso=alta-pagado' }),
  }
}
