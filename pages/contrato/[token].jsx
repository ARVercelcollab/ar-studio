// Contrato de suscripción de cada miembro (el enlace llega por correo y al volver del pago).
// Solo funciona con el pago confirmado: antes enseña que se está confirmando el pago.
// Al volver del banco con el pago hecho entra sola en su área (una vez y en las 2 h siguientes al
// pago: entrarTrasPago) y allí hace sus datos, la firma y la fianza. Si no puede (lo abre días
// después, desde otro móvil…), ve el contrato como siempre y «Entrar en mi área» (enlace por correo).
// Diseño Editorial (como la maqueta «contrato»): el contrato en su hoja a la izquierda, con la
// fianza debajo, y a la derecha tus datos, la firma y el botón. En el móvil, uno debajo de otro.
import Head from 'next/head'
import { useRouter } from 'next/router'
import { useCallback, useEffect, useMemo, useState } from 'react'
import TextoContrato from '../../components/suscripciones/TextoContrato'
import Firma from '../../components/suscripciones/Firma'
import FianzaTransferencia from '../../components/suscripciones/Fianza'
import Cabecera, { PASOS_ALTA } from '../../components/suscripciones/Cabecera'
import { VueltaDelBanco } from '../../components/miembros/alta/HazteMiembro'
import { contratoSecciones } from '../../lib/suscripciones/contrato'
import { PLANES, ESTUDIO, formatoEuros } from '../../lib/reservas/config'
import { textoFechaCorta, fechaMadrid, horaMadrid } from '../../lib/reservas/tiempo'
import { irAlTpv, pedirJson } from '../../lib/reservas/navegador'

function Campo({ etiqueta, error, children }) {
  return (
    <label className={`ed-campo${error ? ' is-error' : ''}`}>
      <span className="ed-campo__etq">{etiqueta}</span>
      {children}
      {error && <span className="ed-error">{error}</span>}
    </label>
  )
}

// Un campo de texto con su error marcado
const Entrada = ({ error, ...p }) => <input className="ed-input" aria-invalid={error ? 'true' : undefined} {...p} />

const wa = `https://wa.me/${ESTUDIO.whatsapp}`

// Recién pagada el alta: abre su sesión y va a su área (la bienvenida con sus primeros pasos).
// Si el servidor dice que no (ya se usó, pasó el tiempo…), onNo enseña el contrato de siempre.
function EntrandoEnElArea({ token, planNombre, importeTexto, onNo }) {
  useEffect(() => {
    let vivo = true
    pedirJson(`/api/suscripciones/entrar/${token}`, { method: 'POST' })
      .then((r) => {
        if (!vivo) return
        if (r?.ok) window.location.replace('/miembros')
        else onNo()
      })
      .catch(() => vivo && onNo())
    return () => {
      vivo = false
    }
  }, [token, onNo])
  return <VueltaDelBanco planNombre={planNombre} importeTexto={importeTexto} />
}

// «Entrar en mi área»: le manda el enlace de entrada a su correo (el mismo de /miembros/entrar)
function EntrarEnMiArea({ email, texto }) {
  const [estado, setEstado] = useState(null)
  const pedir = async () => {
    setEstado('enviando')
    try {
      const r = await pedirJson('/api/miembros/enlace', { method: 'POST', body: { email } })
      setEstado({ tono: 'bien', texto: r?.mensaje || 'Te hemos mandado el enlace. Mira tu correo.' })
    } catch (e) {
      setEstado({ tono: 'mal', texto: e.message })
    }
  }
  return (
    <div className="mb-contrato__area">
      <p className="ed-nota">{texto} Te mandamos un enlace para entrar a <b>{email}</b>.</p>
      <button type="button" className="ed-btn ed-btn--s ed-btn--grande" onClick={pedir} disabled={estado === 'enviando'} aria-busy={estado === 'enviando'}>
        {estado === 'enviando' ? 'Enviando…' : 'Entrar en mi área'}
      </button>
      {estado && estado !== 'enviando' && <p className={`ed-aviso ed-aviso--${estado.tono}`} role="status">{estado.texto}</p>}
    </div>
  )
}

// Aún no hay suscripción: el pago se está confirmando o no se completó
function EsperandoPago({ alta, token, pago, soloTarjeta }) {
  const router = useRouter()
  const [intentos, setIntentos] = useState(0)
  const [error, setError] = useState(null)
  const [pagando, setPagando] = useState(false)
  const fallido = alta.estado === 'fallida' || pago === 'ko'
  useEffect(() => {
    if (fallido || alta.estado === 'duplicada' || intentos >= 15) return
    const t = setTimeout(() => {
      setIntentos((n) => n + 1)
      router.replace(router.asPath, undefined, { scroll: false })
    }, 4000)
    return () => clearTimeout(t)
  }, [fallido, alta.estado, intentos, router])
  const reintentar = async () => {
    setPagando(true)
    setError(null)
    try {
      const r = await pedirJson('/api/suscripciones/alta', { method: 'POST', body: { accion: 'reintentar', token } })
      irAlTpv(r.pago)
    } catch (e) {
      setPagando(false)
      setError(e.message)
    }
  }
  // Ya tenía una suscripción activa con ese correo: no se ha creado otra y se le devuelve el pago
  if (alta.estado === 'duplicada') {
    return (
      <>
        <span className="ed-estado ed-estado--aviso">Ya eres miembro</span>
        <h1 className="ed-t1 mb-ficha__t">Ya tienes una suscripción <b>activa</b></h1>
        <p className="mb-ficha__intro">Con este correo ya hay una suscripción en marcha, así que no hemos creado otra. Te devolvemos este pago en los próximos días.</p>
        <p className="ed-nota">Si querías cambiar de plan o es un error, escríbenos por <a className="ed-enl-s" href={wa} target="_blank" rel="noopener noreferrer">WhatsApp</a>.</p>
      </>
    )
  }
  if (fallido) {
    return (
      <>
        <span className="ed-estado ed-estado--mal">Pago no completado</span>
        <h1 className="ed-t1 mb-ficha__t">El pago no se ha <b>completado</b></h1>
        <p className="mb-ficha__intro">No se ha cobrado nada. Puedes intentarlo de nuevo {soloTarjeta ? 'con tarjeta (la cuota de cada mes se cobra en ella)' : 'con tarjeta o Bizum'}.</p>
        {error && <p className="ed-aviso ed-aviso--mal" role="alert">{error}</p>}
        <button type="button" className="ed-btn ed-btn--p ed-btn--grande mb-ficha__boton" disabled={pagando} onClick={reintentar} aria-busy={pagando}>
          {pagando ? 'Abriendo el pago…' : `Pagar ${formatoEuros(alta.importeCent)}`}
        </button>
        <p className="ed-nota">¿Algún problema? Escríbenos por <a className="ed-enl-s" href={wa} target="_blank" rel="noopener noreferrer">WhatsApp</a>.</p>
      </>
    )
  }
  return (
    <>
      <span className="ed-estado ed-estado--aviso">Confirmando el pago</span>
      <h1 className="ed-t1 mb-ficha__t">Un <b>momento…</b></h1>
      <p className="mb-ficha__intro"><span className="ed-giro" aria-hidden="true" />Estamos esperando la confirmación del banco. En cuanto llegue, entras en tu área para terminar.</p>
      {intentos >= 15 && <p className="ed-nota">Está tardando más de lo normal. Si has pagado, te llegará un correo con el enlace a tu contrato y a tu área. Si no, escríbenos por <a className="ed-enl-s" href={wa} target="_blank" rel="noopener noreferrer">WhatsApp</a>.</p>}
    </>
  )
}

export default function PaginaContrato(p) {
  const router = useRouter()
  const [sinEntrar, setSinEntrar] = useState(false)
  const noEntra = useCallback(() => setSinEntrar(true), [])
  if (p.tipo === 'contrato' && p.entrar && !sinEntrar) {
    return (
      <>
        <Head><title>Entrando en tu área | AR Studio</title><meta name="robots" content="noindex, nofollow" /></Head>
        <EntrandoEnElArea token={p.token} planNombre={p.entrar.planNombre} importeTexto={p.entrar.importeTexto} onNo={noEntra} />
      </>
    )
  }
  if (p.tipo === 'alta') {
    return (
      <>
        <Head><title>Tu suscripción | AR Studio</title><meta name="robots" content="noindex, nofollow" /></Head>
        <div className="ed mb-suelta">
          <Cabecera paso={1} pasos={PASOS_ALTA} />
          <main className="ed-cuerpo ed-cuerpo--estrecho mb-ficha">
            <EsperandoPago alta={p.alta} token={p.token} pago={p.pago} soloTarjeta={Boolean(p.soloTarjeta)} />
          </main>
        </div>
      </>
    )
  }
  return <Contrato {...p} key={p.contrato.estado} onFirmado={() => router.replace(`/contrato/${p.token}`, undefined, { scroll: true })} />
}

function Contrato({ token, pago, contrato, sus, c, estudio, iban, titular, onFirmado }) {
  const firmado = contrato.estado === 'firmado'
  const [d, setD] = useState({ nombre: sus.nombre, apellidos: sus.apellidos, documento: '', direccion: '', telefono: sus.telefono })
  const [empresa, setEmpresa] = useState(false)
  const [f, setF] = useState({ nombre: '', nif: '', direccion: '' })
  const [firma, setFirma] = useState(null)
  const [acepta, setAcepta] = useState(false)
  const [errores, setErrores] = useState({})
  const [aviso, setAviso] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const cambiar = (k, v) => setD((x) => ({ ...x, [k]: v }))

  const fecha = firmado ? fechaMadrid(contrato.firmadoEn) : null
  const t = useMemo(() => {
    const persona = firmado ? contrato.datos : { ...d, email: sus.email }
    return contratoSecciones({ c, persona, codigo: sus.codigo, fecha, estudio, iban })
  }, [firmado, contrato.datos, d, sus.email, c, sus.codigo, fecha, estudio, iban])

  const firmar = async () => {
    setAviso(null)
    const e = {}
    if (!d.nombre.trim()) e.nombre = 'Escribe tu nombre.'
    if (!d.apellidos.trim()) e.apellidos = 'Escribe tus apellidos.'
    if (d.documento.replace(/[\s.-]/g, '').length < 5) e.documento = 'Escribe tu DNI, NIE o pasaporte.'
    if (d.direccion.trim().length < 8) e.direccion = 'Escribe tu dirección completa.'
    if (d.telefono.replace(/\D/g, '').length < 9) e.telefono = 'Escribe un teléfono de contacto.'
    if (empresa) {
      if (!f.nombre.trim()) e.facturaNombre = 'Escribe el nombre o la razón social.'
      if (f.nif.trim().length < 5) e.facturaNif = 'Escribe el NIF o CIF.'
      if (f.direccion.trim().length < 8) e.facturaDireccion = 'Escribe la dirección de facturación.'
    }
    if (!firma) e.firma = 'Firma en el recuadro con el dedo o el ratón.'
    if (!acepta) e.acepta = 'Marca la casilla para firmar.'
    setErrores(e)
    if (Object.keys(e).length) {
      setAviso('Revisa los datos marcados.')
      return
    }
    setEnviando(true)
    try {
      await pedirJson(`/api/suscripciones/contrato/${token}`, { method: 'POST', body: { datos: d, factura: empresa ? f : null, firma, acepta } })
      onFirmado()
    } catch (err) {
      setEnviando(false)
      if (err.datos?.errores) setErrores(err.datos.errores)
      setAviso(err.message)
    }
  }

  const fianzaPendiente = sus.fianzaEstado === 'pendiente' && sus.fianzaCent > 0
  const fianza = fianzaPendiente && <FianzaTransferencia importeCent={sus.fianzaCent} iban={iban} titular={titular} codigo={sus.codigo} limite={sus.fianzaLimite || null} />
  const plan = `Plan ${PLANES[sus.plan]?.nombre} · ${formatoEuros(sus.cuotaCent)}/mes`
  return (
    <>
      <Head><title>Tu contrato | AR Studio</title><meta name="robots" content="noindex, nofollow" /></Head>
      <div className="ed mb-suelta">
        <Cabecera paso={firmado ? 3 : 2} />
        {firmado ? (
          <main className="ed-cuerpo ed-cuerpo--estrecho mb-contrato">
            <p className="ed-ante">Contrato firmado · {plan}</p>
            <h1 className="ed-t1">Tu contrato está <b>firmado</b></h1>
            <p className="mb-ficha__intro">Lo firmaste el {textoFechaCorta(fecha)} a las {horaMadrid(contrato.firmadoEn)}. Te hemos enviado una copia en PDF por correo.</p>
            <p className="mb-contrato__descargar">
              <a className="ed-btn ed-btn--p ed-btn--grande" href={`/api/suscripciones/contrato-pdf/${token}`} target="_blank" rel="noopener noreferrer">Descargar el contrato (PDF)</a>
            </p>
            <EntrarEnMiArea email={sus.email} texto="En tu área reservas tus sesiones y ves tus horas, tus pagos y tu fianza." />
            <div className="ed-pila">
              {fianza}
              <TextoContrato t={t} completo papel />
            </div>
          </main>
        ) : (
          <main className="ed-cuerpo mb-contrato">
            {pago === 'ok' && <p className="ed-aviso ed-aviso--bien mb-contrato__ok" role="status">Pago recibido. ¡Ya eres miembro de AR Studio! Te hemos enviado la factura por correo.</p>}
            <p className="ed-ante">Paso 3 de 4 · Falta firmar</p>
            <h1 className="ed-t1">Firma tu <b>contrato</b></h1>
            <p className="mb-ficha__intro">{plan}. Rellena tus datos, lee el contrato y fírmalo.</p>
            <EntrarEnMiArea email={sus.email} texto="¿Prefieres hacerlo desde tu área de miembro, paso a paso?" />

            <div className="ed-rejilla ed-rejilla--31 mb-contrato__rejilla">
              <div className="ed-pila">
                <section aria-labelledby="mb-leer">
                  <h2 id="mb-leer" className="ed-sr">Lee el contrato</h2>
                  <TextoContrato t={t} papel />
                </section>
                {fianza}
              </div>

              <section className="ed-caja mb-firmar" aria-labelledby="mb-firmar">
                <div className="ed-caja__cab">
                  <h2 id="mb-firmar" className="ed-t2">Tus datos para el contrato</h2>
                </div>
                <div className="ed-campos ed-campos--1">
                  <Campo etiqueta="Nombre" error={errores.nombre}>
                    <Entrada error={errores.nombre} value={d.nombre} onChange={(e) => cambiar('nombre', e.target.value)} autoComplete="given-name" />
                  </Campo>
                  <Campo etiqueta="Apellidos" error={errores.apellidos}>
                    <Entrada error={errores.apellidos} value={d.apellidos} onChange={(e) => cambiar('apellidos', e.target.value)} autoComplete="family-name" />
                  </Campo>
                  <Campo etiqueta="DNI, NIE o pasaporte" error={errores.documento}>
                    <Entrada error={errores.documento} value={d.documento} onChange={(e) => cambiar('documento', e.target.value)} autoCapitalize="characters" />
                  </Campo>
                  <Campo etiqueta="Teléfono" error={errores.telefono}>
                    <Entrada error={errores.telefono} type="tel" value={d.telefono} onChange={(e) => cambiar('telefono', e.target.value)} autoComplete="tel" />
                  </Campo>
                  <Campo etiqueta="Dirección completa (calle, número, código postal y ciudad)" error={errores.direccion}>
                    <Entrada error={errores.direccion} value={d.direccion} onChange={(e) => cambiar('direccion', e.target.value)} autoComplete="street-address" />
                  </Campo>
                  <label className="ed-check">
                    <input type="checkbox" checked={empresa} onChange={(e) => setEmpresa(e.target.checked)} />
                    <span>Quiero las facturas a nombre de una empresa o con otros datos</span>
                  </label>
                  {empresa && (
                    <>
                      <Campo etiqueta="Nombre o razón social" error={errores.facturaNombre}>
                        <Entrada error={errores.facturaNombre} value={f.nombre} onChange={(e) => setF((x) => ({ ...x, nombre: e.target.value }))} autoComplete="organization" />
                      </Campo>
                      <Campo etiqueta="NIF o CIF" error={errores.facturaNif}>
                        <Entrada error={errores.facturaNif} value={f.nif} onChange={(e) => setF((x) => ({ ...x, nif: e.target.value }))} />
                      </Campo>
                      <Campo etiqueta="Dirección de facturación" error={errores.facturaDireccion}>
                        <Entrada error={errores.facturaDireccion} value={f.direccion} onChange={(e) => setF((x) => ({ ...x, direccion: e.target.value }))} />
                      </Campo>
                    </>
                  )}
                </div>

                <p className="ed-rot mb-firmar__rot">Tu firma</p>
                <Firma onCambio={setFirma} error={errores.firma} />
                <label className={`ed-check mb-firmar__acepta${errores.acepta ? ' is-error' : ''}`}>
                  <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} />
                  <span>He leído el contrato y lo acepto. Firmo con mis datos de arriba.</span>
                </label>
                {errores.acepta && <span className="ed-error">{errores.acepta}</span>}
                {aviso && <p className="ed-aviso ed-aviso--mal mb-firmar__aviso" role="alert">{aviso}</p>}
                <button type="button" className="ed-btn ed-btn--p ed-btn--sin ed-btn--grande ed-btn--ancho mb-firmar__boton" disabled={enviando} onClick={firmar} aria-busy={enviando}>
                  {enviando ? 'Guardando…' : 'Firmar el contrato'}
                </button>
                <p className="ed-nota">Al firmar te llega el contrato en PDF por correo.</p>
              </section>
            </div>
          </main>
        )}
      </div>
    </>
  )
}

export async function getServerSideProps({ params, query, res }) {
  res.setHeader('Cache-Control', 'no-store')
  const { paginaContrato, cobroAutomaticoActivo, entrarTrasPago } = await import('../../lib/suscripciones/alta')
  const { condicionesDeSuscripcion, firmanteEstudio, ibanEstudio } = await import('../../lib/suscripciones/contrato')
  const pagina = await paginaContrato(params.token)
  if (!pagina) return { notFound: true }
  const pago = typeof query.pago === 'string' ? query.pago : null
  // Con el cobro mensual automático el alta se paga solo con tarjeta (Bizum no admite cobros recurrentes)
  if (pagina.tipo === 'alta') return { props: { tipo: 'alta', alta: pagina.alta, token: params.token, pago, soloTarjeta: cobroAutomaticoActivo() } }
  const { contrato, sus } = pagina
  const estudio = firmanteEstudio()
  // Recién pagada (y sin firmar): ¿puede entrar sola en su área? (no lo gasta: lo hace el POST)
  const entrada = pago === 'ok' && contrato.estado === 'pendiente' ? await entrarTrasPago(params.token, { soloComprobar: true }) : null
  return {
    props: {
      tipo: 'contrato',
      token: params.token,
      pago,
      entrar: entrada ? { planNombre: PLANES[sus.plan]?.nombre || null, importeTexto: formatoEuros(entrada.importeCent) } : null,
      contrato: { estado: contrato.estado, firmadoEn: contrato.firmadoEn, datos: contrato.datos, version: contrato.version },
      sus: {
        codigo: sus.codigo, plan: sus.plan, nombre: sus.nombre, apellidos: sus.apellidos, email: sus.email, telefono: sus.telefono,
        cuotaCent: sus.cuotaCent, fianzaCent: sus.fianzaCent, fianzaEstado: sus.fianzaEstado, fianzaLimite: sus.fianzaLimite || null,
      },
      c: condicionesDeSuscripcion(sus),
      estudio,
      iban: ibanEstudio(),
      titular: estudio.nombre,
    },
  }
}
