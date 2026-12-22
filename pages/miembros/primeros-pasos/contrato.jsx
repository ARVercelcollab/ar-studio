// Primeros pasos · 2. Firma tu contrato (con los datos del paso 1; el mismo contrato, PDF y
// correo que /contrato/<token>)
import Head from 'next/head'
import { PasoContrato } from '../../../components/miembros/primeros-pasos/Pasos'
import { API_PASOS } from '../../../components/miembros/primeros-pasos/api'

export default function Contrato(p) {
  return (
    <>
      <Head>
        <title>Firma tu contrato | AR Studio</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <PasoContrato {...p} api={API_PASOS} />
    </>
  )
}

export async function getServerSideProps(ctx) {
  ctx.res.setHeader('Cache-Control', 'private, no-store')
  const { prepararPaso } = await import('../../../lib/miembros/primeros-pasos')
  const r = await prepararPaso(ctx, 'contrato')
  if (r.redirect) return r
  const { condicionesDeSuscripcion, firmanteEstudio, ibanEstudio } = await import('../../../lib/suscripciones/contrato')
  const { sus } = r.sesion
  const { factura = null, ...datos } = r.pp.borrador || {}
  return {
    props: {
      persona: { ...datos, email: sus.email },
      factura,
      c: JSON.parse(JSON.stringify(condicionesDeSuscripcion(sus))),
      estudio: firmanteEstudio(),
      iban: ibanEstudio(),
      codigo: sus.codigo,
    },
  }
}
