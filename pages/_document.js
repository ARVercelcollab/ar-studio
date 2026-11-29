import { Html, Head, Main, NextScript } from 'next/document'
import { codigoCabecera } from '../lib/medicion'

export default function Document() {
  return (
    <Html lang="es">
      <Head>
        <link
          href="https://assets.calendly.com/assets/external/widget.css"
          rel="stylesheet"
        />
        {/* Google Analytics (modo de consentimiento) y píxel de Meta: no guardan cookies ni envían nada
            que identifique a la visita hasta que pulsa «Aceptar» en el aviso de cookies. Ver lib/medicion.js */}
        <script dangerouslySetInnerHTML={{ __html: codigoCabecera() }} />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  )
}
