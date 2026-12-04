// La próxima sesión (la caja con el día grande), las próximas sesiones (con Cambiar y Cancelar)
// y las sesiones pasadas (plegadas).
// Cada sesión: { codigo, inicio, fin, horas, horasPlan, horasExtra, precioCent, pagoEstado, estado,
//   puedeCambiar, puedeCancelar, cancelarCuentaComoUsada, textoCancelar, motivoNoCambiar }
import { useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import Dialogo from './Dialogo'
import { Icono } from './Iconos'
import { useRutas } from './Marco'
import { pedirJson, irAlTpv } from '../../lib/reservas/navegador'
import { partesSesion, textoReparto, diaCorto, fechaLarga, fechaCorta, capital, euros, h, WHATSAPP } from './formato'

// 'Jueves, 17 de diciembre' (sin el año)
const diaLargo = (fecha) => capital(fechaLarga(fecha)).replace(/ de \d{4}$/, '')

function Estado({ s, pasada = false }) {
  if (s.estado === 'pendiente') return <span className="ed-estado ed-estado--aviso">Falta pagar las horas aparte</span>
  if (s.estado === 'conflicto') return <span className="ed-estado ed-estado--aviso">La estamos revisando</span>
  if (s.estado === 'cancelada') return <span className="ed-estado">{s.cuentaComoUsada ? 'Cancelada · contó como usada' : 'Cancelada'}</span>
  if (pasada) return <span className="ed-estado ed-estado--bien">Usada</span>
  return <span className="ed-estado ed-estado--neutro">Reservada</span>
}

// «4 h del plan» · «2 h del plan + 2 h aparte · 121 € · pagadas»
function reparto(s) {
  const plan = Number(s.horasPlan) || 0
  if (s.extraTexto) return plan > 0 ? `${h(plan)} del plan + ${s.extraTexto}` : s.extraTexto
  const base = textoReparto(s)
  if (!(Number(s.precioCent) > 0)) return base
  return `${base} · ${euros(s.precioCent)}${s.pagoEstado === 'pagado' ? ' · pagadas' : s.pagoEstado ? ' · sin pagar' : ''}`
}

// La próxima sesión, en grande (lleva a su fila, más abajo)
export function Proxima({ s }) {
  const { fecha, desde, hasta } = partesSesion(s)
  if (!fecha) return null
  const [num, mes] = fechaCorta(fecha).split(' ')
  return (
    <a className="ed-caja mb-proxima" href={`#sesion-${encodeURIComponent(s.codigo)}`}>
      <span className="mb-minical" aria-hidden="true"><b>{num}</b>{mes}</span>
      <span className="mb-proxima__txt">
        <span className="ed-rot">Tu próxima sesión</span>
        <strong>{diaLargo(fecha)} · de {desde} a {hasta}</strong>
        <span className="ed-peq ed-muted">{reparto(s)}</span>
      </span>
      <Icono n="der" />
    </a>
  )
}

function Cancelar({ s, abierto, onCerrar }) {
  const router = useRouter()
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState(null)
  const { fecha, desde, hasta } = partesSesion(s)
  const usada = Boolean(s.cancelarCuentaComoUsada)
  const cerrar = () => {
    if (enviando) return
    setError(null)
    onCerrar()
  }
  const confirmar = async () => {
    setEnviando(true)
    setError(null)
    try {
      const r = await pedirJson('/api/miembros/cancelar', { method: 'POST', body: { codigo: s.codigo } })
      const cuenta = r?.cuentaComoUsada ?? usada
      router.replace(`/miembros?cancelada=${encodeURIComponent(s.codigo)}${cuenta ? '&usada=1' : ''}`)
    } catch (e) {
      setEnviando(false)
      setError(e.message)
    }
  }
  return (
    <Dialogo
      abierto={abierto}
      titulo={s.estado === 'pendiente' ? '¿Soltar esta hora?' : '¿Cancelar esta sesión?'}
      onCerrar={cerrar}
      acciones={
        <>
          <button type="button" className="ed-btn ed-btn--s ed-btn--grande" onClick={cerrar} disabled={enviando} data-foco>No, la mantengo</button>
          <button type="button" className="ed-btn ed-btn--p ed-btn--sin ed-btn--grande" onClick={confirmar} disabled={enviando}>{enviando ? 'Un momento…' : s.estado === 'pendiente' ? 'Sí, soltarla' : 'Sí, cancelarla'}</button>
        </>
      }
    >
      <p className="mb-dialogo__sesion">{capital(fechaLarga(fecha))}<br />de {desde} a {hasta}</p>
      {usada ? (
        <p className="ed-aviso ed-aviso--mal">
          <span><strong>Cuenta como usada.</strong> {s.textoCancelar || `Faltan menos de ${s.avisoCancelacionH || 48} horas: si la cancelas ahora, esas horas no vuelven a tu plan.`}</span>
        </p>
      ) : (
        <p>{s.textoCancelar || 'Las horas vuelven a tu plan y puedes reservarlas otro día.'}</p>
      )}
      {error && <p className="ed-aviso ed-aviso--mal" role="alert">{error}</p>}
    </Dialogo>
  )
}

// Sesión retenida con horas aparte sin pagar (el pago no se completó): volver a pagar.
// Se llama otra vez a reservar con el mismo hueco y el servidor reutiliza la sesión.
function PagarAhora({ s, onError }) {
  const router = useRouter()
  const [enviando, setEnviando] = useState(false)
  const marca = useRef(false)
  const pagar = async () => {
    if (enviando || marca.current) return
    marca.current = true
    const { fecha, desde, horas } = partesSesion(s)
    setEnviando(true)
    onError(null)
    try {
      const r = await pedirJson('/api/miembros/reservar', { method: 'POST', body: { fecha, desde, horas, aceptoPagoExtra: true } })
      if (r?.estado === 'pago' && r.pago) return irAlTpv(r.pago) // (el botón sigue desactivado mientras sale hacia el banco)
      router.replace(`/miembros?reservada=${encodeURIComponent(r?.codigo || s.codigo)}`)
    } catch (e) {
      marca.current = false
      setEnviando(false)
      onError(e.message)
    }
  }
  return <button type="button" className="ed-btn ed-btn--p ed-btn--chico" onClick={pagar} disabled={enviando} aria-busy={enviando}>{enviando ? 'Abriendo el pago…' : 'Pagar ahora'}</button>
}

function Sesion({ s, pasada = false }) {
  const [cancelando, setCancelando] = useState(false)
  const [error, setError] = useState(null)
  const { fecha, desde, hasta, horas } = partesSesion(s)
  const pagar = !pasada && s.estado === 'pendiente'
  const acciones = !pasada && (s.puedeCambiar || s.puedeCancelar || pagar)
  const motivo = !pasada && !s.puedeCambiar && s.motivoNoCambiar && !['pendiente', 'conflicto'].includes(s.estado)
  return (
    <li id={`sesion-${s.codigo}`} className={`mb-sesion${pasada ? ' is-pasada' : ''}${s.estado === 'cancelada' ? ' is-cancelada' : ''}`}>
      <span className="ed-filas__dia">{fecha ? capital(diaCorto(fecha)) : ''}</span>
      <div className="ed-filas__txt">
        <strong>{desde} – {hasta} · {h(horas)}</strong>
        <span className="ed-filas__s">{reparto(s)}</span>
        {motivo && <span className="ed-filas__s mb-sesion__motivo">{s.motivoNoCambiar}</span>}
      </div>
      <div className="mb-sesion__fin">
        <Estado s={s} pasada={pasada} />
        {acciones && (
          <div className="mb-sesion__acciones">
            {pagar && <PagarAhora s={s} onError={setError} />}
            {s.puedeCambiar && <Link className="ed-enl" href={`/miembros/reservar?cambiar=${encodeURIComponent(s.codigo)}`}>Cambiar</Link>}
            {s.puedeCancelar && <button type="button" className="ed-enl mb-sesion__cancelar" onClick={() => setCancelando(true)}>{s.estado === 'pendiente' ? 'Soltar la hora' : 'Cancelar'}</button>}
          </div>
        )}
      </div>
      {/* Los errores de la sesión, a todo el ancho debajo de la fila */}
      {error && <p className="ed-aviso ed-aviso--mal mb-sesion__error" role="alert">{error}</p>}
      {s.puedeCancelar && <Cancelar s={s} abierto={cancelando} onCerrar={() => setCancelando(false)} />}
    </li>
  )
}

export function ProximasSesiones({ sesiones = [], puedeReservar }) {
  const rutas = useRutas()
  return (
    <section className="ed-caja mb-caja" aria-labelledby="mb-proximas">
      <div className="ed-caja__cab">
        <h2 id="mb-proximas" className="ed-t2">Próximas sesiones</h2>
        {puedeReservar && sesiones.length > 0 && <Link className="ed-enl" href={rutas.reservar}>Reservar otra <Icono n="flecha" /></Link>}
      </div>
      {sesiones.length === 0 ? (
        <p className="ed-texto">
          No tienes sesiones reservadas.{puedeReservar ? <> <Link className="ed-enl-s" href={rutas.reservar}>Reserva la siguiente</Link>.</> : null}
        </p>
      ) : (
        <ul className="ed-filas mb-sesiones">
          {sesiones.map((s) => <Sesion key={s.codigo} s={s} />)}
        </ul>
      )}
      <p className="mb-caja__pie">
        Para cambiar o cancelar con menos de 48 horas, o si algo no te cuadra, escríbenos por <a className="ed-enl-s" href={WHATSAPP} target="_blank" rel="noopener noreferrer">WhatsApp</a>.
      </p>
    </section>
  )
}

export function SesionesPasadas({ sesiones = [] }) {
  if (!sesiones.length) return null
  return (
    <details className="ed-caja mb-caja mb-plegable">
      <summary>
        <span className="ed-t2">Sesiones pasadas</span>
        <span className="ed-n mb-plegable__n">{sesiones.length}</span>
        <Icono n="abajo" />
      </summary>
      <ul className="ed-filas mb-sesiones">
        {sesiones.map((s) => <Sesion key={s.codigo} s={s} pasada />)}
      </ul>
    </details>
  )
}
