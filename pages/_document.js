import { Html, Head, Main, NextScript } from 'next/document'
import { codigoCabecera } from '../lib/medicion'

// Las páginas privadas van sin Google Analytics ni el píxel de Meta: el panel (/admin), el área de
// miembros (/miembros) y las páginas con un código en la dirección (su reserva, su contrato, su cuota),
// porque el píxel manda la dirección completa a Facebook y ese código es la llave de la página.
const PRIVADAS = ['/admin', '/miembros', '/reserva', '/contrato', '/cuota', '/pago-simulado']
const sinMedicion = (pagina = '') => PRIVADAS.some((base) => pagina === base || pagina.startsWith(`${base}/`))

export default function Document(props) {
  const medir = !sinMedicion(props.__NEXT_DATA__?.page)
  return (
    <Html lang="es">
      <Head>
        {/* Aktiv Grotesk, la letra de la marca (Adobe Fonts). Va aquí y no como @import en los estilos: al
            juntar las hojas, el @import quedaba en medio, el navegador lo ignoraba y la web salía en Arial */}
        <link rel="preconnect" href="https://use.typekit.net" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://use.typekit.net/cbv1cvv.css" />
        {/* Google Analytics (modo de consentimiento) y píxel de Meta: no guardan cookies ni envían nada
            que identifique a la visita hasta que pulsa «Aceptar» en el aviso de cookies. Ver lib/medicion.js */}
        {medir && <script dangerouslySetInnerHTML={{ __html: codigoCabecera() }} />}
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  )
}
