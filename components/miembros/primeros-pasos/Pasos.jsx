// Las páginas de los primeros pasos (como las de la app de las alumnas): 1 sus datos para el
// contrato, 2 firmar el contrato, 3 la fianza (Bizum o transferencia) y «¡Listo!».
// api: datos(), firmar() y fianza(), que devuelven { siguiente } (adónde ir) o, para Bizum,
// { pago } (al TPV). Las páginas de /miembros/primeros-pasos pasan API_PASOS (./api.js); la
// muestra, unas de mentira que no guardan ni cobran nada.
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import MarcoPasos, { CabezaPaso } from './MarcoPasos'
import { useRutas } from '../Marco'
import { Icono } from '../Iconos'
import { WHATSAPP } from '../formato'
import TextoContrato from '../../suscripciones/TextoContrato'
import Firma from '../../suscripciones/Firma'
import FianzaTransferencia from '../../suscripciones/Fianza'
import { contratoSecciones } from '../../../lib/suscripciones/contrato'
import { FIANZA_PLAZO_DIAS } from '../../../lib/reservas/config'
import { textoFechaCorta } from '../../../lib/reservas/tiempo'
import { irAlTpv } from '../../../lib/reservas/navegador'

function Campo({ etiqueta, error, ancho = false, nota = null, children }) {
  return (
    <label className={`ed-campo${ancho ? ' ed-ancho' : ''}${error ? ' is-error' : ''}`}>
      <span className="ed-campo__etq">{etiqueta}</span>
      {children}
      {error ? <span className="ed-error">{error}</span> : nota ? <span className="ed-nota">{nota}</span> : null}
    </label>
  )
}

const Entrada = ({ error, ...p }) => <input className="ed-input" aria-invalid={error ? 'true' : undefined} {...p} />

function Aviso({ tono = 'mal', children }) {
  return <p className={`ed-aviso ed-aviso--${tono} mb-pp__aviso`} role={tono === 'mal' ? 'alert' : 'status'}>{children}</p>
}

// ---------- 1. Tus datos ----------

export function PasoDatos({ inicial = {}, api }) {
  const router = useRouter()
  const rutas = useRutas()
  const [d, setD] = useState({
    nombre: inicial.nombre || '', apellidos: inicial.apellidos || '', documento: inicial.documento || '',
    direccion: inicial.direccion || '', telefono: inicial.telefono || '',
  })
  const [empresa, setEmpresa] = useState(Boolean(inicial.factura))
  const [f, setF] = useState({ nombre: inicial.factura?.nombre || '', nif: inicial.factura?.nif || '', direccion: inicial.factura?.direccion || '' })
  const [errores, setErrores] = useState({})
  const [aviso, setAviso] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const cambiar = (k) => (e) => setD((x) => ({ ...x, [k]: e.target.value }))
  const cambiarF = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))

  const guardar = async (e) => {
    e.preventDefault()
    setAviso(null)
    const err = {}
    if (!d.nombre.trim()) err.nombre = 'Escribe tu nombre.'
    if (!d.apellidos.trim()) err.apellidos = 'Escribe tus apellidos.'
    if (d.documento.replace(/[\s.-]/g, '').length < 5) err.documento = 'Escribe tu DNI, NIE o pasaporte.'
    if (d.telefono.replace(/\D/g, '').length < 9) err.telefono = 'Escribe un teléfono de contacto.'
    if (d.direccion.trim().length < 8) err.direccion = 'Escribe tu dirección completa (calle, número, código postal y ciudad).'
    if (empresa) {
      if (!f.nombre.trim()) err.facturaNombre = 'Escribe el nombre o la razón social.'
      if (f.nif.trim().length < 5) err.facturaNif = 'Escribe el NIF o CIF.'
      if (f.direccion.trim().length < 8) err.facturaDireccion = 'Escribe la dirección de facturación.'
    }
    setErrores(err)
    if (Object.keys(err).length) {
      setAviso('Revisa los datos marcados.')
      return
    }
    setEnviando(true)
    try {
      const r = await api.datos({ datos: d, factura: empresa ? f : null })
      router.push(r?.siguiente || rutas.contrato)
    } catch (x) {
      setEnviando(false)
      if (x.datos?.errores) setErrores(x.datos.errores)
      setAviso(x.message)
    }
  }

  return (
    <MarcoPasos paso={1}>
      <CabezaPaso ante="Paso 2 de 5 · unos 3 minutos">Tus <b>datos</b></CabezaPaso>
      <form className="mb-pp__dos" onSubmit={guardar} noValidate>
        <section className="mb-pp__caja" aria-labelledby="mb-pp-datos">
          <h2 id="mb-pp-datos" className="mb-pp__cajat">Para tu contrato <span>salen en el contrato y en tus facturas</span></h2>
          <div className="ed-campos">
            <Campo etiqueta="Nombre" error={errores.nombre}>
              <Entrada error={errores.nombre} value={d.nombre} onChange={cambiar('nombre')} autoComplete="given-name" />
            </Campo>
            <Campo etiqueta="Apellidos" error={errores.apellidos}>
              <Entrada error={errores.apellidos} value={d.apellidos} onChange={cambiar('apellidos')} autoComplete="family-name" />
            </Campo>
            <Campo etiqueta="DNI, NIE o pasaporte" error={errores.documento}>
              <Entrada error={errores.documento} value={d.documento} onChange={cambiar('documento')} autoCapitalize="characters" autoComplete="off" />
            </Campo>
            <Campo etiqueta="Teléfono" error={errores.telefono}>
              <Entrada error={errores.telefono} type="tel" value={d.telefono} onChange={cambiar('telefono')} autoComplete="tel" />
            </Campo>
            <Campo etiqueta="Dirección" ancho error={errores.direccion} nota="Calle, número, código postal y ciudad.">
              <Entrada error={errores.direccion} value={d.direccion} onChange={cambiar('direccion')} autoComplete="street-address" />
            </Campo>
          </div>
          <details className="mb-pp__empresa" open={empresa} onToggle={(e) => setEmpresa(e.currentTarget.open)}>
            <summary>
              <span>¿Factura a nombre de una empresa?</span>
              <Icono n="abajo" />
            </summary>
            <div className="ed-campos">
              <Campo etiqueta="Nombre o razón social" ancho error={errores.facturaNombre}>
                <Entrada error={errores.facturaNombre} value={f.nombre} onChange={cambiarF('nombre')} autoComplete="organization" />
              </Campo>
              <Campo etiqueta="NIF o CIF" error={errores.facturaNif}>
                <Entrada error={errores.facturaNif} value={f.nif} onChange={cambiarF('nif')} autoCapitalize="characters" />
              </Campo>
              <Campo etiqueta="Dirección de facturación" error={errores.facturaDireccion}>
                <Entrada error={errores.facturaDireccion} value={f.direccion} onChange={cambiarF('direccion')} />
              </Campo>
            </div>
          </details>
          {aviso && <Aviso>{aviso}</Aviso>}
          <div className="ed-pie">
            <Link className="ed-btn ed-btn--s ed-btn--grande" href={rutas.bienvenida}>Volver</Link>
            <button type="submit" className="ed-btn ed-btn--p ed-btn--grande" disabled={enviando} aria-busy={enviando}>{enviando ? 'Guardando…' : 'Guardar y seguir'}</button>
          </div>
        </section>
        <aside className="mb-pp__negro" aria-labelledby="mb-pp-para">
          <p id="mb-pp-para" className="mb-pp__ante">Para qué los pedimos</p>
          <p>Tu nombre, tu DNI y tu dirección van en el <b>contrato</b> que firmas en el paso siguiente.</p>
          <p>Las facturas de tus cuotas salen a tu nombre o, si lo prefieres, al de tu <b>empresa</b>.</p>
          <p>Solo los ve el estudio. Puedes cambiarlos hasta que firmes.</p>
        </aside>
      </form>
    </MarcoPasos>
  )
}

// ---------- 2. Firma tu contrato ----------

export function PasoContrato({ persona, factura = null, c, estudio, iban, codigo, api }) {
  const router = useRouter()
  const rutas = useRutas()
  const [firma, setFirma] = useState(null)
  const [acepta, setAcepta] = useState(false)
  const [errores, setErrores] = useState({})
  const [aviso, setAviso] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const t = useMemo(() => contratoSecciones({ c, persona, codigo, fecha: null, estudio, iban }), [c, persona, codigo, estudio, iban])

  const firmar = async () => {
    setAviso(null)
    const err = {}
    if (!firma) err.firma = 'Firma en el recuadro con el dedo o el ratón.'
    if (!acepta) err.acepta = 'Marca la casilla para firmar.'
    setErrores(err)
    if (Object.keys(err).length) return
    setEnviando(true)
    try {
      const r = await api.firmar({ firma, acepta })
      router.push(r?.siguiente || rutas.fianza)
    } catch (x) {
      setEnviando(false)
      if (x.datos?.errores) setErrores(x.datos.errores)
      setAviso(x.message)
    }
  }

  return (
    <MarcoPasos paso={2} estrecho>
      <CabezaPaso ante="Paso 3 de 5 · unos 2 minutos">Firma tu <b>contrato</b></CabezaPaso>
      <section className="mb-pp__caja mb-pp__tusdatos" aria-labelledby="mb-pp-tus">
        <h2 id="mb-pp-tus" className="mb-pp__cajat">Tus datos <Link className="mb-pp__cambiar" href={rutas.datos}>Cambiar</Link></h2>
        <dl className="mb-pp__resumen">
          <div><dt>Nombre</dt><dd>{[persona.nombre, persona.apellidos].filter(Boolean).join(' ')}</dd></div>
          <div><dt>Documento</dt><dd>{persona.documento}</dd></div>
          <div><dt>Dirección</dt><dd>{persona.direccion}</dd></div>
          {factura && <div><dt>Facturas a</dt><dd>{factura.nombre} · {factura.nif}</dd></div>}
        </dl>
      </section>

      <section className="mb-pp__leer" aria-labelledby="mb-pp-leer">
        <h2 id="mb-pp-leer" className="ed-sr">Lee el contrato</h2>
        <TextoContrato t={t} papel />
      </section>

      <section className="mb-pp__firmar" aria-labelledby="mb-pp-firma">
        <h2 id="mb-pp-firma" className="mb-pp__etq">Tu firma</h2>
        <Firma onCambio={setFirma} error={errores.firma} />
        <label className={`ed-check mb-pp__acepta${errores.acepta ? ' is-error' : ''}`}>
          <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} />
          <span>He leído el contrato y lo acepto. Firmo con mis datos de arriba.</span>
        </label>
        {errores.acepta && <span className="ed-error">{errores.acepta}</span>}
        {aviso && <Aviso>{aviso}</Aviso>}
      </section>

      <div className="ed-pie">
        <Link className="ed-btn ed-btn--s ed-btn--grande" href={rutas.datos}>Volver</Link>
        <button type="button" className="ed-btn ed-btn--p ed-btn--grande" disabled={enviando} onClick={firmar} aria-busy={enviando}>{enviando ? 'Firmando…' : 'Firmar el contrato'}</button>
      </div>
      <p className="ed-nota mb-pp__nota">Al firmar te llega una copia en PDF por correo y la tienes siempre en Pagos.</p>
    </MarcoPasos>
  )
}

// ---------- 3. Tu fianza ----------

// estado: 'ko' (el Bizum no salió) · 'espera' (falta el aviso del banco) · null
export function PasoFianza({ importeCent, importeTexto, limite = null, fuera = false, codigo, iban, titular, bizum = false, estado = null, api }) {
  const router = useRouter()
  const rutas = useRutas()
  const [enviando, setEnviando] = useState(null)
  const [aviso, setAviso] = useState(null)
  const [intentos, setIntentos] = useState(0)
  // Esperando el aviso del banco: se vuelve a mirar cada 4 s (como al pagar el alta)
  useEffect(() => {
    if (estado !== 'espera' || intentos >= 15) return
    const t = setTimeout(() => {
      setIntentos((n) => n + 1)
      router.replace(router.asPath, undefined, { scroll: false })
    }, 4000)
    return () => clearTimeout(t)
  }, [estado, intentos, router])

  const pagarBizum = async () => {
    setAviso(null)
    setEnviando('bizum')
    try {
      const r = await api.fianza({ accion: 'bizum', origen: 'pasos' })
      if (r?.pago) irAlTpv(r.pago)
      else router.push(r?.siguiente || rutas.listo)
    } catch (x) {
      setEnviando(null)
      setAviso(x.message)
    }
  }
  const seguir = (hecha) => async () => {
    setAviso(null)
    setEnviando(hecha ? 'hecha' : 'luego')
    try {
      const r = await api.fianza({ hecha })
      router.push(r?.siguiente || rutas.listo)
    } catch (x) {
      setEnviando(null)
      setAviso(x.message)
    }
  }
  const plazo = limite ? `antes del ${textoFechaCorta(limite)}` : `en los ${FIANZA_PLAZO_DIAS} días siguientes`

  return (
    <MarcoPasos paso={3}>
      <CabezaPaso ante="Paso 4 de 5 · unos 2 minutos" texto={`Son ${importeTexto} de depósito de garantía. No lleva IVA y se devuelve al terminar tu suscripción si el estudio y el equipo quedan bien.`}>
        Tu <b>fianza</b>
      </CabezaPaso>
      {estado === 'ko' && <Aviso>El pago con Bizum no se ha completado y no se ha cobrado nada. Puedes intentarlo otra vez o hacer la transferencia.</Aviso>}
      {estado === 'espera' && (
        <Aviso tono="info">
          {intentos >= 15
            ? 'El banco está tardando más de lo normal. Si has pagado, la marcaremos como recibida en cuanto nos llegue el aviso; si no, escríbenos.'
            : <><span className="ed-giro" aria-hidden="true" />Estamos esperando la confirmación del banco. Un momento…</>}
        </Aviso>
      )}
      {fuera && <Aviso>El plazo para la fianza acabó el {textoFechaCorta(limite)}. Hazla cuanto antes.</Aviso>}
      {aviso && <Aviso>{aviso}</Aviso>}
      <div className="mb-pp__dos">
        <div className="mb-pp__columna">
          {bizum && (
            <section className="mb-pp__caja mb-pp__bizum" aria-labelledby="mb-pp-bizum">
              <h2 id="mb-pp-bizum" className="mb-pp__cajat">Con Bizum <span>al momento</span></h2>
              <p className="mb-pp__texto">Pagas <b>{importeTexto}</b> con Bizum desde tu móvil, en la página segura del banco. En cuanto se paga, ya puedes reservar.</p>
              <button type="button" className="ed-btn ed-btn--p ed-btn--grande ed-btn--ancho mb-pp__seguir" onClick={pagarBizum} disabled={Boolean(enviando) || estado === 'espera'} aria-busy={enviando === 'bizum'}>
                {enviando === 'bizum' ? 'Abriendo Bizum…' : `Pagar ${importeTexto} con Bizum`}
              </button>
            </section>
          )}
          <section className="mb-pp__caja mb-pp__transferencia" aria-labelledby="mb-pp-transf">
            <h2 id="mb-pp-transf" className="mb-pp__cajat">{bizum ? 'O por transferencia' : 'Por transferencia'} <span>{plazo}</span></h2>
            <p className="mb-pp__texto">Haz una transferencia de <b>{importeTexto}</b> {plazo}. Cuando nos llegue te avisamos por correo y ya puedes reservar.</p>
            {iban ? (
              <FianzaTransferencia importeCent={importeCent} iban={iban} titular={titular} codigo={codigo} limite={limite} soloDatos />
            ) : (
              <>
                <p className="mb-pp__texto">Te pasamos los datos de la cuenta por WhatsApp. Pon como concepto <b>Fianza {codigo}</b>.</p>
                <a className="ed-btn ed-btn--s ed-btn--grande mb-pp__seguir" href={WHATSAPP} target="_blank" rel="noopener noreferrer"><Icono n="whatsapp" />Pedir los datos por WhatsApp</a>
              </>
            )}
            <div className="ed-pie">
              <button type="button" className="ed-btn ed-btn--s ed-btn--grande" onClick={seguir(false)} disabled={Boolean(enviando)} aria-busy={enviando === 'luego'}>{enviando === 'luego' ? 'Un momento…' : 'La haré luego'}</button>
              <button type="button" className="ed-btn ed-btn--p ed-btn--grande" onClick={seguir(true)} disabled={Boolean(enviando)} aria-busy={enviando === 'hecha'}>{enviando === 'hecha' ? 'Guardando…' : 'Ya la he hecho'}</button>
            </div>
          </section>
        </div>
        <aside className="mb-pp__negro" aria-labelledby="mb-pp-que">
          <p id="mb-pp-que" className="mb-pp__ante">La fianza</p>
          <p>Es el depósito de garantía de tu contrato: <b>{importeTexto}</b>, una sola vez.</p>
          <p>No es una cuota: no lleva IVA ni factura.</p>
          <p>Te la devolvemos al terminar tu suscripción si el estudio y el equipo quedan bien.</p>
          <p>Hace falta para <b>reservar tu primera sesión</b>.{bizum ? ' Con Bizum es al momento; por transferencia, cuando nos llegue.' : ' Te avisamos por correo en cuanto nos llegue.'}</p>
        </aside>
      </div>
    </MarcoPasos>
  )
}

// ---------- ¡Listo! ----------

// Con la fianza por llegar aún no puede reservar: se le dice qué falta en vez de la primera sesión.
// fianzaAvisada: dijo «Ya la he hecho» (si no, la dejó para luego).
export function Listo({ horasTexto, restantesTexto, periodoTexto, fianzaBizum = false, fianzaPendiente = false, fianzaAvisada = false, fianzaTexto = '' }) {
  const rutas = useRutas()
  if (fianzaPendiente) return <ListoSinFianza {...{ horasTexto, restantesTexto, periodoTexto, fianzaAvisada, fianzaTexto }} />
  return (
    <MarcoPasos paso={4}>
      <div className="ed-fin mb-pp__fin">
        <div className="ed-fin__check" aria-hidden="true"><Icono n="ok" /></div>
        <p className="mb-pp__ante">{fianzaBizum ? 'Tu contrato firmado y tu fianza recibida' : 'Tu contrato, firmado'}</p>
        <h1 className="mb-pp__titulo">Ya estás <b>dentro</b></h1>
        <p className="mb-pp__fintexto">
          Ya puedes reservar con {restantesTexto ? `las ${restantesTexto} que te quedan` : `tus ${horasTexto}`} de este mes.
          {fianzaBizum ? ' Hemos recibido tu fianza por Bizum: no tienes que hacer nada más.' : ''}
        </p>
        <div className="mb-pp__siguientes">
          <Link href={rutas.primera}>
            <span className="mb-pp__ante">Ahora</span>
            <strong>Reserva tu primera sesión</strong>
            <small>Elige día y hora con las horas de tu plan</small>
          </Link>
          <Link href={rutas.inicio}>
            <span className="mb-pp__ante">{periodoTexto || 'Este mes'}</span>
            <strong>Tus horas de este mes <span className="mb-pp__cifra">{restantesTexto || horasTexto}</span></strong>
            <small>Las que no uses no pasan al mes siguiente</small>
          </Link>
          <a href={WHATSAPP} target="_blank" rel="noopener noreferrer">
            <span className="mb-pp__ante">Cuando quieras</span>
            <strong>Escríbenos por WhatsApp</strong>
            <small>Para cualquier duda del estudio o de tu plan</small>
          </a>
        </div>
        <div className="mb-pp__botones">
          <Link className="ed-btn ed-btn--p ed-btn--grande" href={rutas.primera}>Reservar mi primera sesión</Link>
          <Link className="ed-btn ed-btn--s ed-btn--grande" href={rutas.inicio}>Ir a mi área</Link>
        </div>
      </div>
    </MarcoPasos>
  )
}

function ListoSinFianza({ horasTexto, restantesTexto, periodoTexto, fianzaAvisada, fianzaTexto }) {
  const rutas = useRutas()
  const aFianza = rutas.fianzaInicio || `${rutas.inicio}#fianza`
  // Si la dejó para luego, el paso de la fianza sigue sin hacer
  return (
    <MarcoPasos paso={fianzaAvisada ? 4 : 3}>
      <div className="ed-fin mb-pp__fin">
        <div className="ed-fin__check" aria-hidden="true"><Icono n={fianzaAvisada ? 'reloj' : 'pagos'} /></div>
        <p className="mb-pp__ante">Tu contrato, firmado</p>
        <h1 className="mb-pp__titulo">{fianzaAvisada ? <>Ya casi <b>está</b></> : <>Falta tu <b>fianza</b></>}</h1>
        <p className="mb-pp__fintexto">
          {fianzaAvisada
            ? 'Estamos esperando tu transferencia. En cuanto nos llegue te avisamos por correo y ya puedes reservar tu primera sesión.'
            : `Para reservar tu primera sesión, deja la fianza${fianzaTexto ? ` de ${fianzaTexto}` : ''}. La tienes en el inicio de tu área.`}
        </p>
        <div className="mb-pp__siguientes">
          <Link href={aFianza}>
            <span className="mb-pp__ante">{fianzaAvisada ? 'En camino' : 'Ahora'}</span>
            <strong>{fianzaAvisada ? 'Tu fianza' : 'Deja tu fianza'}{fianzaTexto ? <span className="mb-pp__cifra">{fianzaTexto}</span> : null}</strong>
            <small>{fianzaAvisada ? 'Te escribimos cuando la recibamos' : 'Es lo único que falta para reservar'}</small>
          </Link>
          <Link href={rutas.inicio}>
            <span className="mb-pp__ante">{periodoTexto || 'Este mes'}</span>
            <strong>Tus horas de este mes <span className="mb-pp__cifra">{restantesTexto || horasTexto}</span></strong>
            <small>Las que no uses no pasan al mes siguiente</small>
          </Link>
          <a href={WHATSAPP} target="_blank" rel="noopener noreferrer">
            <span className="mb-pp__ante">Cuando quieras</span>
            <strong>Escríbenos por WhatsApp</strong>
            <small>Para cualquier duda del estudio o de tu plan</small>
          </a>
        </div>
        <div className="mb-pp__botones">
          <Link className="ed-btn ed-btn--p ed-btn--grande" href={fianzaAvisada ? rutas.inicio : aFianza}>{fianzaAvisada ? 'Ir a mi área' : 'Dejar la fianza'}</Link>
        </div>
      </div>
    </MarcoPasos>
  )
}
