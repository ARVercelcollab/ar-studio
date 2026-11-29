import '../styles/style.scss'
import Head from 'next/head'
import Header from '../components/header.jsx';
import Footer from '../components/footer.jsx';
import CookieConsent from '../components/CookieConsent.jsx';
import Medicion from '../components/Medicion.jsx';
// Chat desactivado de momento: import ChatWidget from '../components/ChatWidget.jsx';


export default function MyApp({ Component, pageProps }) {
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
