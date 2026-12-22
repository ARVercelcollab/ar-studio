// Vuelta del banco de un alquiler pagado en la web (ver lib/reservas/vuelta.js): cuenta la reserva en
// Google Analytics (evento reserva_completada, el mismo que daba Calendly) y en Meta (Purchase), con el
// importe y sin ningún dato de la persona, y en un momento lleva a la página de su reserva.
// La dirección de la reserva no llega nunca a esta página: va en una cookie que solo lee el servidor.
import Head from 'next/head'
import Link from 'next/link'
import { useEffect, useRef } from 'react'
import { reservaPorToken } from '../../lib/reservas/servicio'
import { tokenDeVuelta, cuentaComoReserva, datosParaMedir } from '../../lib/reservas/vuelta'
import { datosDePagina, medir } from '../../lib/medicion'
import BarraArriba from '../../components/reservas/BarraArriba'
import Icono from '../../components/reservas/Icono'
import Titular from '../../components/reservas/Titular'
import LetrasPlataforma from '../../components/LetrasPlataforma'

const SEGUIR = '/api/pagos/vuelta/seguir'
const ESPERA_MAXIMA_MS = 1800
const PASOS_HECHOS = ['Día y hora', 'Tus datos', 'Pago'].map((nombre) => ({ nombre, estado: 'hecho' }))

export default function ReservaHecha({ seguir, contar, importeCent, horas }) {
  const lanzado = useRef(false)

  useEffect(() => {
    if (!seguir || lanzado.current) return
    lanzado.current = true
    let ido = false
    const ir = () => {
      if (ido) return
      ido = true
      window.location.replace(SEGUIR)
    }
    if (contar) {
      const valor = importeCent / 100
      medir('reserva_completada', {
        ...datosDePagina(window.location.pathname),
        donde: 'reserva-web',
        horas,
        value: valor,
        currency: 'EUR',
        event_callback: ir,
        event_timeout: ESPERA_MAXIMA_MS,
      })
      try {
        window.fbq?.('track', 'Purchase', { value: valor, currency: 'EUR', content_name: 'Alquiler por horas' })
      } catch {}
    }
    // Si Analytics no contesta (bloqueado, sin conexión), se sigue igual
    setTimeout(ir, contar ? ESPERA_MAXIMA_MS : 0)
  }, [seguir, contar, importeCent, horas])

  return (
    <>
      <Head>
        <title>Reserva pagada | AR Studio</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <LetrasPlataforma />
      <main className="ra-pagina">
        <div className="ed ra">
          {/* Con su reserva, los tres pasos hechos (como la vuelta del banco del alta de miembros) */}
          <BarraArriba pasos={seguir ? PASOS_HECHOS : null} />
          <div className="ra-cuerpo ra-cuerpo--estrecho">
            <section className="ra-caja ra-sola ra-fin">
              <span className="ed-fin__check ra-fin__check"><Icono n="ok" /></span>
              {seguir ? (
                <>
                  <h1 className="ed-t1"><Titular texto="Pago recibido" /></h1>
                  <p className="ra-fin__abre"><span className="ed-giro" />Abriendo tu reserva…</p>
                  <p className="ed-nota"><a className="ed-enl-s" href={SEGUIR}>Si no se abre sola, pulsa aquí</a></p>
                </>
              ) : (
                <>
                  <h1 className="ed-t1"><Titular texto="Gracias por reservar" /></h1>
                  <p className="ed-texto">Si has pagado, te hemos mandado la confirmación por correo con el enlace a tu reserva. Si no te llega en unos minutos, mira en spam o escríbenos.</p>
                  <div className="ra-botones ra-botones--centro">
                    <Link className="ed-btn ed-btn--s ed-btn--grande" href="/">Volver a la web</Link>
                  </div>
                </>
              )}
            </section>
          </div>
        </div>
      </main>
    </>
  )
}

export async function getServerSideProps({ req, res }) {
  res.setHeader('Cache-Control', 'no-store')
  const sinReserva = { props: { seguir: false, contar: false, importeCent: 0, horas: null } }
  const token = tokenDeVuelta(req.headers.cookie)
  if (!token) return sinReserva
  let reserva = null
  try {
    reserva = await reservaPorToken(token)
  } catch (e) {
    console.error('[reservas] reserva hecha: no se pudo leer la reserva', e.message)
  }
  if (!reserva) return sinReserva
  // Con su reserva, siempre se sigue a ella; solo se cuenta si es un alquiler pagado
  const contar = cuentaComoReserva(reserva, 'ok')
  const { importeCent, horas } = contar ? datosParaMedir(reserva) : { importeCent: 0, horas: null }
  return { props: { seguir: true, contar, importeCent, horas } }
}
