import { useEffect, useState } from 'react'
import Link from 'next/link'
import { leerEleccionCookies, elegirCookies } from '../lib/medicion'

// Aviso de cookies: sale hasta que la visita elige. Mismo texto que en Gartalia, que nombra a quien pone las cookies.
// «Rechazar» y «Aceptar» van igual de visibles, como pide la AEPD.
// Se puede volver a abrir desde la política de cookies («Cambiar mi elección»).
export default function CookieConsent() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    // Hasta que se carga en el navegador no se sabe si ya eligió: el aviso no sale en el HTML del servidor.
    setVisible(leerEleccionCookies() === null)
    const abrir = () => setVisible(true)
    window.addEventListener('arstudio-cookies-abrir', abrir)
    return () => window.removeEventListener('arstudio-cookies-abrir', abrir)
  }, [])

  if (!visible) return null

  const elegir = (acepta) => {
    elegirCookies(acepta)
    setVisible(false)
  }

  return (
    <div className="cookie-consent" role="region" aria-label="Aviso de cookies">
      <div className="cookie-consent__content">
        <p>
          Usamos cookies de análisis de Google Analytics y de Meta. Puedes aceptarlas o rechazarlas.{' '}
          <Link href="/cookies"><strong>Más información</strong></Link>
        </p>
        <div className="cookie-consent__actions">
          <button type="button" onClick={() => elegir(false)} className="cookie-consent__button">
            Rechazar
          </button>
          <button type="button" onClick={() => elegir(true)} className="cookie-consent__button">
            Aceptar
          </button>
        </div>
      </div>
    </div>
  )
}
