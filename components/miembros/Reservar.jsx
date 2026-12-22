// Reservar (o cambiar) una sesión del plan: duración, día, hora y resumen.
// Datos de datosReservar() (lib/miembros/area.js), pasados por deReservar() (./datos)
// Las consultas van a /api/miembros/{dias,huecos,comprobar,reservar,cambiar}; la página de muestra
// le pasa `api` con respuestas inventadas para revisar el diseño sin servidor.
import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { pedirJson, irAlTpv } from '../../lib/reservas/navegador'
import { fechaMadrid, diaSemana, nombreMes } from '../../lib/reservas/tiempo'
import { h, euros, horaFin, fechaLarga, fechaCorta, capital, partesSesion, diaCorto, WHATSAPP } from './formato'
import Horas from '../reservas/Horas'
import Marco, { useRutas } from './Marco'
import { Icono } from './Iconos'
import { deReservar } from './datos'

const SEMANA = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
const dos = (n) => String(n).padStart(2, '0')
const qs = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v != null && v !== '')).toString()

function diasDelMes(mes) {
  const [y, m] = mes.split('-').map(Number)
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return Array.from({ length: n }, (_, i) => `${mes}-${dos(i + 1)}`)
}
function moverMes(mes, delta) {
  const [y, m] = mes.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + delta, 1))
  return `${d.getUTCFullYear()}-${dos(d.getUTCMonth() + 1)}`
}

export const API_MIEMBROS = {
  dias: (p) => pedirJson(`/api/miembros/dias?${qs(p)}`),
  huecos: (p) => pedirJson(`/api/miembros/huecos?${qs(p)}`),
  comprobar: (b) => pedirJson('/api/miembros/comprobar', { method: 'POST', body: b }),
  reservar: (b) => pedirJson('/api/miembros/reservar', { method: 'POST', body: b }),
  cambiar: (b) => pedirJson('/api/miembros/cambiar', { method: 'POST', body: b }),
}

// { dias: [{fecha, huecos}] } o { dias: { 'AAAA-MM-DD': n } } -> { fecha: n }
function mapaDias(r) {
  const d = r?.dias
  if (Array.isArray(d)) return Object.fromEntries(d.map((x) => (typeof x === 'string' ? [x, 1] : [x.fecha, Number(x.huecos ?? 1)])))
  return d && typeof d === 'object' ? d : {}
}

function Lista({ items, tono }) {
  if (!items?.length) return null
  return (
    <ul className={`mb-mensajes mb-mensajes--${tono}`}>
      {items.map((x, i) => (
        <li key={`${x.codigo || ''}${i}`}>
          {x.texto || x}
          {/* Otra sesión suya esperando el pago: enlace para ir a ella en su área */}
          {x.codigo === 'retenida' && x.sesion && <> <Link className="ed-enl-s" href={`/miembros#sesion-${encodeURIComponent(x.sesion)}`}>Ir a esa sesión</Link></>}
        </li>
      ))}
    </ul>
  )
}

// primera: la primera sesión, desde «¡Listo!» de los primeros pasos
function Hecho({ hecho, cambiando, primera = false, onOtra }) {
  const rutas = useRutas()
  return (
    <section className="ed-fin mb-hecho" aria-live="polite">
      <p className="ed-fin__check" aria-hidden="true"><Icono n="ok" /></p>
      <p className="ed-ante">{capital(fechaLarga(hecho.fecha))} · de {hecho.desde} a {hecho.hasta}</p>
      <h1 className="ed-t1">{cambiando ? <>Sesión <b>cambiada</b></> : primera ? <>Tu primera sesión, <b>reservada</b></> : <>Sesión <b>reservada</b></>}</h1>
      {hecho.restantes != null && (Number(hecho.restantes) > 0
        ? <p className="mb-hecho__txt">Te quedan <strong>{h(hecho.restantes)}</strong> de tu plan este mes.</p>
        : <p className="mb-hecho__txt">Con esta, ya tienes reservadas todas las horas de tu plan de este mes.</p>)}
      <p className="ed-nota">Te hemos mandado la confirmación por correo{hecho.codigo ? ` (${hecho.codigo})` : ''}.</p>
      <div className="mb-hecho__acciones">
        <Link className="ed-btn ed-btn--p ed-btn--sin ed-btn--grande" href={rutas.inicio}>{primera ? 'Ir a mi área' : 'Volver a mi área'}</Link>
        {!cambiando && <button type="button" className="ed-btn ed-btn--s ed-btn--grande" onClick={onOtra}>Reservar otra</button>}
      </div>
    </section>
  )
}

export default function Reservar(props) {
  const api = props.api || API_MIEMBROS
  const { planNombre, duraciones, horasIniciales, primerDia, ultimoDia, periodos, cambiando, franjaDesde, franjaHasta, antelacionH, puedeReservar, motivoNoReservar, dejarFianza } = deReservar(props)
  const rutas = useRutas()
  const plan = planNombre ? `Plan ${planNombre}` : 'Tu plan'
  const original = cambiando ? partesSesion(cambiando) : null
  const [horas, setHoras] = useState(horasIniciales)
  // eleccion (solo la muestra): día y hora ya elegidos y, con hecho, la pantalla del final
  const eleccion = props.eleccion || null
  const [mes, setMes] = useState(() => (eleccion?.fecha || primerDia || fechaMadrid(new Date())).slice(0, 7))
  const [dias, setDias] = useState({})
  const [cargandoDias, setCargandoDias] = useState(false)
  const [fecha, setFecha] = useState(eleccion?.fecha || null)
  const [libres, setLibres] = useState(null)
  const [hora, setHora] = useState(eleccion?.hora || null)
  const [revision, setRevision] = useState(null)
  const [revisando, setRevisando] = useState(false)
  const [error, setError] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const enviandoRef = useRef(false)
  const [hecho, setHecho] = useState(() => (eleccion?.hecho ? { fecha: eleccion.fecha, desde: eleccion.hora, hasta: horaFin(eleccion.hora, horasIniciales), codigo: 'AR-MUESTRA', restantes: eleccion.restantes ?? null } : null))
  const [ronda, setRonda] = useState(0) // sube al empezar otra reserva: vuelve a pedir los días
  const refDia = useRef(null)
  const refResumen = useRef(null)
  const codigo = cambiando?.codigo || null
  const router = useRouter()

  const puede = puedeReservar
  // Su primera sesión (viene de «¡Listo!»): al final, «Ir a mi área»
  const primera = Boolean(props.primera || router.query?.primera === '1')
  // El botón dice lo que reserva, como en la academia: «Reservar el lun 28 dic de 10:00 a 14:00»
  const cuando = fecha && hora && horas ? `${diaCorto(fecha)} de ${hora} a ${horaFin(hora, horas)}` : null

  // Días posibles del mes visible
  useEffect(() => {
    if (!horas || !mes || !puede) return
    const lista = diasDelMes(mes)
    const desde = primerDia && lista[0] < primerDia ? primerDia : lista[0]
    const hasta = ultimoDia && lista.at(-1) > ultimoDia ? ultimoDia : lista.at(-1)
    if (desde > hasta) return setDias({})
    let vivo = true
    setCargandoDias(true)
    api.dias({ desde, hasta, horas, codigo })
      .then((r) => vivo && setDias(mapaDias(r)))
      .catch((e) => vivo && setError(e.message))
      .finally(() => vivo && setCargandoDias(false))
    return () => {
      vivo = false
    }
  }, [horas, mes, primerDia, ultimoDia, codigo, puede, ronda]) // eslint-disable-line react-hooks/exhaustive-deps

  // Horas libres del día
  useEffect(() => {
    if (!horas || !fecha) return
    let vivo = true
    setLibres(null)
    api.huecos({ fecha, horas, codigo })
      .then((r) => vivo && setLibres(r?.huecos || r?.horas || []))
      .catch((e) => vivo && setError(e.message))
    return () => {
      vivo = false
    }
  }, [horas, fecha, codigo]) // eslint-disable-line react-hooks/exhaustive-deps

  // Resumen de la hora elegida (horas del plan, aparte, lo que le quedará)
  useEffect(() => {
    if (!horas || !fecha || !hora) return setRevision(null)
    let vivo = true
    setRevisando(true)
    setRevision(null)
    api.comprobar({ fecha, desde: hora, horas, codigo })
      .then((r) => vivo && setRevision(r))
      .catch((e) => vivo && setError(e.message))
      .finally(() => vivo && setRevisando(false))
    return () => {
      vivo = false
    }
  }, [horas, fecha, hora, codigo]) // eslint-disable-line react-hooks/exhaustive-deps

  const elegirDuracion = (x) => {
    setHoras(x)
    setFecha(null)
    setHora(null)
    setLibres(null)
    setError(null)
  }
  const elegirDia = (f) => {
    setFecha(f)
    setHora(null)
    setError(null)
    setTimeout(() => refDia.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50)
  }
  const elegirHora = (x) => {
    setHora(x)
    setError(null)
    setTimeout(() => refResumen.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 80)
  }

  const extra = Number(revision?.horasExtra) || 0
  const precioExtra = revision?.precioExtraCent ? euros(revision.precioExtraCent) : null
  const errores = revision?.errores || []
  const listo = Boolean(horas && fecha && hora && revision && !errores.length && !revisando)

  async function confirmar() {
    if (!listo || enviando || enviandoRef.current) return
    enviandoRef.current = true
    setEnviando(true)
    setError(null)
    const base = { fecha, desde: hora, horas }
    try {
      if (cambiando) {
        const r = await api.cambiar({ ...base, codigo })
        return setHecho({ fecha, desde: hora, hasta: horaFin(hora, horas), codigo: r?.codigo || codigo, restantes: r?.restantes ?? revision?.restantesDespues ?? null })
      }
      const r = await api.reservar({ ...base, aceptoPagoExtra: extra > 0, aceptoExtra: extra > 0 })
      if (r?.estado === 'pago' && r.pago) return irAlTpv(r.pago)
      setHecho({ fecha, desde: hora, hasta: horaFin(hora, horas), codigo: r?.codigo || null, restantes: r?.restantes ?? r?.restantesDespues ?? revision?.restantesDespues ?? null })
    } catch (e) {
      enviandoRef.current = false
      setEnviando(false)
      // Reglas del plan (409 'reglas'): se enseñan en la lista de errores del resumen
      if (Array.isArray(e.datos?.errores) && e.datos.errores.length) {
        setRevision((r) => ({ ...(r || {}), errores: e.datos.errores }))
      } else if (e.datos?.error === 'retenida') {
        // Tiene otra sesión esperando el pago
        setError({ texto: e.message, retenida: e.datos.codigo || null })
      } else {
        setError(e.message)
      }
      if (e.datos?.error === 'ocupada') {
        setHora(null)
        api.huecos({ fecha, horas, codigo }).then((x) => setLibres(x?.huecos || x?.horas || [])).catch(() => {})
      }
    }
  }

  const celdas = useMemo(() => {
    const lista = diasDelMes(mes)
    const vacios = (diaSemana(lista[0]) + 6) % 7
    return [...Array(vacios).fill(null), ...lista]
  }, [mes])
  const [anio, numMes] = mes.split('-').map(Number)

  // Otra reserva: se vacía todo y se vuelven a pedir los datos (las horas que le quedan han cambiado)
  const otra = () => {
    setHecho(null)
    setFecha(null)
    setHora(null)
    setLibres(null)
    setRevision(null)
    setEnviando(false)
    enviandoRef.current = false
    setDias({})
    setRonda((n) => n + 1)
    router.replace(router.asPath, undefined, { scroll: true })
  }

  const marco = (hijos) => <Marco activo="reservar" nombre={props.nombre} plan={plan}>{hijos}</Marco>
  if (hecho) return marco(<Hecho hecho={hecho} cambiando={Boolean(cambiando)} primera={primera} onOtra={otra} />)

  // Lo de arriba: lo que le queda del mes (o la sesión que cambia) y su franja
  const actual = periodos[0] || null
  const franja = franjaDesde && franjaHasta ? `de lunes a viernes, de ${franjaDesde} a ${franjaHasta}` : null
  const ante = cambiando
    ? `Ahora: ${capital(fechaLarga(original.fecha))}, de ${original.desde} a ${original.hasta}`
    : [actual ? `Te quedan ${h(actual.restantes)}${actual.ultimoDia ? ` hasta el ${fechaCorta(actual.ultimoDia)}` : ''}` : null, franja].filter(Boolean).join(' · ')
  const cabecera = (
    <header className="ed-cab mb-cab">
      <div>
        {ante && <p className="ed-ante">{ante}</p>}
        <h1 className="ed-t1">{cambiando ? <>Cambia tu <b>sesión</b></> : <>Reserva tu <b>sesión</b></>}</h1>
      </div>
      <Link className="ed-enl mb-cab__volver" href={rutas.inicio}><Icono n="izq" /> Mi área</Link>
    </header>
  )

  if (!puede) {
    return marco(
      <>
        {cabecera}
        <section className="ed-caja mb-caja mb-noreserva">
          <p className="ed-aviso ed-aviso--aviso">{motivoNoReservar || 'Ahora mismo no puedes reservar desde aquí.'}</p>
          {dejarFianza && <p><Link className="ed-btn ed-btn--p" href={rutas.fianzaInicio || `${rutas.inicio}#fianza`}>Dejar la fianza</Link></p>}
          <p className="ed-texto">Si crees que es un error, escríbenos por <a className="ed-enl-s" href={WHATSAPP} target="_blank" rel="noopener noreferrer">WhatsApp</a>.</p>
        </section>
      </>
    )
  }

  const nPaso = (n) => (duraciones.length > 1 ? n : n - 1)
  return marco(
    <>
      {cabecera}
      <div className="ed-rejilla ed-rejilla--21 mb-reservar">
        <section className="ed-caja mb-elegir" aria-labelledby="mb-elegir">
          <div className="ed-caja__cab">
            <h2 id="mb-elegir" className="ed-t2">Elige día y hora</h2>
            <span className="ed-peq ed-muted">{horas ? `Sesión de ${h(horas)}` : ''}</span>
          </div>
          <p className="mb-elegir__intro">
            {cambiando
              ? 'Elige el nuevo día y la hora.'
              : <>{franjaDesde && franjaHasta ? `Tu plan es de lunes a viernes, de ${franjaDesde} a ${franjaHasta}. ` : ''}{antelacionH ? `Se reserva con ${antelacionH} horas de antelación como mínimo.` : 'Los días que ves son los que puedes reservar.'}</>}
          </p>

          {duraciones.length > 1 && (
            <div className="mb-elegir__paso" role="group" aria-labelledby="mb-paso-1">
              <p id="mb-paso-1" className="ed-rot"><span className="mb-elegir__num">1</span> ¿Cuántas horas?</p>
              <div className="ed-seg mb-elegir__seg">
                {duraciones.map((x) => (
                  <button key={x.horas} type="button" className={horas === x.horas ? 'is-on' : undefined} aria-pressed={horas === x.horas} onClick={() => elegirDuracion(x.horas)}>{x.texto || h(x.horas)}</button>
                ))}
              </div>
            </div>
          )}

          <div className="mb-elegir__rejilla">
            <div className={`mb-elegir__paso${horas ? '' : ' is-cerrado'}`} aria-labelledby="mb-paso-2" role="group">
              <p id="mb-paso-2" className="ed-rot"><span className="mb-elegir__num">{nPaso(2)}</span> Elige el día</p>
              <div className="ed-cal__mes">
                <button type="button" aria-label="Mes anterior" disabled={!primerDia || mes <= primerDia.slice(0, 7)} onClick={() => setMes(moverMes(mes, -1))}><Icono n="izq" /></button>
                <p>{nombreMes(numMes)} {anio}</p>
                <button type="button" aria-label="Mes siguiente" disabled={!ultimoDia || mes >= ultimoDia.slice(0, 7)} onClick={() => setMes(moverMes(mes, 1))}><Icono n="der" /></button>
              </div>
              <div className="ed-cal__semana" aria-hidden="true">{SEMANA.map((s) => <span key={s}>{s}</span>)}</div>
              <div className="ed-cal__dias">
                {celdas.map((f, i) => {
                  if (!f) return <span key={`v${i}`} />
                  const n = Number(dias[f] || 0)
                  const cl = `${n ? 'is-libre' : ''}${fecha === f ? ' is-sel' : ''}`.trim() || undefined
                  return n ? (
                    <button key={f} type="button" className={cl} onClick={() => elegirDia(f)} aria-label={fechaLarga(f)} aria-pressed={fecha === f}>{Number(f.slice(8))}</button>
                  ) : (
                    <span key={f} className={cl} aria-hidden="true">{Number(f.slice(8))}</span>
                  )
                })}
              </div>
              <p className="mb-cargando" aria-live="polite">
                {cargandoDias ? <><span className="ed-giro" aria-hidden="true" />Buscando huecos…</> : horas && !Object.values(dias).some((n) => Number(n) > 0) ? 'Este mes no queda ningún hueco para ti. Prueba el siguiente.' : ''}
              </p>
            </div>

            <div ref={refDia} className={`mb-elegir__paso${fecha ? '' : ' is-cerrado'}`} aria-labelledby="mb-paso-3" role="group">
              <p id="mb-paso-3" className="ed-rot"><span className="mb-elegir__num">{nPaso(3)}</span> Elige la hora</p>
              <p className="mb-elegir__dia" aria-live="polite">
                {fecha ? `${capital(fechaLarga(fecha)).replace(/ de \d{4}$/, '')}${hora && horas ? `, de ${hora} a ${horaFin(hora, horas)}` : horas ? ` · ${h(horas)}` : ''}` : 'Primero, elige un día.'}
                {fecha && !hora && libres?.length > 0 && <span>. Toca tu hora de entrada.</span>}
              </p>
              {fecha && (libres === null ? (
                <p className="mb-cargando"><span className="ed-giro" aria-hidden="true" />Cargando horas…</p>
              ) : libres.length === 0 ? (
                <p className="mb-cargando">Ese día ya no queda hueco de {h(horas)}.</p>
              ) : (
                <Horas libres={libres} hora={hora} horas={horas} onElegir={elegirHora} />
              ))}
              <p className="ed-nota">Entre una reserva y otra dejamos 30 minutos para preparar el estudio.</p>
            </div>
          </div>
        </section>

        <aside className="ed-pila mb-reservar__lado">
          <section ref={refResumen} className="ed-caja mb-resumen" aria-labelledby="mb-resumen-titulo">
            <div className="ed-caja__cab">
              <h2 id="mb-resumen-titulo" className="ed-t2">Tu sesión</h2>
            </div>
            <dl className="ed-dl">
              <div><dt>Día</dt><dd>{fecha ? capital(diaCorto(fecha)) : '—'}</dd></div>
              <div><dt>Hora</dt><dd>{hora && horas ? `${hora} – ${horaFin(hora, horas)}` : '—'}</dd></div>
              <div><dt>Del plan</dt><dd>{revision ? h(revision.horasPlan) : '—'}</dd></div>
              {extra > 0 && <div><dt>Aparte</dt><dd>{h(extra)}{precioExtra ? ` · ${precioExtra}` : ''}</dd></div>}
              <div><dt>Te quedarán</dt><dd>{hora && revision?.restantesDespues != null ? h(revision.restantesDespues) : '—'}</dd></div>
            </dl>
            {revisando && <p className="mb-cargando"><span className="ed-giro" aria-hidden="true" />Comprobando…</p>}
            <Lista items={errores} tono="mal" />
            <Lista items={(revision?.notas || []).filter((n) => n.codigo !== 'extra')} tono="info" />
            {extra > 0 && !errores.length && (
              <p className="ed-aviso ed-aviso--info mb-resumen__aviso">No te quedan horas del plan para toda la sesión: {h(extra)} van aparte{precioExtra ? ` (${precioExtra}, IVA incluido)` : ''} y se pagan ahora con tarjeta o Bizum. Te guardamos la hora unos minutos mientras pagas.</p>
            )}
            {error && (
              <p className="ed-aviso ed-aviso--mal mb-resumen__aviso" role="alert">
                {error.texto || error}
                {error.retenida && <> <Link className="ed-enl-s" href={`/miembros#sesion-${encodeURIComponent(error.retenida)}`}>Ir a esa sesión</Link></>}
              </p>
            )}
            <button type="button" className={`ed-btn ed-btn--p ed-btn--grande ed-btn--ancho mb-resumen__boton${extra > 0 && !cambiando ? '' : ' ed-btn--sin'}`} disabled={!listo || enviando} aria-busy={enviando} onClick={confirmar}>
              {enviando ? (extra > 0 && !cambiando ? 'Abriendo el pago…' : 'Guardando…') : cambiando ? (cuando ? `Cambiar al ${cuando}` : 'Cambiar a esta hora') : extra > 0 ? `Pagar ${precioExtra || ''} y reservar`.replace('  ', ' ') : cuando ? `Reservar el ${cuando}` : 'Reservar'}
            </button>
            {!hora && <p className="ed-nota mb-resumen__nota">Elige día y hora.</p>}
          </section>

          {periodos.length > 0 && (
            <section className="ed-caja mb-caja" aria-labelledby="mb-tushoras">
              <div className="ed-caja__cab">
                <h2 id="mb-tushoras" className="ed-t2">Tus horas</h2>
              </div>
              <ul className="ed-filas">
                {periodos.map((p) => (
                  <li key={p.numero ?? p.texto}>
                    <div className="ed-filas__txt">
                      <strong>{capital(p.texto || '')}</strong>
                      <span className="ed-filas__s">Te quedan {h(p.restantes)} de {h(p.horas)}{p.ultimoDia ? ` · hasta el ${fechaCorta(p.ultimoDia)}` : ''}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </>
  )
}
