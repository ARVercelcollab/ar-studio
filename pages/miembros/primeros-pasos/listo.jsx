// Primeros pasos · «¡Listo!»: ya está dentro. Su primera sesión (o, si aún no ha llegado, la
// fianza que falta para reservarla), sus horas y WhatsApp.
// ?fianza=bizum: viene de pagar la fianza con Bizum.
import Head from 'next/head'
import { Listo } from '../../../components/miembros/primeros-pasos/Pasos'

export default function PaginaListo(p) {
  return (
    <>
      <Head>
        <title>{p.fianzaPendiente ? 'Tu fianza' : 'Ya estás dentro'} | AR Studio</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <Listo {...p} />
    </>
  )
}

export async function getServerSideProps(ctx) {
  ctx.res.setHeader('Cache-Control', 'private, no-store')
  const { prepararPaso } = await import('../../../lib/miembros/primeros-pasos')
  const r = await prepararPaso(ctx, 'listo')
  if (r.redirect) return r
  const { sus, email } = r.sesion
  const { datosArea } = await import('../../../lib/miembros/area')
  const { textoDuracion, formatoEuros } = await import('../../../lib/reservas/config')
  const area = await datosArea(email)
  const p = area?.periodo || null
  const h = (x) => textoDuracion(x, { corto: true })
  return {
    props: {
      horasTexto: area?.suscripcion?.condiciones?.[0]?.replace(/ al mes$/, '') || h(sus.horasPeriodo),
      restantesTexto: p ? h(Math.max(0, p.restantes)) : null,
      periodoTexto: p?.texto || null,
      fianzaBizum: sus.fianzaEstado === 'cobrada' && sus.fianzaMetodo === 'bizum',
      fianzaPendiente: sus.fianzaEstado === 'pendiente' && sus.fianzaCent > 0,
      fianzaAvisada: Boolean(sus.fianzaAvisadaEn),
      fianzaTexto: formatoEuros(sus.fianzaCent),
    },
  }
}
