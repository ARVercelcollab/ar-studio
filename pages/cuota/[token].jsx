// Pagar la cuota de un mes de suscripción (el enlace llega por correo al empezar el mes, o si
// el banco rechaza el cobro automático con la tarjeta guardada). Diseño Editorial, estrecho.
import Head from 'next/head'
import { useRouter } from 'next/router'
import { useEffect, useState } from 'react'
import { ESTUDIO, formatoEuros } from '../../lib/reservas/config'
import { textoFechaCorta } from '../../lib/reservas/tiempo'
import { irAlTpv, pedirJson } from '../../lib/reservas/navegador'
import Cabecera from '../../components/suscripciones/Cabecera'

const wa = `https://wa.me/${ESTUDIO.whatsapp}`

export default function PaginaCuota({ token, pago, cuota, sus, pagable, enCurso, guardaTarjeta }) {
  const router = useRouter()
  const [intentos, setIntentos] = useState(0)
  const [error, setError] = useState(null)
  const [pagando, setPagando] = useState(false)
  const esperando = pago === 'ok' && cuota.estado === 'pendiente'
  // Al volver del banco el pago puede tardar unos segundos en llegar
  useEffect(() => {
    if (!esperando || intentos >= 15) return
    const t = setTimeout(() => {
      setIntentos((n) => n + 1)
      router.replace(router.asPath, undefined, { scroll: false })
    }, 4000)
    return () => clearTimeout(t)
  }, [esperando, intentos, router])

  const pagar = async () => {
    setPagando(true)
    setError(null)
    try {
      const r = await pedirJson(`/api/suscripciones/cuota/${token}`, { method: 'POST', body: {} })
      irAlTpv(r.pago)
    } catch (e) {
      setPagando(false)
      setError(e.message)
    }
  }

  const etiqueta = cuota.estado === 'pagada' ? ['Pagada', 'ed-estado--bien'] : esperando ? ['Confirmando el pago', 'ed-estado--aviso'] : cuota.estado === 'pendiente' ? ['Pendiente de pago', 'ed-estado--aviso'] : ['Sin pago pendiente', 'ed-estado--neutro']
  return (
    <>
      <Head><title>Cuota de tu suscripción | AR Studio</title><meta name="robots" content="noindex, nofollow" /></Head>
      <div className="ed mb-suelta">
        <Cabecera />
        <main className="ed-cuerpo ed-cuerpo--estrecho mb-ficha mb-cuota">
          <span className={`ed-estado ${etiqueta[1]}`}>{etiqueta[0]}</span>
          <h1 className="ed-t1 mb-ficha__t">Tu <b>cuota</b></h1>
          {cuota.estado === 'pagada' && <p className="ed-aviso ed-aviso--bien" role="status">Pagada el {textoFechaCorta(cuota.pagadaEn)}. Te hemos enviado la factura por correo. ¡Gracias!</p>}
          {esperando && <p className="mb-ficha__intro"><span className="ed-giro" aria-hidden="true" />Estamos esperando la confirmación del banco…</p>}
          {pago === 'ko' && cuota.estado === 'pendiente' && <p className="ed-aviso ed-aviso--mal" role="alert">El pago no se ha completado. No se ha cobrado nada: puedes intentarlo de nuevo.</p>}
          <section className="ed-caja mb-cuota__caja">
            <dl className="ed-dl">
              <div><dt>Suscripción</dt><dd>{sus.codigo} · plan {cuota.planNombre}</dd></div>
              <div><dt>Mes</dt><dd>{cuota.texto}</dd></div>
              <div><dt>Importe</dt><dd>{formatoEuros(cuota.importeCent)} (IVA incluido)</dd></div>
            </dl>
            {error && <p className="ed-aviso ed-aviso--mal mb-cuota__error" role="alert">{error}</p>}
            {pagable && !esperando && (
              <button type="button" className="ed-btn ed-btn--p ed-btn--grande ed-btn--ancho mb-cuota__pagar" disabled={pagando} onClick={pagar} aria-busy={pagando}>
                {pagando ? 'Abriendo el pago…' : `Pagar ${formatoEuros(cuota.importeCent)}`}
              </button>
            )}
            {cuota.estado !== 'pagada' && !pagable && enCurso && <p className="ed-nota">Estamos cobrando esta cuota en tu tarjeta. Si en unas horas no te llega la factura, escríbenos.</p>}
            {cuota.estado !== 'pagada' && !pagable && !enCurso && <p className="ed-nota">Esta cuota ya no se puede pagar desde aquí.</p>}
          </section>
          <p className="ed-nota mb-cuota__nota">
            {guardaTarjeta
              ? 'Pagas con tarjeta en la pasarela segura del banco. La tarjeta queda guardada para cobrar solas las cuotas siguientes, hasta que te des de baja.'
              : 'Pagas con tarjeta o Bizum en la pasarela segura del banco.'}{' '}
            ¿Dudas? Escríbenos por <a className="ed-enl-s" href={wa} target="_blank" rel="noopener noreferrer">WhatsApp</a>.
          </p>
        </main>
      </div>
    </>
  )
}

export async function getServerSideProps({ params, query, res }) {
  res.setHeader('Cache-Control', 'no-store')
  const { paginaCuota, cobroAutomaticoActivo } = await import('../../lib/suscripciones/alta')
  const p = await paginaCuota(params.token)
  if (!p) return { notFound: true }
  const { cuota, sus, pagable, enCurso, guardaTarjeta } = p
  return {
    props: {
      token: params.token,
      pago: typeof query.pago === 'string' ? query.pago : null,
      cuota: { estado: cuota.estado, importeCent: cuota.importeCent, planNombre: cuota.planNombre, texto: cuota.texto, pagadaEn: cuota.pagadaEn },
      sus: { codigo: sus.codigo },
      pagable,
      enCurso: Boolean(enCurso),
      guardaTarjeta: Boolean(guardaTarjeta && cobroAutomaticoActivo()),
    },
  }
}
