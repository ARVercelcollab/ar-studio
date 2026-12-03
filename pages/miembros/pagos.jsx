// Pagos del área de miembros (/miembros/pagos): sus cuotas, facturas, contrato, fianza y tarjeta.
// Mismos datos y misma sesión que /miembros (datosArea): sin sesión o sin plan, vuelve a /miembros.
import Head from 'next/head'
import PaginaPagos from '../../components/miembros/Pagos'

export default function Pagos({ area }) {
  return (
    <>
      <Head>
        <title>Pagos | Área de miembros | AR Studio</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <PaginaPagos {...area} />
    </>
  )
}

// Fechas y demás a JSON (las props de Next no admiten Date)
const aJson = (x) => (x == null ? null : JSON.parse(JSON.stringify(x)))

export async function getServerSideProps(ctx) {
  ctx.res.setHeader('Cache-Control', 'private, no-store')
  const { areaAbierta } = await import('../../lib/miembros/api')
  if (!areaAbierta()) return { redirect: { destination: '/miembros', permanent: false } }
  const { miembroDeLaPeticion } = await import('../../lib/miembros/acceso')
  const { datosArea } = await import('../../lib/miembros/area')
  const miembro = await miembroDeLaPeticion(ctx.req)
  const area = miembro ? await datosArea(miembro.email) : null
  if (!area) return { redirect: { destination: '/miembros', permanent: false } }
  return { props: { area: aJson(area) } }
}
