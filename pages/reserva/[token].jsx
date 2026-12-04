// Página privada de cada reserva (el enlace va en el correo de confirmación).
// Diseño Editorial aprobado por Carlos el 03-12-2026 (maqueta «tu-reserva»): la confirmación, cómo llegar
// y aparcar, lo que hay en el estudio (con el WiFi), las normas, la factura con sus datos (se despliega)
// y los cambios o cancelaciones.
import Head from 'next/head'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { reservaPorToken } from '../../lib/reservas/servicio'
import { vistaPublica } from '../../lib/reservas/publico'
import { facturaDeReserva } from '../../lib/facturas/servicio'
import { datosWifi, qrWifiSvg } from '../../lib/reservas/wifi'
import { ESTUDIO, TEXTO_CANCELACION, PLAN_TEXTO_CANCELACION, PLAN_COMUN, EN_EL_ESTUDIO, NORMAS_CLAVE, TEXTO_PARKING } from '../../lib/reservas/config'
import { textoDia } from '../../lib/reservas/tiempo'
import { irAlTpv, pedirJson } from '../../lib/reservas/navegador'
import Logo from '../../components/admin/ui/Logo'
import Icono from '../../components/reservas/Icono'
import LetrasPlataforma from '../../components/LetrasPlataforma'

function enlaceGoogle(r) {
  const f = (iso) => iso.replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const p = new URLSearchParams({ action: 'TEMPLATE', text: 'Estudio AR Studio', dates: `${f(r.inicioIso)}/${f(r.finIso)}`, location: r.direccion, details: `Reserva ${r.codigo}` })
  return `https://calendar.google.com/calendar/render?${p}`
}

// 'C/ de Sant Vicent Màrtir, 338' y 'Jesús, 46007 València'
function partirDireccion(dir) {
  const partes = dir.split(', ')
  return [partes.slice(0, 2).join(', '), partes.slice(2).join(', ')]
}

const minus = (x) => `${x[0].toLowerCase()}${x.slice(1)}`
const juntar = (lista) => (lista.length < 2 ? lista.join('') : `${lista.slice(0, -1).join(', ')} y ${lista.at(-1)}`)

// El WiFi: red y clave a la vista, «Copiar clave» y, en ordenador, el QR para conectarse con la cámara
function CajaWifi({ wifi, qr }) {
  const [copiada, setCopiada] = useState(false)
  async function copiar() {
    try {
      await navigator.clipboard.writeText(wifi.clave)
    } catch {
      const t = document.createElement('textarea')
      t.value = wifi.clave
      document.body.appendChild(t)
      t.select()
      document.execCommand('copy')
      t.remove()
    }
    setCopiada(true)
    setTimeout(() => setCopiada(false), 2500)
  }
  return (
    <div className="rsv-wifi">
      <div>
        <div className="rsv-wifi__datos">
          <Icono n="wifi" />
          <div><span>WiFi</span><b>{wifi.red}</b></div>
          <div><span>Clave</span><b>{wifi.clave}</b></div>
        </div>
        <button type="button" className="rsv-wifi__copiar" onClick={copiar}>
          <Icono n={copiada ? 'ok' : 'copiar'} />{copiada ? 'Copiada' : 'Copiar clave'}
        </button>
        {qr && <p className="rsv-wifi__qr-txt">O apunta al código con la cámara del móvil y te conectas sin escribir nada.</p>}
      </div>
      {qr && <div className="rsv-wifi__qr" dangerouslySetInnerHTML={{ __html: qr }} />}
    </div>
  )
}

export default function PaginaReserva({ inicial, token, pago, factura: facturaInicial, wifi, wifiQr }) {
  const [r, setR] = useState(inicial)
  const [factura, setFactura] = useState(facturaInicial) // { codigo, simplificada } o null
  const [pideFactura, setPideFactura] = useState({ abierta: false, nombre: '', nif: '', direccion: '', enviando: false, hecha: null })
  const [esperando, setEsperando] = useState(inicial.estado === 'pendiente' && pago === 'ok')
  const [error, setError] = useState(null)
  const [pagando, setPagando] = useState(false)
  const [solicitud, setSolicitud] = useState({ abierta: false, tipo: 'cambiar', mensaje: '', enviada: false, enviando: false })

  // Al volver del banco el pago puede tardar unos segundos en llegar
  useEffect(() => {
    if (!esperando) return
    let intentos = 0
    const t = setInterval(async () => {
      intentos++
      try {
        const nuevo = await pedirJson(`/api/reservas/${token}`)
        setR(nuevo)
        if (nuevo.estado !== 'pendiente' || intentos >= 20) {
          clearInterval(t)
          setEsperando(false)
        }
      } catch {
        if (intentos >= 20) {
          clearInterval(t)
          setEsperando(false)
        }
      }
    }, 2000)
    return () => clearInterval(t)
  }, [esperando, token])

  // El enlace del correo «rellena tus datos aquí» (…#factura) abre ya el formulario de la factura
  useEffect(() => {
    if (window.location.hash === '#factura') setPideFactura((f) => ({ ...f, abierta: true }))
  }, [])

  async function reintentar() {
    setPagando(true)
    setError(null)
    try {
      const x = await pedirJson(`/api/reservas/${token}/pagar`, { method: 'POST', body: {} })
      irAlTpv(x.pago)
    } catch (e) {
      setPagando(false)
      setError(e.message)
    }
  }

  async function enviarSolicitud(e) {
    e.preventDefault()
    setSolicitud((s) => ({ ...s, enviando: true }))
    try {
      await pedirJson(`/api/reservas/${token}/solicitud`, { method: 'POST', body: { tipo: solicitud.tipo, mensaje: solicitud.mensaje } })
      setSolicitud((s) => ({ ...s, enviando: false, enviada: true }))
    } catch (err) {
      setSolicitud((s) => ({ ...s, enviando: false }))
      setError(err.message)
    }
  }

  async function pedirFacturaCompleta(e) {
    e.preventDefault()
    setError(null)
    setPideFactura((f) => ({ ...f, enviando: true }))
    try {
      const x = await pedirJson(`/api/reservas/${token}/factura`, { method: 'POST', body: { nombre: pideFactura.nombre, nif: pideFactura.nif, direccion: pideFactura.direccion } })
      setFactura({ codigo: x.codigo, simplificada: false })
      setPideFactura((f) => ({ ...f, enviando: false, abierta: false, hecha: x }))
    } catch (err) {
      setPideFactura((f) => ({ ...f, enviando: false }))
      setError(err.message)
    }
  }
  const cambiarDato = (campo) => (e) => setPideFactura((f) => ({ ...f, [campo]: e.target.value }))
  const abrirSolicitud = () => {
    setSolicitud((s) => ({ ...s, abierta: true }))
    setTimeout(() => document.getElementById('cambios')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30)
  }

  const wa = `https://wa.me/${ESTUDIO.whatsapp}?text=${encodeURIComponent(`Hola, tengo la reserva ${r.codigo} (${r.franja}).`)}`
  const confirmada = r.estado === 'confirmada'
  const pagada = r.pagoEstado === 'pagado'
  const [calle, barrio] = partirDireccion(r.direccion)
  const pdf = `/api/reservas/${token}/factura`
  const puedePedirFactura = factura?.simplificada && pagada && !pideFactura.hecha

  const importe = r.esPlan && r.importe.startsWith('Incluida') ? r.importe : `${r.importe}${pagada ? ' · pagado' : ''}${r.estudioImporte ? ` · estudio ${r.estudioImporte} + fondo ${r.fondoImporte}` : ''}`
  const ante = {
    confirmada: `Reserva ${r.codigo} · ${r.esPlan && r.importe.startsWith('Incluida') ? 'sesión de tu suscripción' : `${pagada ? 'pagada' : 'confirmada'} · ${r.importe}`}`,
    pendiente: `Reserva ${r.codigo} · pendiente de pago`,
    caducada: `Reserva ${r.codigo} · sin pagar`,
    conflicto: `Reserva ${r.codigo} · pago en revisión`,
    cancelada: `Reserva ${r.codigo} · cancelada`,
  }[r.estado]

  const titulo = {
    confirmada: <>Tu reserva está <b>confirmada</b></>,
    pendiente: esperando ? <>Confirmando <b>el pago</b></> : <>Falta <b>el pago</b></>,
    caducada: <>La reserva no se llegó a <b>pagar</b></>,
    conflicto: <>Estamos revisando <b>tu pago</b></>,
    cancelada: <>Reserva <b>cancelada</b></>,
  }[r.estado]

  let intro = null
  if (confirmada) intro = r.pasada ? `Gracias por venir, ${r.nombre}.` : `Gracias, ${r.nombre}. Te hemos mandado la confirmación a ${r.email}. El día antes te recordamos la hora.`
  if (r.estado === 'pendiente' && esperando) intro = <><span className="rsv-spinner" />El banco nos está confirmando el pago. Esto tarda unos segundos.</>
  if (r.estado === 'pendiente' && !esperando) {
    intro = pago === 'ok'
      ? 'El banco aún no nos ha confirmado el pago. Si te ha llegado el cargo, recibirás el correo de confirmación en unos minutos; si no, puedes volver a intentarlo.'
      : 'El pago no se ha completado. Tu hora sigue guardada unos minutos: puedes volver a intentarlo.'
  }
  if (r.estado === 'caducada') intro = 'Pasó el tiempo para pagar y la hora se liberó. Si sigue libre, puedes pagarla ahora; si no, haz una reserva nueva.'
  if (r.estado === 'conflicto') intro = 'Hemos recibido tu pago, pero tenemos que revisar la hora con el estudio. Te escribimos enseguida por WhatsApp o correo.'
  if (r.estado === 'cancelada') intro = r.reembolso ? `Te devolvemos ${r.reembolso}. Puede tardar unos días en verse en tu cuenta.` : 'Esta reserva ya no está activa.'

  // Lo que pidió, para la tarjeta de su sesión y la caja del estudio
  const equipo = r.equipo || []
  const pedido = [r.fondoImporte && r.fondo.replace(/^Fondo/, 'fondo').replace(' · ', ' de ').replace(/ metros?$/, '\u00a0m'), ...equipo.map(minus)].filter(Boolean)

  return (
    <>
      <Head>
        <title>{`Reserva ${r.codigo} | AR Studio`}</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <LetrasPlataforma />
      <main className="rsv-ed rsv-pag">
        <header className="rsv-top">
          <Link href="/" className="rsv-logo" aria-label="AR Studio, ir a la portada"><Logo ancho={132} /></Link>
          <a className="rsv-top__ayuda" href={wa} target="_blank" rel="noopener noreferrer"><Icono n="whatsapp" /><span>¿Dudas? Escríbenos</span></a>
        </header>

        <div className="rsv-cuerpo">
          <section className="rsv-fin">
            {confirmada && <div className="rsv-fin__check"><Icono n="ok" /></div>}
            <p className="rsv-ante">{ante}</p>
            <h1 className="rsv-t1">{titulo}</h1>
            {intro && <p className="rsv-fin__intro">{intro}</p>}

            {confirmada && (
              <div className="rsv-siguientes">
                <div className="rsv-caja">
                  <span className="rsv-rot">Tu sesión</span>
                  <p className="rsv-t3">{textoDia(r.fecha)}</p>
                  <p className="rsv-peq rsv-muted">De {r.horaInicio} a {r.horaFin}{pedido.length ? ` · ${juntar(pedido)}` : ''}</p>
                </div>
                {factura ? (
                  <a className="rsv-caja" href={pdf}>
                    <span className="rsv-rot">Tu factura</span>
                    <p className="rsv-t3">{factura.codigo}</p>
                    <p className="rsv-peq rsv-muted">{puedePedirFactura ? 'Descárgala aquí. ¿La quieres con tus datos? Más abajo' : 'Descárgala aquí en PDF'}</p>
                  </a>
                ) : (
                  <div className="rsv-caja">
                    <span className="rsv-rot">Importe</span>
                    <p className="rsv-t3">{r.importe}</p>
                    <p className="rsv-peq rsv-muted">{r.estudioImporte ? `Estudio ${r.estudioImporte} + fondo ${r.fondoImporte}` : r.esPlan ? 'Con tu suscripción' : 'IVA incluido'}</p>
                  </div>
                )}
                {!r.pasada ? (
                  <button type="button" className="rsv-caja" onClick={abrirSolicitud}>
                    <span className="rsv-rot">Si te surge algo</span>
                    <p className="rsv-t3">Pedir un cambio o cancelar</p>
                    <p className="rsv-peq rsv-muted">{r.esPlan ? `Avisa con más de ${PLAN_COMUN.avisoCancelacionH} h de antelación` : 'Con más de 30 días, te lo devolvemos entero'}</p>
                  </button>
                ) : (
                  <a className="rsv-caja" href={wa} target="_blank" rel="noopener noreferrer">
                    <span className="rsv-rot">¿Algo más?</span>
                    <p className="rsv-t3">Escríbenos por WhatsApp</p>
                    <p className="rsv-peq rsv-muted">{ESTUDIO.whatsappVisible}</p>
                  </a>
                )}
              </div>
            )}

            {confirmada && !r.pasada && (
              <div className="rsv-botones">
                <a className="rsv-btn rsv-btn--s" href={`/api/reservas/${token}/ics`}><Icono n="agenda" />Añadir a mi calendario</a>
                <a className="rsv-btn rsv-btn--p" href={r.mapa} target="_blank" rel="noopener noreferrer">Cómo llegar</a>
              </div>
            )}
            {confirmada && !r.pasada && (
              <p className="rsv-peq rsv-muted rsv-fin__google">¿Usas Google Calendar? <a className="rsv-enl-s" href={enlaceGoogle(r)} target="_blank" rel="noopener noreferrer">Añádela aquí</a>.</p>
            )}

            {!confirmada && (
              <div className="rsv-caja rsv-datos">
                <ul className="rsv-filas">
                  <li><span>Cuándo</span><strong>{r.franja}</strong></li>
                  <li><span>Duración</span><strong>{r.duracionTexto}</strong></li>
                  <li><span>Importe</span><strong>{importe}</strong></li>
                  <li><span>Dónde</span><strong><a className="rsv-enl-s" href={r.mapa} target="_blank" rel="noopener noreferrer">{r.direccion}</a></strong></li>
                </ul>
                {['pendiente', 'caducada'].includes(r.estado) && !esperando && r.origen === 'web' && (
                  <div className="rsv-botones rsv-botones--izq">
                    <button type="button" className="rsv-btn rsv-btn--p" disabled={pagando} onClick={reintentar}>{pagando ? 'Abriendo el pago…' : `Pagar ${r.importe}`}</button>
                    <Link className="rsv-btn rsv-btn--s" href="/reservar">Hacer otra reserva</Link>
                  </div>
                )}
                {['conflicto', 'cancelada'].includes(r.estado) && (
                  <div className="rsv-botones rsv-botones--izq">
                    <a className="rsv-btn rsv-btn--p" href={wa} target="_blank" rel="noopener noreferrer">Escribir por WhatsApp</a>
                  </div>
                )}
              </div>
            )}
          </section>

          {error && <p className="rsv-alerta is-error">{error}</p>}
          {pideFactura.hecha && (
            <p className="rsv-alerta is-ok">Hecho: {pideFactura.hecha.enviada ? `te hemos enviado la factura ${pideFactura.hecha.codigo} a tu correo` : `ya tienes la factura ${pideFactura.hecha.codigo}`}. Sustituye a la simplificada. <a className="rsv-enl-s" href={pdf}>Descargar el PDF</a></p>
          )}

          {confirmada && (
            <div className="rsv-tras-fin">
              {!r.pasada && (
                <div className="rsv-rejilla rsv-rejilla--2">
                  <div className="rsv-caja">
                    <span className="rsv-rot">Cómo llegar y aparcar</span>
                    <p className="rsv-t3 rsv-t3--g">{calle}</p>
                    <p className="rsv-peq rsv-muted">{barrio}</p>
                    <p className="rsv-texto">{TEXTO_PARKING} Puedes entrar a partir de las {r.horaInicio}.</p>
                    <div className="rsv-botones rsv-botones--izq">
                      <a className="rsv-btn rsv-btn--p" href={r.parking} target="_blank" rel="noopener noreferrer">Ver dónde aparcar</a>
                      <a className="rsv-btn rsv-btn--s" href={r.mapa} target="_blank" rel="noopener noreferrer">Abrir en Maps</a>
                    </div>
                  </div>
                  <div className="rsv-caja">
                    <span className="rsv-rot">En el estudio tienes</span>
                    {wifi && <CajaWifi wifi={wifi} qr={wifiQr} />}
                    <ul className="rsv-lista">
                      {EN_EL_ESTUDIO.map((x) => <li key={x}><Icono n="ok" /><span>{x}</span></li>)}
                    </ul>
                    {(equipo.length > 0 || r.fondo) && (
                      <p className="rsv-texto rsv-texto--peq">
                        {equipo.length > 0 && <>Y lo que pediste: <b>{juntar(equipo.map(minus))}</b>, incluido; te lo dejamos preparado. </>}
                        {r.fondo && (r.fondoImporte
                          ? <><b>{r.fondo}</b>, ya pagado: el fondo lo montas y desmontas tú. Si ese día usas más metros, la diferencia se paga allí por Bizum.</>
                          : <>Fondos: <b>{r.fondo}</b>. Se pagan 20 € + IVA por metro usado el mismo día, por Bizum o transferencia, y el montaje es por tu cuenta.</>)}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {!r.pasada && (
                <div className="rsv-caja rsv-caja--sola">
                  <span className="rsv-rot">Antes de venir, léete esto</span>
                  <ul className="rsv-normas">
                    {NORMAS_CLAVE.map(([t, d]) => <li key={t}><b>{t}</b>{d ? ` ${d}` : ''}</li>)}
                  </ul>
                  <Link className="rsv-enl" href="/condiciones" target="_blank">Leer todas las condiciones <Icono n="flecha" /></Link>
                </div>
              )}

              {puedePedirFactura && (
                <details className="rsv-desplegable" id="factura" open={pideFactura.abierta} onToggle={(e) => { const abierta = e.currentTarget.open; setPideFactura((f) => (f.abierta === abierta ? f : { ...f, abierta })) }}>
                  <summary>
                    <div>
                      <span className="rsv-rot">¿Necesitas factura con tus datos?</span>
                      <p className="rsv-peq rsv-muted">Ahora tienes la simplificada (el ticket). Te hacemos la completa a tu nombre o al de tu empresa.</p>
                    </div>
                    <span className="rsv-desplegable__btn">Pedir factura <Icono n="abajo" /></span>
                  </summary>
                  <form className="rsv-desplegable__cuerpo" onSubmit={pedirFacturaCompleta}>
                    <div className="rsv-form rsv-form--3">
                      <label className="rsv-campo"><span className="rsv-campo__etq">Nombre o razón social</span><input value={pideFactura.nombre} onChange={cambiarDato('nombre')} autoComplete="organization" maxLength={120} required /></label>
                      <label className="rsv-campo"><span className="rsv-campo__etq">NIF o CIF</span><input value={pideFactura.nif} onChange={cambiarDato('nif')} maxLength={20} required /></label>
                      <label className="rsv-campo"><span className="rsv-campo__etq">Dirección de facturación</span><input value={pideFactura.direccion} onChange={cambiarDato('direccion')} autoComplete="street-address" maxLength={200} required /></label>
                    </div>
                    <div className="rsv-desplegable__pie">
                      <p className="rsv-peq rsv-muted">Te la mandamos al correo en unos minutos y sustituye a la simplificada.</p>
                      <button type="submit" className="rsv-btn rsv-btn--p" disabled={pideFactura.enviando}>{pideFactura.enviando ? 'Haciendo la factura…' : 'Enviarme la factura'}</button>
                    </div>
                  </form>
                </details>
              )}

              {!r.pasada && (
                <div className="rsv-caja rsv-caja--sola" id="cambios">
                  <span className="rsv-rot">Cambios y cancelaciones</span>
                  <ul className="rsv-normas rsv-normas--1">
                    {(r.esPlan ? PLAN_TEXTO_CANCELACION : TEXTO_CANCELACION).map((t) => <li key={t}>{t}</li>)}
                  </ul>
                  {solicitud.enviada ? (
                    <p className="rsv-alerta is-ok">Recibido. Te escribimos enseguida para cerrarlo.</p>
                  ) : solicitud.abierta ? (
                    <form onSubmit={enviarSolicitud} className="rsv-form rsv-form--1">
                      <div className="rsv-campo">
                        <span className="rsv-campo__etq">¿Qué necesitas?</span>
                        <div className="rsv-chips" role="radiogroup">
                          {[['cambiar', 'Cambiar la fecha'], ['cancelar', 'Cancelar']].map(([v, t]) => (
                            <label key={v} className={`rsv-chip${solicitud.tipo === v ? ' is-activo' : ''}`}>
                              <input type="radio" checked={solicitud.tipo === v} onChange={() => setSolicitud((s) => ({ ...s, tipo: v }))} /> {t}
                            </label>
                          ))}
                        </div>
                      </div>
                      <label className="rsv-campo">
                        <span className="rsv-campo__etq">{solicitud.tipo === 'cambiar' ? '¿Qué día y hora te vendría bien?' : 'Cuéntanos el motivo (opcional)'}</span>
                        <textarea value={solicitud.mensaje} onChange={(e) => setSolicitud((s) => ({ ...s, mensaje: e.target.value }))} maxLength={1000} rows={3} />
                      </label>
                      {solicitud.tipo === 'cancelar' && (
                        <p className="rsv-nota">
                          {r.esPlan
                            ? `Faltan ${r.horasHastaInicio} h para la sesión: con menos de ${PLAN_COMUN.avisoCancelacionH} h cuenta como usada.`
                            : `Si cancelas hoy, según las condiciones te corresponde el ${r.reembolsoHoy} % del importe.`}
                        </p>
                      )}
                      <div className="rsv-botones rsv-botones--izq">
                        <button type="submit" className="rsv-btn rsv-btn--p" disabled={solicitud.enviando}>{solicitud.enviando ? 'Enviando…' : 'Enviar al estudio'}</button>
                      </div>
                    </form>
                  ) : (
                    <div className="rsv-botones rsv-botones--izq">
                      <button type="button" className="rsv-btn rsv-btn--s" onClick={() => setSolicitud((s) => ({ ...s, abierta: true }))}>Pedir un cambio o cancelar</button>
                      <a className="rsv-btn rsv-btn--s" href={wa} target="_blank" rel="noopener noreferrer"><Icono n="whatsapp" />Escribir por WhatsApp</a>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </>
  )
}

export async function getServerSideProps({ params, query, res }) {
  res.setHeader('Cache-Control', 'no-store')
  const r = await reservaPorToken(String(params.token))
  if (!r) return { notFound: true }
  const factura = await facturaDeReserva(r.id)
  // El WiFi solo en reservas confirmadas que aún no han pasado (la clave, de la variable WIFI_CLAVE)
  const conWifi = r.estado === 'confirmada' && r.fin.getTime() > Date.now()
  const wifi = conWifi ? datosWifi() : null
  return {
    props: {
      inicial: vistaPublica(r),
      token: String(params.token),
      pago: query.pago === 'ok' ? 'ok' : query.pago === 'ko' ? 'ko' : null,
      factura: factura ? { codigo: factura.codigo, simplificada: factura.simplificada } : null,
      wifi: wifi?.clave ? wifi : null,
      wifiQr: wifi?.clave ? await qrWifiSvg(wifi) : null,
    },
  }
}
