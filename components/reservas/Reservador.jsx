// Reserva del estudio por horas, en dos pantallas: 1) duración, día y hora; 2) tus datos y el pago.
// Diseño Editorial de la página para reservar de la academia y del área de miembros (Carlos,
// 21-12-2026): cajas blancas con filete negro y esquinas rectas, títulos en mayúscula fina con la
// última palabra en negrita y el marrón del estudio donde la academia rellena de negro. En el
// ordenador, a la izquierda el título y «Tu reserva» y a la derecha lo que se elige; en el móvil, una
// caja debajo de otra y el total con el botón siempre abajo. Sin puntos medios.
import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import {
  DURACIONES, ACTIVIDADES, FONDOS, EQUIPO_DISPONIBLE, TEXTO_FONDOS, TEXTO_EQUIPO, REGLAS, ESTUDIO, FONDO_METROS, FONDO_METRO_CENT,
  formatoEuros, fondoCent, metrosDeFondo,
} from '../../lib/reservas/config'
import Horas from './Horas'
import Icono from './Icono'
import BarraArriba from './BarraArriba'
import Titular from './Titular'
import { fechaMadrid, sumarDias, diaSemana, nombreMes, textoFecha, textoDia, textoDiaCorto } from '../../lib/reservas/tiempo'
import { horaDeSalida } from '../../lib/reservas/franja'
import { irAlTpv, pedirJson } from '../../lib/reservas/navegador'
import { validarReserva } from '../../lib/reservas/validacion'
import { datosDePagina, medir } from '../../lib/medicion'

const SEMANA = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
const dos = (n) => String(n).padStart(2, '0')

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

const CLIENTE_VACIO = {
  nombre: '',
  apellidos: '',
  email: '',
  telefono: '',
  actividad: '',
  fondos: 'no',
  fondoMetros: {},
  equipo: [],
  comentarios: '',
  quiereFactura: false,
  factura: { nombre: '', nif: '', direccion: '' },
  aceptaCondiciones: false,
}

function faltaAlgo(c) {
  if (!c.nombre.trim() || !c.apellidos.trim()) return true
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.email.trim())) return true
  if (c.telefono.replace(/[^0-9]/g, '').length < 6) return true
  if (!c.actividad) return true
  const colores = FONDOS.find((f) => f.id === c.fondos)?.colores || []
  if (colores.some((color) => !FONDO_METROS.includes(c.fondoMetros?.[color]))) return true
  if (c.quiereFactura && (!c.factura.nombre.trim() || c.factura.nif.trim().length < 5 || !c.factura.direccion.trim())) return true
  return !c.aceptaCondiciones
}

function Campo({ etiqueta, opcional, error, ancho, children }) {
  return (
    <label className={`ed-campo${error ? ' is-error' : ''}${ancho ? ' ed-ancho' : ''}`}>
      <span className="ed-campo__etq">{etiqueta}{opcional && <small> (opcional)</small>}</span>
      {children}
      {error && <span className="ed-error">{error}</span>}
    </label>
  )
}

// Una pregunta con opciones en casillas rectas (radio o casillas), como los chips de la academia
function Pregunta({ etiqueta, nota, error, children }) {
  return (
    <div className={`ed-campo ed-ancho ra-preg${error ? ' is-error' : ''}`}>
      <span className="ed-campo__etq">{etiqueta}</span>
      {children}
      {nota && <small className="ed-nota">{nota}</small>}
      {error && <span className="ed-error">{error}</span>}
    </div>
  )
}

function Pastilla({ tipo = 'radio', nombre, activa, onChange, children }) {
  return (
    <label className={`ed-chip ra-chip${activa ? ' is-on' : ''}`}>
      <input type={tipo} name={nombre} checked={activa} onChange={onChange} />
      {tipo === 'checkbox' && activa && <Icono n="ok" />}
      {children}
    </label>
  )
}

function Casilla({ activa, onChange, children }) {
  return (
    <label className="ed-check ra-check">
      <input type="checkbox" checked={activa} onChange={onChange} />
      <span>{children}</span>
    </label>
  )
}

// Número en círculo de cada parte («1 ¿Cuántas horas?»): la de ahora rellena en marrón, la hecha
// en marrón con ✓ y las que faltan, solo con el borde (como los pasos de la academia)
function Num({ n, estado }) {
  return (
    <span className={`ra-num${estado === 'hecho' ? ' is-hecho' : estado === 'ahora' ? ' is-on' : ''}`} aria-hidden="true">
      {estado === 'hecho' ? <Icono n="ok" /> : n}
    </span>
  )
}

const PASOS = ['Día y hora', 'Tus datos', 'Pago']

const mayus = (t) => `${t[0].toUpperCase()}${t.slice(1)}`
const finDe = (hora, horas) => `${String(Number(hora.slice(0, 2)) + horas).padStart(2, '0')}:${hora.slice(3)}`

export default function Reservador() {
  const [hoy, setHoy] = useState(null)
  const [horas, setHoras] = useState(null)
  const [mes, setMes] = useState(null)
  const [dias, setDias] = useState({})
  const [festivos, setFestivos] = useState([])
  const [cargandoDias, setCargandoDias] = useState(false)
  const [fecha, setFecha] = useState(null)
  const [libres, setLibres] = useState(null)
  const [precioDia, setPrecioDia] = useState(null)
  const [hora, setHora] = useState(null)
  const [cliente, setCliente] = useState(CLIENTE_VACIO)
  const [errores, setErrores] = useState({})
  const [aviso, setAviso] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [paso, setPaso] = useState(1)
  const refDia = useRef(null)
  const refArriba = useRef(null)
  const refHoras = useRef(null)

  useEffect(() => {
    const h = fechaMadrid(new Date())
    setHoy(h)
    setMes(h.slice(0, 7))
  }, [])

  const ultimoDia = hoy ? sumarDias(hoy, REGLAS.horizonteDias) : null

  // Días con huecos del mes visible
  useEffect(() => {
    if (!horas || !mes || !hoy) return
    const lista = diasDelMes(mes)
    const desde = lista[0] < hoy ? hoy : lista[0]
    const hasta = lista.at(-1) > ultimoDia ? ultimoDia : lista.at(-1)
    if (desde > hasta) return setDias({})
    let vivo = true
    setCargandoDias(true)
    pedirJson(`/api/reservas/dias?desde=${desde}&hasta=${hasta}&horas=${horas}`)
      .then((r) => {
        if (!vivo) return
        setDias(r.dias)
        setFestivos(r.festivos || [])
      })
      .catch((e) => vivo && setAviso({ tipo: 'error', texto: e.message }))
      .finally(() => vivo && setCargandoDias(false))
    return () => {
      vivo = false
    }
  }, [horas, mes, hoy, ultimoDia])

  // Horas libres del día elegido
  useEffect(() => {
    if (!horas || !fecha) return
    let vivo = true
    setLibres(null)
    pedirJson(`/api/reservas/horas?fecha=${fecha}&horas=${horas}`)
      .then((r) => {
        if (!vivo) return
        setLibres(r.horas)
        setPrecioDia(r.precioCent)
        if (hora && !r.horas.includes(hora)) setHora(null)
      })
      .catch((e) => vivo && setAviso({ tipo: 'error', texto: e.message }))
    return () => {
      vivo = false
    }
  }, [horas, fecha]) // eslint-disable-line react-hooks/exhaustive-deps

  const elegirDuracion = (h) => {
    setHoras(h)
    setPrecioDia(null)
    setHora(null)
    setLibres(null)
    setAviso(null)
    setTimeout(() => refDia.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }

  const elegirHora = (h) => setHora(h)
  const elegirDia = (f) => {
    setFecha(f)
    setHora(null)
    setPrecioDia(null)
    // En el móvil las horas quedan debajo del calendario: se baja hasta ellas
    if (window.matchMedia?.('(max-width: 760px)').matches) {
      setTimeout(() => refHoras.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
    }
  }
  const irAPaso = (n) => {
    setPaso(n)
    setAviso(null)
    setTimeout(() => refArriba.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30)
  }

  const cambiar = (campo, valor) => {
    setCliente((c) => ({ ...c, [campo]: valor }))
    setErrores((e) => ({ ...e, [campo]: undefined }))
  }
  const cambiarFactura = (campo, valor) => {
    setCliente((c) => ({ ...c, factura: { ...c.factura, [campo]: valor } }))
    setErrores((e) => ({ ...e, [`factura${campo[0].toUpperCase()}${campo.slice(1)}`]: undefined }))
  }
  const elegirFondo = (id) => {
    setCliente((c) => ({ ...c, fondos: id, fondoMetros: metrosDeFondo(id, c.fondoMetros) }))
    setErrores((e) => ({ ...e, fondos: undefined, fondoMetros: undefined }))
  }
  const elegirMetros = (color, n) => {
    setCliente((c) => ({ ...c, fondoMetros: { ...c.fondoMetros, [color]: n } }))
    setErrores((e) => ({ ...e, fondoMetros: undefined }))
  }
  const alternarEquipo = (id) =>
    setCliente((c) => ({ ...c, equipo: c.equipo.includes(id) ? c.equipo.filter((e) => e !== id) : [...c.equipo, id] }))

  const elegido = DURACIONES.find((d) => d.horas === horas)
  const precio = precioDia ?? elegido?.laborable ?? null
  const coloresFondo = FONDOS.find((f) => f.id === cliente.fondos)?.colores || []
  const fondo = fondoCent(cliente.fondos, cliente.fondoMetros)
  const total = precio != null ? precio + fondo : null
  const puedeSeguir = Boolean(horas && fecha && hora)
  const listo = puedeSeguir && !faltaAlgo(cliente)

  async function pagar() {
    if (!puedeSeguir || enviando) return
    const revision = validarReserva({ ...cliente, fecha, hora, horas })
    if (!revision.ok) {
      setErrores(revision.errores)
      setTimeout(() => document.querySelector('.ra .is-error, .ra .ed-error')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 30)
      return
    }
    setEnviando(true)
    setAviso(null)
    try {
      const r = await pedirJson('/api/reservas/crear', { method: 'POST', body: { ...cliente, fecha, hora, horas } })
      try {
        window.fbq?.('track', 'InitiateCheckout', { value: (total || 0) / 100, currency: 'EUR' })
      } catch {}
      // A Analytics, el paso antes de pagar (la reserva hecha se cuenta al volver, en /reservar/hecha).
      // Se espera a que salga, medio segundo como mucho, para no retrasar el pago.
      let ido = false
      const alTpv = () => {
        if (ido) return
        ido = true
        irAlTpv(r.pago)
      }
      medir('reserva_ir_a_pagar', {
        ...datosDePagina(window.location.pathname),
        donde: 'reserva-web',
        horas,
        value: (total || 0) / 100,
        currency: 'EUR',
        event_callback: alTpv,
        event_timeout: 500,
      })
      setTimeout(alTpv, 500)
    } catch (e) {
      setEnviando(false)
      if (e.datos?.errores) setErrores(e.datos.errores)
      if (e.datos?.error === 'ocupada') {
        setHora(null)
        setPaso(1)
        pedirJson(`/api/reservas/horas?fecha=${fecha}&horas=${horas}`).then((x) => setLibres(x.horas)).catch(() => {})
      }
      setAviso({ tipo: 'error', texto: e.message })
    }
  }

  const celdasMes = useMemo(() => {
    if (!mes) return []
    const lista = diasDelMes(mes)
    const huecos = (diaSemana(lista[0]) + 6) % 7 // lunes primero
    return [...Array(huecos).fill(null), ...lista]
  }, [mes])

  const [anio, numMes] = mes ? mes.split('-').map(Number) : [null, null]
  const primeraFinde = DURACIONES.find((d) => d.finde)
  const metros = metrosDeFondo(cliente.fondos, cliente.fondoMetros)
  const fin = hora && horas ? finDe(hora, horas) : null
  // Corto, para que en la barra del móvil quepa la hora: «Mar 29 dic, de 10:30 a 12:30»
  const textoCuando = fecha && hora ? `${mayus(textoDiaCorto(fecha))}, de ${hora} a ${fin}` : null
  const whatsapp = `https://wa.me/${ESTUDIO.whatsapp}`
  const alerta = aviso && <p className={`ra-alerta${aviso.tipo === 'error' ? ' is-error' : ''}`} role="alert">{aviso.texto}</p>

  const cabecera = (
    <BarraArriba
      whatsapp={whatsapp}
      pasos={PASOS.map((nombre, i) => {
        const n = i + 1
        return { nombre, estado: n < paso ? 'hecho' : n === paso ? 'ahora' : null, alPulsar: n < paso ? () => irAPaso(n) : null }
      })}
    />
  )

  const filasReserva = (
    <>
      <div><dt>Duración</dt><dd>{horas ? `${horas} horas` : '—'}</dd></div>
      <div><dt>Día</dt><dd>{fecha ? textoDia(fecha) : '—'}</dd></div>
      <div><dt>Hora</dt><dd>{hora ? `De ${hora} a ${fin}` : '—'}</dd></div>
    </>
  )

  const totalHtml = (cifra) => (
    <div className="ed-total ra-total">
      <span>Total<small>IVA incluido</small></span>
      <b>{cifra != null ? formatoEuros(cifra) : '—'}</b>
    </div>
  )

  // ---------- 1. Duración, día y hora ----------
  if (paso === 1) {
    const estadoHoras = horas ? 'hecho' : 'ahora'
    const estadoDia = !horas ? null : fecha ? 'hecho' : 'ahora'
    const estadoHora = !horas || !fecha ? null : hora ? 'hecho' : 'ahora'
    return (
      <div className="ed ra" ref={refArriba}>
        {cabecera}
        <div className="ra-cuerpo">
          <div className="ra-rej">
            <section className="ra-caja ra-intro">
              <p className="ed-ante">Paso 1 de 3</p>
              <h1 className="ed-t1"><Titular texto="Reserva el estudio" /></h1>
              <p className="ed-texto">Elige cuántas horas necesitas, el día y la hora. Pagas online con tarjeta o Bizum y te llega la confirmación al momento.</p>
            </section>

            <section className="ra-caja ra-main">
              <div className="ra-sec">
                <div className="ed-caja__cab"><h2 className="ed-t2">Elige día y hora</h2><span className="ed-peq ed-muted">Hora de Madrid</span></div>

                <div className="ra-parte">
                  <h3 className="ra-parte__t"><Num n={1} estado={estadoHoras} />¿Cuántas horas necesitas?</h3>
                  <div className="ra-durs" role="group" aria-label="¿Cuántas horas necesitas?">
                    {DURACIONES.map((d) => (
                      <button key={d.horas} type="button" className={`ra-dur${horas === d.horas ? ' is-on' : ''}`} onClick={() => elegirDuracion(d.horas)} aria-pressed={horas === d.horas}>
                        <span className="ra-dur__h">{d.horas} horas</span>
                        <span className="ra-dur__precio">{formatoEuros(d.laborable)}</span>
                      </button>
                    ))}
                  </div>
                  <p className="ra-nota"><Icono n="info" /><span>Sábados, domingos y festivos, desde {primeraFinde.horas} horas, con precio de fin de semana ({primeraFinde.horas} horas: {formatoEuros(primeraFinde.finde)}). Todos los precios llevan el IVA incluido.</span></p>
                </div>

                <div className="ra-dos" ref={refDia}>
                  <div className={`ra-parte${horas ? '' : ' is-espera'}`}>
                    <h3 className="ra-parte__t"><Num n={2} estado={estadoDia} />Elige el día</h3>
                    {!horas || !mes ? (
                      <p className="ra-vacio">Primero, elige cuántas horas.</p>
                    ) : (
                      <>
                        <div className="ed-cal__mes ra-mes">
                          <button type="button" aria-label="Mes anterior" disabled={!hoy || mes <= hoy.slice(0, 7)} onClick={() => setMes(moverMes(mes, -1))}><Icono n="izq" /></button>
                          <p>{mayus(nombreMes(numMes))} de {anio}</p>
                          <button type="button" aria-label="Mes siguiente" disabled={!ultimoDia || mes >= ultimoDia.slice(0, 7)} onClick={() => setMes(moverMes(mes, 1))}><Icono n="der" /></button>
                        </div>
                        <div className="ed-cal__semana">{SEMANA.map((x) => <span key={x}>{x}</span>)}</div>
                        <div className="ed-cal__dias ra-dias">
                          {celdasMes.map((f, i) => {
                            if (!f) return <span key={`v${i}`} />
                            const n = dias[f] || 0
                            const clases = `${n ? 'is-libre' : ''}${fecha === f ? ' is-sel' : ''}`
                            return n ? (
                              <button key={f} type="button" className={clases} onClick={() => elegirDia(f)} aria-label={textoFecha(f)} aria-pressed={fecha === f}>
                                {Number(f.slice(8))}
                              </button>
                            ) : (
                              <span key={f} className={clases}>{Number(f.slice(8))}</span>
                            )
                          })}
                        </div>
                        <div className="ra-leyenda"><span><i className="is-libre" />Con hueco</span><span><i className="is-sel" />Tu día</span></div>
                        <p className="ra-nota ra-nota--sin">
                          {cargandoDias ? 'Buscando huecos…' : !Object.values(dias).some(Boolean) ? 'No quedan huecos este mes.' : horas >= primeraFinde.horas ? 'Los sábados, domingos y festivos tienen precio de fin de semana: lo ves en el total al elegir el día.' : `Los sábados, domingos y festivos se reservan desde ${primeraFinde.horas} horas.`}
                        </p>
                      </>
                    )}
                  </div>

                  <div className={`ra-parte${fecha && horas ? '' : ' is-espera'}`} ref={refHoras}>
                    <h3 className="ra-parte__t"><Num n={3} estado={estadoHora} />Elige la hora</h3>
                    {horas && (
                      <>
                        <p className="ra-horas__dia" aria-live="polite">
                          {fecha ? textoDia(fecha) : 'Horas libres'}
                          {fecha && libres?.length > 0 && <span>{hora ? `, de ${hora} a ${horaDeSalida(hora, horas)}` : '. Toca tu hora de entrada.'}</span>}
                        </p>
                        {!fecha ? (
                          <p className="ra-vacio">Elige antes un día con hueco en el calendario.</p>
                        ) : libres === null ? (
                          <p className="ra-vacio">Cargando horas…</p>
                        ) : libres.length === 0 ? (
                          <p className="ra-vacio">Ese día ya no queda hueco de {horas} horas.</p>
                        ) : (
                          <Horas className="ra-horas" libres={libres} hora={hora} horas={horas} onElegir={elegirHora} />
                        )}
                        <p className="ra-nota ra-nota--sin">Solo salen las horas libres. Entre una reserva y otra dejamos {REGLAS.margenEntreReservasMin} minutos para preparar el estudio.</p>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </section>

            <aside className="ra-caja ra-res ra-solo-ordenador">
              <div className="ra-res__in">
                <div className="ed-caja__cab"><h2 className="ed-t2">Tu reserva</h2></div>
                <dl className="ed-dl ra-dl">{filasReserva}</dl>
                {totalHtml(horas ? precio : null)}
                {alerta}
                <button type="button" className="ed-btn ed-btn--p ed-btn--grande ed-btn--ancho ra-btn" disabled={!puedeSeguir} onClick={() => irAPaso(2)}>Siguiente: tus datos</button>
                <p className="ra-nota"><Icono n="reloj" /><span>La hora se te guarda {REGLAS.minutosRetencionPago} minutos mientras pagas.</span></p>
              </div>
            </aside>
          </div>

          <p className="ra-nota ra-fuera"><Icono n="whatsapp" /><span>Se reserva con {REGLAS.antelacionMinimaHoras} horas de antelación como mínimo. Si lo necesitas antes, escríbenos por <a className="ed-enl-s" href={whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp</a>.</span></p>
        </div>

        <div className="ra-barra">
          {alerta}
          <div className="ra-barra__in">
            <div className="ra-barra__txt"><strong>{horas && precio != null ? formatoEuros(precio) : '—'}</strong><span>{textoCuando || (!horas ? 'Elige cuántas horas' : !fecha ? 'Ahora, elige el día' : 'Ahora, elige la hora')}</span></div>
            <button type="button" className="ed-btn ed-btn--p ed-btn--grande ra-btn" disabled={!puedeSeguir} onClick={() => irAPaso(2)}>Siguiente</button>
          </div>
        </div>
      </div>
    )
  }

  // ---------- 2. Tus datos y el pago ----------
  const textoPagar = enviando ? 'Abriendo el pago…' : `Pagar ${formatoEuros(total)}`
  return (
    <div className="ed ra" ref={refArriba}>
      {cabecera}
      <div className="ra-cuerpo">
        <div className="ra-rej">
          <section className="ra-caja ra-intro">
            <p className="ed-ante">Paso 2 de 3</p>
            <h1 className="ed-t1"><Titular texto="Tus datos" /></h1>
            <p className="ed-texto">Lo justo para preparar el estudio y mandarte la confirmación y la factura.</p>
          </section>

          <div className="ra-caja ra-main">
            <section className="ra-sec">
              <div className="ra-elegido">
                <span><b>{textoCuando}</b>{horas ? <span className="ed-muted">{horas} horas</span> : null}</span>
                <button type="button" className="ed-enl" onClick={() => irAPaso(1)}>Cambiar</button>
              </div>
              <div className="ed-caja__cab"><h2 className="ed-t2">Quién reserva</h2></div>
              <div className="ed-campos">
                <Campo etiqueta="Nombre" error={errores.nombre}>
                  <input className="ed-input" value={cliente.nombre} onChange={(e) => cambiar('nombre', e.target.value)} autoComplete="given-name" />
                </Campo>
                <Campo etiqueta="Apellidos" error={errores.apellidos}>
                  <input className="ed-input" value={cliente.apellidos} onChange={(e) => cambiar('apellidos', e.target.value)} autoComplete="family-name" />
                </Campo>
                <Campo etiqueta="Correo electrónico" error={errores.email}>
                  <input className="ed-input" type="email" value={cliente.email} onChange={(e) => cambiar('email', e.target.value)} autoComplete="email" inputMode="email" />
                </Campo>
                <Campo etiqueta="WhatsApp" error={errores.telefono}>
                  <input className="ed-input" type="tel" value={cliente.telefono} onChange={(e) => cambiar('telefono', e.target.value)} autoComplete="tel" placeholder="+34" />
                </Campo>
              </div>
            </section>

            <section className="ra-sec">
              <div className="ed-caja__cab"><h2 className="ed-t2">Tu sesión</h2></div>
              <div className="ed-campos">
                <Pregunta etiqueta="¿Qué vas a hacer en el estudio?" error={errores.actividad}>
                  <div className="ed-chips ra-chips" role="radiogroup">
                    {ACTIVIDADES.map((a) => (
                      <Pastilla key={a} nombre="actividad" activa={cliente.actividad === a} onChange={() => cambiar('actividad', a)}>{a}</Pastilla>
                    ))}
                  </div>
                </Pregunta>

                <Pregunta etiqueta="¿Vas a usar alguno de nuestros fondos?" nota={cliente.fondos !== 'no' ? TEXTO_FONDOS : null} error={errores.fondos || errores.fondoMetros}>
                  <div className="ed-chips ra-chips" role="radiogroup">
                    {FONDOS.map((f) => (
                      <Pastilla key={f.id} nombre="fondos" activa={cliente.fondos === f.id} onChange={() => elegirFondo(f.id)}>{f.texto}</Pastilla>
                    ))}
                  </div>
                  {coloresFondo.map((color) => (
                    <div key={color} className="ra-subpreg">
                      <p>¿Cuántos metros del fondo {color}?</p>
                      <div className="ed-chips ra-chips" role="radiogroup">
                        {FONDO_METROS.map((n) => (
                          <Pastilla key={n} nombre={`metros-${color}`} activa={cliente.fondoMetros?.[color] === n} onChange={() => elegirMetros(color, n)}>
                            {n} m, {formatoEuros(n * FONDO_METRO_CENT)}
                          </Pastilla>
                        ))}
                      </div>
                    </div>
                  ))}
                </Pregunta>

                <Pregunta etiqueta="¿Vas a usar algo de nuestro equipo?" nota={TEXTO_EQUIPO} error={errores.equipo}>
                  <div className="ed-chips ra-chips">
                    {EQUIPO_DISPONIBLE.map((q) => (
                      <Pastilla key={q.id} tipo="checkbox" activa={cliente.equipo.includes(q.id)} onChange={() => alternarEquipo(q.id)}>{q.texto}</Pastilla>
                    ))}
                  </div>
                </Pregunta>

                <Campo etiqueta="¿Algo que debamos saber?" opcional ancho>
                  <textarea className="ed-input" value={cliente.comentarios} onChange={(e) => cambiar('comentarios', e.target.value)} maxLength={1000} rows={3} placeholder="Por ejemplo: vengo con un equipo de tres personas" />
                </Campo>

                <div className="ra-raya ed-ancho" />

                <div className="ed-ancho">
                  <Casilla activa={cliente.quiereFactura} onChange={(e) => cambiar('quiereFactura', e.target.checked)}>
                    Quiero factura con mis datos
                    {!cliente.quiereFactura && <small>Si no, te mandamos la factura simplificada. Puedes pedir la completa después desde tu reserva.</small>}
                  </Casilla>
                </div>
                {cliente.quiereFactura && (
                  <>
                    <Campo etiqueta="Nombre o razón social" error={errores.facturaNombre}>
                      <input className="ed-input" value={cliente.factura.nombre} onChange={(e) => cambiarFactura('nombre', e.target.value)} autoComplete="organization" />
                    </Campo>
                    <Campo etiqueta="NIF o CIF" error={errores.facturaNif}>
                      <input className="ed-input" value={cliente.factura.nif} onChange={(e) => cambiarFactura('nif', e.target.value)} />
                    </Campo>
                    <Campo etiqueta="Dirección de facturación" error={errores.facturaDireccion} ancho>
                      <input className="ed-input" value={cliente.factura.direccion} onChange={(e) => cambiarFactura('direccion', e.target.value)} autoComplete="street-address" />
                    </Campo>
                  </>
                )}

                <div className={`ed-ancho${errores.aceptaCondiciones ? ' is-error' : ''}`}>
                  <Casilla activa={cliente.aceptaCondiciones} onChange={(e) => cambiar('aceptaCondiciones', e.target.checked)}>
                    He leído y acepto las <Link className="ed-enl-s" href="/condiciones" target="_blank">condiciones del estudio</Link> (normas, horas extra y cancelaciones) y la <Link className="ed-enl-s" href="/privacidad" target="_blank">política de privacidad</Link>.
                  </Casilla>
                  {errores.aceptaCondiciones && <span className="ed-error">{errores.aceptaCondiciones}</span>}
                </div>
              </div>
            </section>
          </div>

          <aside className="ra-caja ra-res">
            <div className="ra-res__in">
              <div className="ed-caja__cab"><h2 className="ed-t2">Tu reserva</h2><button type="button" className="ed-enl" onClick={() => irAPaso(1)}>Cambiar</button></div>
              <dl className="ed-dl ra-dl">
                {filasReserva}
                <div><dt>Alquiler</dt><dd>{formatoEuros(precio)}</dd></div>
                {Object.entries(metros).map(([color, n]) => (
                  <div key={color}><dt>Fondo {color}, {n} m</dt><dd>{formatoEuros(n * FONDO_METRO_CENT)}</dd></div>
                ))}
              </dl>
              {totalHtml(total)}
              {alerta}
              <button type="button" className={`ed-btn ed-btn--p ed-btn--grande ed-btn--ancho ra-btn${listo ? '' : ' is-pendiente'}`} disabled={enviando} onClick={pagar}>{textoPagar}</button>
              <p className="ra-nota">
                <Icono n="candado" />
                <span>
                  {listo ? 'Pagas en la página segura del banco, con tarjeta o Bizum. ' : 'Rellena tus datos y acepta las condiciones para pagar. '}
                  Guardamos tu hora {REGLAS.minutosRetencionPago} minutos mientras pagas.
                </span>
              </p>
            </div>
          </aside>
        </div>
      </div>

      <div className="ra-barra">
        {alerta}
        <div className="ra-barra__in">
          <div className="ra-barra__txt"><strong>{total != null ? formatoEuros(total) : '—'}</strong><span>{textoCuando}</span></div>
          <button type="button" className={`ed-btn ed-btn--p ed-btn--grande ra-btn${listo ? '' : ' is-pendiente'}`} disabled={enviando} onClick={pagar}>{enviando ? 'Abriendo…' : 'Pagar'}</button>
        </div>
      </div>
    </div>
  )
}
