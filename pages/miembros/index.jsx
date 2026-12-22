// Área de miembros (/miembros). Sin sesión: pedir el enlace de entrada por correo.
// Con sesión y sin terminar los primeros pasos (datos, contrato y fianza): la bienvenida.
// Ya dentro: sus horas del mes, sus sesiones, pagos y facturas, y su plan.
import Head from 'next/head'
import Entrada from '../../components/miembros/Entrada'
import Area, { avisoDeVuelta } from '../../components/miembros/Area'
import Bienvenida from '../../components/miembros/primeros-pasos/Bienvenida'
import { API_PASOS } from '../../components/miembros/primeros-pasos/api'

export default function Miembros({ area, bienvenida = null, aviso, avisoEntrada, minutosEnlace = null }) {
  return (
    <>
      <Head>
        <title>{bienvenida ? 'Tus primeros pasos' : 'Área de miembros'} | AR Studio</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      {bienvenida ? <Bienvenida {...bienvenida} /> : area ? <Area {...area} aviso={aviso} api={API_PASOS} /> : <Entrada aviso={avisoEntrada} minutosEnlace={minutosEnlace} />}
    </>
  )
}

// Fechas y demás a JSON (las props de Next no admiten Date)
const aJson = (x) => (x == null ? null : JSON.parse(JSON.stringify(x)))

export async function getServerSideProps(ctx) {
  ctx.res.setHeader('Cache-Control', 'private, no-store')
  const { sesionDelMiembro, MINUTOS_ENLACE } = await import('../../lib/miembros/acceso')
  const { datosArea } = await import('../../lib/miembros/area')
  const sesion = await sesionDelMiembro(ctx.req)
  const area = sesion ? await datosArea(sesion.email) : null
  let bienvenida = null
  if (sesion && area) {
    const { leerPrimerosPasos, datosBienvenida } = await import('../../lib/miembros/primeros-pasos')
    const pp = await leerPrimerosPasos(sesion.sus)
    if (!pp.dentro) bienvenida = datosBienvenida(area, pp)
  }
  // Con la cookie pero sin plan visible (p. ej. terminó hace tiempo): como sin sesión
  const avisoEntrada = sesion && !area
    ? { tono: 'aviso', texto: 'No encontramos un plan activo con tu correo. Si crees que es un error, escríbenos.' }
    : null
  return { props: { area: bienvenida ? null : aJson(area), bienvenida: aJson(bienvenida), aviso: avisoDeVuelta(ctx.query), avisoEntrada, minutosEnlace: MINUTOS_ENLACE } }
}
