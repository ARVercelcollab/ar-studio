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
import Logo from '../../components/admin/ui/Logo'
import Icono from '../../components/reservas/Icono'
import LetrasPlataforma from '../../components/LetrasPlataforma'

const SEGUIR = '/api/pagos/vuelta/seguir'
const ESPERA_MAXIMA_MS = 1800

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
      <main className="rsv-ed rsv-pag">
        <header className="rsv-top">
          <Link href="/" className="rsv-logo" aria-label="AR Studio, ir a la portada"><Logo ancho={132} /></Link>
        </header>
        <div className="rsv-cuerpo">
          <section className="rsv-fin">
            <div className="rsv-fin__check"><Icono n="ok" /></div>
            {seguir ? (
              <>
                <h1 className="rsv-t1">Pago recibido</h1>
                <p className="rsv-fin__intro"><span className="rsv-spinner" />Abriendo tu reserva…</p>
                <p className="rsv-peq rsv-muted"><a className="rsv-enl-s" href={SEGUIR}>Si no se abre sola, pulsa aquí</a></p>
              </>
            ) : (
              <>
                <h1 className="rsv-t1">Gracias por reservar</h1>
                <p className="rsv-fin__intro">Si has pagado, te hemos mandado la confirmación por correo con el enlace a tu reserva. Si no te llega en unos minutos, mira en spam o escríbenos.</p>
                <p className="rsv-peq"><Link className="rsv-enl-s" href="/">Volver a la web</Link></p>
              </>
            )}
          </section>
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
