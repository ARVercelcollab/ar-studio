import '../styles/style.scss'
import '../styles/reservas.scss'
import '../styles/miembros.scss'
import '../styles/admin.scss'
import { useRouter } from 'next/router'
import { useEffect } from 'react'
import Head from 'next/head'
import Header from '../components/header.jsx';
import Footer from '../components/footer.jsx';
import CookieConsent from '../components/CookieConsent.jsx';
import Medicion from '../components/Medicion.jsx';
import { RESERVAS_PROPIAS } from '../lib/enlaces';
// Chat desactivado de momento: import ChatWidget from '../components/ChatWidget.jsx';


// Si se entra en una página privada (área de miembros, su reserva, su contrato…) navegando desde otra
// página de la web (el píxel de Meta ya está cargado), que el píxel no apunte esas direcciones
function usePixelFueraDelArea(router) {
  useEffect(() => {
    const alCambiar = (url) => {
      if (window.fbq) window.fbq.disablePushState = /^\/(miembros|admin|reserva|contrato|cuota)(\/|\?|#|$)/.test(String(url))
    }
    router.events.on('routeChangeStart', alCambiar)
    return () => router.events.off('routeChangeStart', alCambiar)
  }, [router])
}

// Lo que ve el cliente al reservar, al hacerse miembro y en su área va con el diseño de la plataforma
// (como lo que ven las alumnas de AR Academy): sin la cabecera ni el pie de la web, con su propio logo
// que lleva a la portada. En las privadas (con un código en la dirección o con sesión) no hay medición,
// así que tampoco aviso de cookies.
const empiezaPor = (ruta, base) => ruta === base || ruta.startsWith(`${base}/`)
const PLATAFORMA = ['/reservar', '/reserva', '/planmensual/alta', '/contrato', '/cuota', '/miembros']
const PRIVADAS = ['/reserva', '/contrato', '/cuota', '/miembros']

export default function MyApp({ Component, pageProps }) {
  // El panel del estudio y el TPV de pruebas van sin la cabecera ni el pie de la web
  const router = useRouter()
  const { pathname } = router
  usePixelFueraDelArea(router)
  if (pathname.startsWith('/admin') || pathname === '/pago-simulado') return <Component {...pageProps} />

  if (PLATAFORMA.some((base) => empiezaPor(pathname, base))) {
    const privada = PRIVADAS.some((base) => empiezaPor(pathname, base))
    // La vuelta del banco dura un momento: sin aviso de cookies (vale lo que eligió al reservar)
    const deVuelta = pathname === '/reservar/hecha'
    return (
      <>
        <Head>
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <meta name="theme-color" content="#4b3828" />
          <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        </Head>
        {!privada && <>{!deVuelta && <CookieConsent />}<Medicion /></>}
        <Component {...pageProps} />
      </>
    )
  }

  return (
    <>
    <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta name="theme-color" content="#594538" />
        {/* Verificación de Google Search Console: no quitar */}
        <meta name="google-site-verification" content="9ntayDKdbEkorNvgiMsi0fPxo70CZ_t5xT9AcYwst3I" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        {/* El widget de Calendly solo hace falta mientras se reserva por Calendly */}
        {!RESERVAS_PROPIAS && (
          <link
            href="https://assets.calendly.com/assets/external/widget.css"
            rel="stylesheet"
          />
        )}
        {!RESERVAS_PROPIAS && (
          <script
            src="https://assets.calendly.com/assets/external/widget.js"
            type="text/javascript"
            async
          ></script>
        )}
    </Head>
      <Header />
      <CookieConsent />
      <Medicion />
      <Component {...pageProps} />
      <Footer></Footer>
      {/* <ChatWidget /> — desactivado de momento */}
    </>
  )
}
