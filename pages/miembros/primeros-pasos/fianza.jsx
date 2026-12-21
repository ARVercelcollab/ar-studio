// Primeros pasos · 3. La fianza: con Bizum (por el TPV, se da por recibida al momento) o por
// transferencia («Ya la he hecho» / «La haré luego»). Al volver del banco: ?bizum=ko|espera.
import Head from 'next/head'
import { PasoFianza } from '../../../components/miembros/primeros-pasos/Pasos'
import { API_PASOS } from '../../../components/miembros/primeros-pasos/api'

export default function Fianza(p) {
  return (
    <>
      <Head>
        <title>Tu fianza | AR Studio</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <PasoFianza {...p} api={API_PASOS} />
    </>
  )
}

export async function getServerSideProps(ctx) {
  ctx.res.setHeader('Cache-Control', 'private, no-store')
  const { prepararPaso, puedeAbrir, RUTA_LISTO } = await import('../../../lib/miembros/primeros-pasos')
  const r = await prepararPaso(ctx, 'fianza', { permitir: true })
  if (r.redirect) return r
  const { sus } = r.sesion
  // Vuelve del banco: según cómo ha quedado de verdad su pago
  const { pagoDeFianza, bizumDisponible } = await import('../../../lib/suscripciones/fianzaBizum')
  const pedido = typeof ctx.query.pedido === 'string' ? ctx.query.pedido : null
  const pago = pedido ? await pagoDeFianza(pedido) : null
  const suyo = pago && pago.susId === sus.id
  if (suyo && pago.estado === 'pagado') return { redirect: { destination: `${RUTA_LISTO}?fianza=bizum`, permanent: false } }
  if (!suyo) {
    const destino = puedeAbrir(r.pp, 'fianza')
    if (destino) return { redirect: { destination: destino, permanent: false } }
  }
  const estado = suyo ? (pago.estado === 'fallido' ? 'ko' : 'espera') : ctx.query.bizum === 'ko' ? 'ko' : null
  const { ibanEstudio, firmanteEstudio } = await import('../../../lib/suscripciones/contrato')
  const { formatoEuros } = await import('../../../lib/reservas/config')
  const { fechaMadrid } = await import('../../../lib/reservas/tiempo')
  const limite = sus.fianzaLimite || null
  return {
    props: {
      importeCent: sus.fianzaCent,
      importeTexto: formatoEuros(sus.fianzaCent),
      limite,
      fuera: Boolean(limite && limite < fechaMadrid(new Date())),
      codigo: sus.codigo,
      iban: ibanEstudio(),
      titular: firmanteEstudio().nombre || null,
      bizum: bizumDisponible(),
      estado,
    },
  }
}
