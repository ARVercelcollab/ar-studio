import { Html, Head, Main, NextScript } from 'next/document'
import { codigoCabecera } from '../lib/medicion'
import { RESERVAS_PROPIAS } from '../lib/enlaces'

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
        {!RESERVAS_PROPIAS && (
          <link
            href="https://assets.calendly.com/assets/external/widget.css"
            rel="stylesheet"
          />
        )}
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
