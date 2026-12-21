// Alta en un plan mensual («Hazte miembro», en 3 pasos: Tu plan · Pago · Tu área): elige plan,
// deja nombre, correo y WhatsApp y paga el primer mes en el TPV. Al volver del banco entra sola
// en su área (/contrato/<token>?pago=ok), donde pone sus datos, firma el contrato y deja la fianza.
import Head from 'next/head'
import HazteMiembro from '../../components/miembros/alta/HazteMiembro'
import { API_PASOS } from '../../components/miembros/primeros-pasos/api'
import { PLANES } from '../../lib/reservas/config'

export default function Alta({ planInicial, cobroAuto }) {
  return (
    <>
      <Head>
        <title>Hazte miembro | AR Studio</title>
        <meta name="description" content="Únete al plan mensual de AR Studio en Valencia: elige tu plan, paga el primer mes y firma tu contrato online." />
        <meta name="robots" content="noindex" />
      </Head>
      <HazteMiembro planInicial={planInicial} cobroAuto={cobroAuto} api={API_PASOS} />
    </>
  )
}

export async function getServerSideProps({ query }) {
  const { cobroAutomaticoActivo } = await import('../../lib/suscripciones/alta')
  const plan = typeof query.plan === 'string' && PLANES[query.plan] ? query.plan : null
  return { props: { planInicial: plan, cobroAuto: cobroAutomaticoActivo() } }
}
