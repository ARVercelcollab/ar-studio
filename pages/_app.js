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

export default function MyApp({ Component, pageProps }) {
  // El panel del estudio y el TPV de pruebas van sin la cabecera ni el pie de la web
  const router = useRouter()
  const { pathname } = router
  usePixelFueraDelArea(router)
  if (pathname.startsWith('/admin') || pathname === '/pago-simulado') return <Component {...pageProps} />

  return (
    <>
    <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta name="theme-color" content="#594538" />
        {/* Verificación de Google Search Console: no quitar */}
        <meta name="google-site-verification" content="9ntayDKdbEkorNvgiMsi0fPxo70CZ_t5xT9AcYwst3I" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        <link
          href="https://assets.calendly.com/assets/external/widget.css"
          rel="stylesheet"
        />
        <script
          src="https://assets.calendly.com/assets/external/widget.js"
          type="text/javascript"
          async
        ></script>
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
