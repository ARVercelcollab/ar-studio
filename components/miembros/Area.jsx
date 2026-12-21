// Área de miembros con sesión · Inicio: «Hola, …», la próxima sesión, los avisos («Para ti»),
// sus sesiones, las horas del mes (la caja marrón) y su plan. Los pagos van en su propia página
// (Pagos.jsx). Los datos llegan de datosArea() (lib/miembros/area.js) ya pasados a JSON.
import Link from 'next/link'
import Marco, { Vuelta, useRutas } from './Marco'
import ParaTi from './Avisos'
import TuPlan from './TuPlan'
import { Proxima, ProximasSesiones, SesionesPasadas } from './Sesiones'
import { Icono } from './Iconos'
import { h, fechaCorta, capital, ESTADOS_PLAN, cuotaDelPlan } from './formato'
import { deArea } from './datos'
import { FOTOS_EN_COLOR } from './decisiones'

// Barra de horas: usadas · reservadas · libres
function Barra({ horas, usadas, reservadas, restantes }) {
  const total = Number(horas) || 0
  if (!total) return null
  const reserv = Math.max(0, Number(reservadas) || 0)
  const gastadas = Math.max(0, (Number(usadas) || 0) - reserv)
  const libres = Math.max(0, Number(restantes) || 0)
  const pct = (x) => `${Math.min(100, (x / total) * 100)}%`
  return (
    <div className="mb-barra">
      <div className="ed-barra" role="img" aria-label={`De ${h(total)}: ${h(gastadas)} usadas, ${h(reserv)} reservadas y ${h(libres)} libres`}>
        {gastadas > 0 && <i className="mb-barra__usadas" style={{ width: pct(gastadas) }} />}
        {reserv > 0 && <i className="mb-barra__reservadas" style={{ width: pct(reserv) }} />}
      </div>
      <ul className="mb-barra__leyenda">
        <li><i className="mb-barra__usadas" />Usadas {h(gastadas)}</li>
        <li><i className="mb-barra__reservadas" />Reservadas {h(reserv)}</li>
        <li><i className="mb-barra__libres" />Libres {h(libres)}</li>
      </ul>
    </div>
  )
}

// La caja marrón: las horas que le quedan este mes y el botón de reservar
function TuMes({ suscripcion = {}, periodo, siguientePeriodo }) {
  const rutas = useRutas()
  const puede = suscripcion.puedeReservar !== false
  const maxSesiones = suscripcion.maxSesiones ?? periodo?.maxSesiones ?? null
  const sesionesUsadas = periodo?.sesionesUsadas ?? periodo?.sesiones ?? null
  const quedan = Number(periodo?.restantes) > 0
  const dias = Number(periodo?.diasParaCaducar)
  return (
    <section className="mb-horas" aria-labelledby="mb-horas-tit">
      <div className="mb-horas__cab">
        <h2 id="mb-horas-tit" className="ed-rot">Tus horas</h2>
        {periodo?.texto && <span>{periodo.texto}</span>}
      </div>
      {periodo ? (
        <>
          <p className="ed-cifra-xl">{h(quedan ? periodo.restantes : 0)}</p>
          <p className="mb-horas__sub">
            {quedan ? `te quedan de ${h(periodo.horas)}` : `No te quedan horas este mes · de ${h(periodo.horas)} de tu plan`}
            {periodo.ultimoDia && quedan && (
              <> · hasta el <b>{fechaCorta(periodo.ultimoDia)}</b>{dias >= 0 ? ` (${dias === 0 ? 'hoy es el último día' : dias === 1 ? 'queda 1 día' : `quedan ${dias} días`})` : ''}</>
            )}
          </p>
          <Barra {...periodo} />
          {maxSesiones && sesionesUsadas != null && <p>Sesiones este mes: {sesionesUsadas} de {maxSesiones} incluidas.</p>}
          {quedan && <p>Las horas que no uses no pasan al mes siguiente.</p>}
        </>
      ) : (
        <p className="mb-horas__vacio">{suscripcion.fechaInicio ? `Tu plan empieza el ${fechaCorta(suscripcion.fechaInicio, true)}.` : 'Aún no hay horas este mes.'}</p>
      )}
      {siguientePeriodo && (
        <p>Desde el {fechaCorta(siguientePeriodo.desde)} tienes {h(siguientePeriodo.restantes ?? siguientePeriodo.horas)}{Number(siguientePeriodo.reservadas) > 0 ? ` (ya has reservado ${h(siguientePeriodo.reservadas)})` : ' nuevas'}.</p>
      )}
      <div className="mb-horas__accion">
        {puede ? (
          <Link className="ed-btn ed-btn--claro ed-btn--grande ed-btn--ancho" href={rutas.reservar}>
            <Icono n="mas" />
            Reservar una sesión
          </Link>
        ) : (
          <>
            <button type="button" className="ed-btn ed-btn--claro ed-btn--grande ed-btn--ancho" disabled aria-describedby="mb-motivo">
              <Icono n="mas" />
              Reservar una sesión
            </button>
            {suscripcion.motivoNoReservar && <p id="mb-motivo" className="mb-horas__motivo">{suscripcion.motivoNoReservar}</p>}
          </>
        )}
      </div>
    </section>
  )
}

export default function Area(props) {
  const { miembro, suscripcion, periodo, siguientePeriodo, proximas, pasadas, avisos, cuotas, cobroAutomatico } = deArea(props)
  const aviso = props.aviso || null
  const estado = suscripcion.estadoTexto || ESTADOS_PLAN[suscripcion.estado]
  const plan = suscripcion.planNombre ? `Plan ${suscripcion.planNombre}` : 'Tu plan'
  // Arriba, el plan y el estado; debajo del saludo, el mes y lo que le queda (como la academia)
  const ante = [plan, estado].filter(Boolean).join(' · ')
  const linea = periodo?.texto ? [capital(periodo.texto), periodo.restantes != null ? `te quedan ${h(Math.max(0, periodo.restantes))}` : null].filter(Boolean).join(' · ') : null
  const puede = suscripcion.puedeReservar !== false
  return (
    <Marco activo="inicio" nombre={miembro.nombre} plan={plan} avisos={avisos.length} menuAbierto={props.menuAbierto}>
      <section className={`mb-hero${FOTOS_EN_COLOR ? '' : ' mb-gris'}`} style={{ backgroundImage: 'url(/media/portada/arco-y-planta.jpg)' }}>
        <p className="ed-ante">{ante}</p>
        <h1 className="ed-t1">Hola, <b>{miembro.nombre || 'miembro'}</b></h1>
        {linea && <p className="mb-hero__linea">{linea}</p>}
      </section>

      <Vuelta aviso={aviso} />

      <div className="ed-rejilla ed-rejilla--21 mb-inicio">
        <div className="ed-pila">
          {proximas[0] && <Proxima s={proximas[0]} />}
          <ParaTi avisos={avisos} cuotas={cuotas} api={props.api || null} />
          <ProximasSesiones sesiones={proximas} puedeReservar={puede} />
          <SesionesPasadas sesiones={pasadas} />
        </div>
        <div className="ed-pila">
          <TuMes suscripcion={suscripcion} periodo={periodo} siguientePeriodo={siguientePeriodo} />
          <TuPlan suscripcion={suscripcion} cuota={cuotaDelPlan(cuotas)} cobroAutomatico={cobroAutomatico} />
        </div>
      </div>
    </Marco>
  )
}

// Mensaje según la dirección (?reservada=…, ?cambiada=…, ?cancelada=…, ?pago=ko…)
export function avisoDeVuelta(q = {}) {
  const uno = (v) => (Array.isArray(v) ? v[0] : v)
  if (uno(q.reservada)) return { tono: 'bien', texto: 'Sesión reservada. Te hemos mandado la confirmación por correo.' }
  if (uno(q.cambiada)) return { tono: 'bien', texto: 'Sesión cambiada. Te hemos mandado la nueva hora por correo.' }
  if (uno(q.cancelada)) {
    return uno(q.usada) === '1'
      ? { tono: 'aviso', texto: 'Sesión cancelada. Como faltaban menos de 48 horas, sus horas cuentan como usadas.' }
      : { tono: 'bien', texto: 'Sesión cancelada. Sus horas vuelven a tu plan.' }
  }
  if (uno(q.pago) === 'revision') return { tono: 'aviso', texto: 'Hemos recibido el pago, pero tenemos que revisar tu sesión. Te escribimos enseguida.' }
  if (uno(q.pago) === 'espera') return { tono: 'info', texto: 'Estamos esperando la confirmación del banco. En unos minutos la verás aquí; si no, escríbenos.' }
  // La fianza con Bizum (vuelta del banco)
  if (uno(q.fianza) === 'bizum') return { tono: 'bien', texto: 'Fianza recibida con Bizum. Gracias: no tienes que hacer nada más.' }
  if (uno(q.fianza) === 'espera') return { tono: 'info', texto: 'Estamos esperando la confirmación del banco para tu fianza. En unos minutos la verás aquí.' }
  if (uno(q.fianza) === 'ko') return { tono: 'mal', texto: 'El pago de la fianza con Bizum no se ha completado y no se ha cobrado nada. Puedes intentarlo otra vez o hacer la transferencia.' }
  if (uno(q.pago) === 'ko') return { tono: 'mal', texto: 'El pago no se ha completado y la sesión aún no está reservada. Te guardamos la hora unos minutos: en «Próximas sesiones» puedes pagarla o soltarla. Si el banco te ha cobrado, escríbenos.' }
  return null
}
