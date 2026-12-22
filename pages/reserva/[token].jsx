// Página privada de cada reserva (el enlace va en el correo de confirmación): la confirmación, cómo
// llegar y aparcar, lo que hay en el estudio (con el WiFi), las normas, la factura con sus datos (se
// despliega) y los cambios o cancelaciones. Con el diseño Editorial de /reservar (como la academia,
// 21-12-2026): a la izquierda el título y «Tu reserva», a la derecha lo demás; en el móvil, el
// resumen va arriba. Sin confirmar (pendiente, sin pagar, en revisión, cancelada): una sola caja.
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
import BarraArriba from '../../components/reservas/BarraArriba'
import Icono from '../../components/reservas/Icono'
import Titular from '../../components/reservas/Titular'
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
const mayus = (x) => `${x[0].toUpperCase()}${x.slice(1)}`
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
    <div className="ra-wifi">
      <div className="ra-wifi__txt">
        <p className="ed-rot ra-wifi__rot"><Icono n="wifi" />WiFi</p>
        <dl className="ra-wifi__datos">
          <div><dt>Red</dt><dd>{wifi.red}</dd></div>
          <div><dt>Clave</dt><dd>{wifi.clave}</dd></div>
        </dl>
        <button type="button" className="ed-fianza__copiar" onClick={copiar}>
          <Icono n={copiada ? 'ok' : 'copiar'} />{copiada ? 'Copiada' : 'Copiar clave'}
        </button>
        {qr && <p className="ed-nota ra-wifi__qr-txt">O apunta al código con la cámara del móvil y te conectas sin escribir nada.</p>}
      </div>
      {qr && <div className="ra-wifi__qr" dangerouslySetInnerHTML={{ __html: qr }} />}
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

  const incluida = r.esPlan && r.importe.startsWith('Incluida')
  const estado = {
    confirmada: { texto: incluida ? 'Sesión de tu plan' : pagada ? 'Pagada' : 'Confirmada', tono: 'ok' },
    pendiente: { texto: 'Pendiente de pago', tono: 'aviso' },
    caducada: { texto: 'Sin pagar', tono: 'apagado' },
    conflicto: { texto: 'Pago en revisión', tono: 'aviso' },
    cancelada: { texto: 'Cancelada', tono: 'apagado' },
  }[r.estado]

  const titulo = {
    confirmada: r.pasada ? 'Gracias por venir' : 'Tu reserva está confirmada',
    pendiente: esperando ? 'Confirmando el pago' : 'Falta el pago',
    caducada: 'La reserva no se llegó a pagar',
    conflicto: 'Estamos revisando tu pago',
    cancelada: 'Reserva cancelada',
  }[r.estado]

  let intro = null
  if (confirmada) intro = r.pasada ? `Gracias por venir, ${r.nombre}. Si necesitas algo de esta reserva, escríbenos.` : `Gracias, ${r.nombre}. Te hemos mandado la confirmación a ${r.email}. El día antes te recordamos la hora.`
  if (r.estado === 'pendiente' && esperando) intro = <><span className="ed-giro" />El banco nos está confirmando el pago. Esto tarda unos segundos.</>
  if (r.estado === 'pendiente' && !esperando) {
    intro = pago === 'ok'
      ? 'El banco aún no nos ha confirmado el pago. Si te ha llegado el cargo, recibirás el correo de confirmación en unos minutos. Si no, puedes volver a intentarlo.'
      : 'El pago no se ha completado. Tu hora sigue guardada unos minutos: puedes volver a intentarlo.'
  }
  if (r.estado === 'caducada') intro = 'Pasó el tiempo para pagar y la hora se liberó. Si sigue libre, puedes pagarla ahora. Si no, haz una reserva nueva.'
  if (r.estado === 'conflicto') intro = 'Hemos recibido tu pago, pero tenemos que revisar la hora con el estudio. Te escribimos enseguida por WhatsApp o correo.'
  if (r.estado === 'cancelada') intro = r.reembolso ? `Te devolvemos ${r.reembolso}. Puede tardar unos días en verse en tu cuenta.` : 'Esta reserva ya no está activa.'

  // Lo que pidió: el fondo con sus metros y el equipo (incluido)
  const equipo = r.equipo || []
  const fondoTexto = r.fondo ? r.fondo.replace(' · ', ', ') : null
  const extras = [fondoTexto && minus(fondoTexto), ...equipo.map(minus)].filter(Boolean)

  const tonoEstado = { ok: 'bien', aviso: 'aviso', apagado: 'neutro' }[estado.tono]
  const cabecera = (
    <>
      <div className="ra-estado">
        <span className={`ed-estado ed-estado--${tonoEstado}`}>{estado.tono === 'ok' && <Icono n="ok" />}{estado.texto}</span>
        <span className="ed-ante">Reserva {r.codigo}</span>
      </div>
      <h1 className="ed-t1"><Titular texto={titulo} /></h1>
      {intro && <p className="ed-texto ra-intro__txt">{intro}</p>}
    </>
  )

  const avisos = (error || pideFactura.hecha) && (
    <div className="ra-avisos">
      {error && <p className="ra-alerta is-error" role="alert">{error}</p>}
      {pideFactura.hecha && (
        <p className="ra-alerta is-ok">Hecho: {pideFactura.hecha.enviada ? `te hemos enviado la factura ${pideFactura.hecha.codigo} a tu correo` : `ya tienes la factura ${pideFactura.hecha.codigo}`}. Sustituye a la simplificada. <a className="ed-enl-s" href={pdf}>Descargar el PDF</a></p>
      )}
    </div>
  )

  const filas = (
    <>
      <div><dt>Día</dt><dd>{mayus(textoDia(r.fecha))}</dd></div>
      <div><dt>Hora</dt><dd>De {r.horaInicio} a {r.horaFin}</dd></div>
      <div><dt>Duración</dt><dd>{r.duracionTexto}</dd></div>
      {r.estudioImporte && (
        <>
          <div><dt>Alquiler</dt><dd>{r.estudioImporte}</dd></div>
          <div><dt>{fondoTexto}</dt><dd>{r.fondoImporte}</dd></div>
        </>
      )}
    </>
  )

  // ---------- Sin confirmar: pendiente, sin pagar, en revisión o cancelada ----------
  if (!confirmada) {
    return (
      <>
        <Head>
          <title>{`Reserva ${r.codigo} | AR Studio`}</title>
          <meta name="robots" content="noindex, nofollow" />
        </Head>
        <LetrasPlataforma />
        <main className="ra-pagina">
          <div className="ed ra">
            <BarraArriba whatsapp={wa} />
            <div className="ra-cuerpo ra-cuerpo--estrecho">
              <section className="ra-caja ra-sola">
                {cabecera}
                {avisos}
                <div className="ra-sola__res">
                  <h2 className="ed-t2">Tu reserva</h2>
                  <dl className="ed-dl ra-dl">{filas}</dl>
                  <div className="ed-total ra-total">
                    <span>{pagada ? 'Pagado' : 'Importe'}<small>IVA incluido</small></span>
                    <b>{r.importe}</b>
                  </div>
                </div>
                {['pendiente', 'caducada'].includes(r.estado) && !esperando && r.origen === 'web' && (
                  <div className="ra-botones">
                    <button type="button" className="ed-btn ed-btn--p ed-btn--grande ed-btn--ancho" disabled={pagando} onClick={reintentar}>{pagando ? 'Abriendo el pago…' : `Pagar ${r.importe}`}</button>
                    <Link className="ed-btn ed-btn--s ed-btn--grande ed-btn--ancho" href="/reservar">Hacer otra reserva</Link>
                  </div>
                )}
                {['conflicto', 'cancelada'].includes(r.estado) && (
                  <div className="ra-botones">
                    <a className="ed-btn ed-btn--p ed-btn--sin ed-btn--grande ed-btn--ancho" href={wa} target="_blank" rel="noopener noreferrer"><Icono n="whatsapp" />Escribir por WhatsApp</a>
                  </div>
                )}
                <p className="ra-nota"><Icono n="mapa" /><span>{r.direccion}</span></p>
              </section>
            </div>
          </div>
        </main>
      </>
    )
  }

  // ---------- Confirmada ----------
  const resumen = (
    <aside className="ra-caja ra-res">
      <div className="ra-res__in">
        <div className="ed-caja__cab"><h2 className="ed-t2">Tu reserva</h2></div>
        <dl className="ed-dl ra-dl">
          {filas}
          {equipo.length > 0 && <div><dt>Equipo</dt><dd>{juntar(equipo)}</dd></div>}
        </dl>
        {incluida ? (
          <div className="ed-total ra-total ra-total--texto"><span>Importe</span><b>{r.importe}</b></div>
        ) : (
          <div className="ed-total ra-total">
            <span>{pagada ? 'Pagado' : 'Total'}<small>IVA incluido</small></span>
            <b>{r.importe}</b>
          </div>
        )}
        {!r.pasada && (
          <div className="ra-botones">
            <a className="ed-btn ed-btn--p ed-btn--grande ed-btn--ancho" href={`/api/reservas/${token}/ics`}><Icono n="agenda" />Añadir a mi calendario</a>
            <a className="ed-btn ed-btn--s ed-btn--grande ed-btn--ancho" href={r.mapa} target="_blank" rel="noopener noreferrer"><Icono n="mapa" />Cómo llegar</a>
          </div>
        )}
        <ul className="ra-enls">
          {!r.pasada && <li><a className="ed-enl" href={enlaceGoogle(r)} target="_blank" rel="noopener noreferrer">Añadirla a Google Calendar<Icono n="flecha" /></a></li>}
          {factura && <li><a className="ed-enl" href={pdf}>Descargar la factura {factura.codigo}<Icono n="flecha" /></a></li>}
          {!r.pasada ? (
            <li><button type="button" className="ed-enl" onClick={abrirSolicitud}>Pedir un cambio o cancelar<Icono n="flecha" /></button></li>
          ) : (
            <li><a className="ed-enl" href={wa} target="_blank" rel="noopener noreferrer">Escribir por WhatsApp<Icono n="flecha" /></a></li>
          )}
        </ul>
      </div>
    </aside>
  )

  return (
    <>
      <Head>
        <title>{`Reserva ${r.codigo} | AR Studio`}</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <LetrasPlataforma />
      <main className="ra-pagina">
        <div className="ed ra">
          <BarraArriba whatsapp={wa} />
          <div className="ra-cuerpo">
            <div className="ra-rej ra-rej--ficha">
              <section className="ra-caja ra-intro">
                {cabecera}
                {avisos}
              </section>

              {resumen}

              <div className="ra-caja ra-main">
                {!r.pasada && (
                  <section className="ra-sec">
                    <div className="ed-caja__cab"><h2 className="ed-t2">Cómo llegar y aparcar</h2></div>
                    <p className="ra-direccion"><b>{calle}</b><span>{barrio}</span></p>
                    <p className="ed-texto">{TEXTO_PARKING} Puedes entrar a partir de las {r.horaInicio}.</p>
                    <div className="ra-botones ra-botones--fila">
                      <a className="ed-btn ed-btn--s" href={r.parking} target="_blank" rel="noopener noreferrer">Ver dónde aparcar</a>
                      <a className="ed-btn ed-btn--s" href={r.mapa} target="_blank" rel="noopener noreferrer">Abrir en Maps</a>
                    </div>
                  </section>
                )}

                {!r.pasada && (
                  <section className="ra-sec">
                    <div className="ed-caja__cab"><h2 className="ed-t2">En el estudio tienes</h2></div>
                    {wifi && <CajaWifi wifi={wifi} qr={wifiQr} />}
                    <ul className="ra-lista">
                      {EN_EL_ESTUDIO.map((x) => <li key={x}><Icono n="ok" /><span>{x}</span></li>)}
                    </ul>
                    {(equipo.length > 0 || r.fondo) && (
                      <p className="ed-texto ra-texto">
                        {equipo.length > 0 && <>Y lo que pediste: <b>{juntar(equipo.map(minus))}</b>, incluido. Te lo dejamos preparado. </>}
                        {r.fondo && (r.fondoImporte
                          ? <><b>{fondoTexto}</b>, ya pagado. El fondo lo montas y desmontas tú. Si ese día usas más metros, la diferencia se paga allí por Bizum.</>
                          : <>Fondos: <b>{fondoTexto}</b>. Se pagan 20 € + IVA por metro usado el mismo día, por Bizum o transferencia, y el montaje es por tu cuenta.</>)}
                      </p>
                    )}
                  </section>
                )}

                {!r.pasada && (
                  <section className="ra-sec">
                    <div className="ed-caja__cab"><h2 className="ed-t2">Antes de venir, léete esto</h2></div>
                    <ul className="ra-normas">
                      {NORMAS_CLAVE.map(([t, d]) => <li key={t}><b>{t}</b>{d ? ` ${d}` : ''}</li>)}
                    </ul>
                    <Link className="ed-enl ra-mas" href="/condiciones" target="_blank">Leer todas las condiciones<Icono n="flecha" /></Link>
                  </section>
                )}

                {puedePedirFactura && (
                  <details className="ra-sec ra-desp" id="factura" open={pideFactura.abierta} onToggle={(e) => { const abierta = e.currentTarget.open; setPideFactura((f) => (f.abierta === abierta ? f : { ...f, abierta })) }}>
                    <summary>
                      <div>
                        <h2 className="ed-t2">¿Necesitas factura con tus datos?</h2>
                        <p className="ed-texto">Ahora tienes la simplificada (el ticket). Te hacemos la completa a tu nombre o al de tu empresa.</p>
                      </div>
                      <span className="ed-btn ed-btn--s ra-desp__btn">Pedir factura<Icono n="abajo" /></span>
                    </summary>
                    <form className="ra-desp__cuerpo" onSubmit={pedirFacturaCompleta}>
                      <div className="ed-campos">
                        <label className="ed-campo"><span className="ed-campo__etq">Nombre o razón social</span><input className="ed-input" value={pideFactura.nombre} onChange={cambiarDato('nombre')} autoComplete="organization" maxLength={120} required /></label>
                        <label className="ed-campo"><span className="ed-campo__etq">NIF o CIF</span><input className="ed-input" value={pideFactura.nif} onChange={cambiarDato('nif')} maxLength={20} required /></label>
                        <label className="ed-campo ed-ancho"><span className="ed-campo__etq">Dirección de facturación</span><input className="ed-input" value={pideFactura.direccion} onChange={cambiarDato('direccion')} autoComplete="street-address" maxLength={200} required /></label>
                      </div>
                      <div className="ra-pie">
                        <p className="ed-nota">Te la mandamos al correo en unos minutos y sustituye a la simplificada.</p>
                        <button type="submit" className="ed-btn ed-btn--p" disabled={pideFactura.enviando}>{pideFactura.enviando ? 'Haciendo la factura…' : 'Enviarme la factura'}</button>
                      </div>
                    </form>
                  </details>
                )}

                {!r.pasada && (
                  <section className="ra-sec" id="cambios">
                    <div className="ed-caja__cab"><h2 className="ed-t2">Cambios y cancelaciones</h2></div>
                    <ul className="ra-normas">
                      {(r.esPlan ? PLAN_TEXTO_CANCELACION : TEXTO_CANCELACION).map((t) => <li key={t}>{t}</li>)}
                    </ul>
                    {solicitud.enviada ? (
                      <p className="ra-alerta is-ok">Recibido. Te escribimos enseguida para cerrarlo.</p>
                    ) : solicitud.abierta ? (
                      <form onSubmit={enviarSolicitud} className="ed-campos ed-campos--1 ra-solicitud">
                        <div className="ed-campo">
                          <span className="ed-campo__etq">¿Qué necesitas?</span>
                          <div className="ed-chips ra-chips" role="radiogroup">
                            {[['cambiar', 'Cambiar la fecha'], ['cancelar', 'Cancelar']].map(([v, t]) => (
                              <label key={v} className={`ed-chip ra-chip${solicitud.tipo === v ? ' is-on' : ''}`}>
                                <input type="radio" name="solicitud" checked={solicitud.tipo === v} onChange={() => setSolicitud((x) => ({ ...x, tipo: v }))} />{t}
                              </label>
                            ))}
                          </div>
                        </div>
                        <label className="ed-campo">
                          <span className="ed-campo__etq">{solicitud.tipo === 'cambiar' ? '¿Qué día y hora te vendría bien?' : 'Cuéntanos el motivo'}{solicitud.tipo === 'cancelar' && <small> (opcional)</small>}</span>
                          <textarea className="ed-input" value={solicitud.mensaje} onChange={(e) => setSolicitud((x) => ({ ...x, mensaje: e.target.value }))} maxLength={1000} rows={3} />
                        </label>
                        {solicitud.tipo === 'cancelar' && (
                          <p className="ra-nota ra-nota--caja"><Icono n="info" /><span>
                            {r.esPlan
                              ? `Faltan ${r.horasHastaInicio} h para la sesión: con menos de ${PLAN_COMUN.avisoCancelacionH} h cuenta como usada.`
                              : `Si cancelas hoy, según las condiciones te corresponde el ${r.reembolsoHoy} % del importe.`}
                          </span></p>
                        )}
                        <div className="ra-botones ra-botones--fila">
                          <button type="submit" className="ed-btn ed-btn--p" disabled={solicitud.enviando}>{solicitud.enviando ? 'Enviando…' : 'Enviar al estudio'}</button>
                        </div>
                      </form>
                    ) : (
                      <div className="ra-botones ra-botones--fila">
                        <button type="button" className="ed-btn ed-btn--s" onClick={() => setSolicitud((x) => ({ ...x, abierta: true }))}>Pedir un cambio o cancelar</button>
                        <a className="ed-btn ed-btn--s" href={wa} target="_blank" rel="noopener noreferrer"><Icono n="whatsapp" />Escribir por WhatsApp</a>
                      </div>
                    )}
                  </section>
                )}

                {r.pasada && (
                  <section className="ra-sec">
                    <div className="ed-caja__cab"><h2 className="ed-t2">¿Necesitas algo?</h2></div>
                    <p className="ed-texto">Si te falta algo de esta reserva o quieres volver, escríbenos por WhatsApp al {ESTUDIO.whatsappVisible}.</p>
                    <div className="ra-botones ra-botones--fila">
                      <a className="ed-btn ed-btn--p ed-btn--sin" href={wa} target="_blank" rel="noopener noreferrer"><Icono n="whatsapp" />Escribir por WhatsApp</a>
                      <Link className="ed-btn ed-btn--s" href="/reservar">Hacer otra reserva</Link>
                    </div>
                  </section>
                )}
              </div>
            </div>
          </div>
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
