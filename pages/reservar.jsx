import Head from 'next/head'
import Reservador from '../components/reservas/Reservador'
import LetrasPlataforma from '../components/LetrasPlataforma'

export default function Reservar() {
  return (
    <>
      <Head>
        <title>Reservar el estudio | AR Studio</title>
        <meta name="description" content="Reserva AR Studio por horas en Valencia: elige duración, día y hora y paga online. Luz natural, fondo neutro y todo listo para tu sesión." />
        <link rel="canonical" href="https://www.studioar.es/reservar" />
      </Head>
      <LetrasPlataforma />
      <main className="rsv-ed rsv-suelta">
        <Reservador />
      </main>
    </>
  )
}

// Se genera en cada visita, como hasta ahora
export async function getServerSideProps() {
  return { props: {} }
}
