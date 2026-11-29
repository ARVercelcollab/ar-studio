import { useEffect, useRef, useState } from 'react'
import Script from 'next/script'
import Link from 'next/link'
import Seo from '../components/Seo'
import Recorrido from '../components/Recorrido'
import ButtonArrow from '../components/button'

// Prototipo de portada con recorrido por el estudio (29/11/2026), fuera de Google mientras se prueba.
// Tramo 1: del arco con la planta a los sillones (Higgsfield, Seedance 2.0, entre dos fotos reales).

const TRAMOS = [
  { carpeta: '/recorrido/tramo1', fotogramas: 145 },
]

// desde/hasta: parte del recorrido (0 = principio, 1 = final) en la que se ve cada texto
const PARADAS = [
  { desde: 0, hasta: 0.22, lugar: 'arriba', antetitulo: 'AR Studio · Valencia', titulo: 'Un espacio pensado para lo que no se improvisa' },
  { desde: 0.32, hasta: 0.62, lugar: 'abajo', antetitulo: '89 m² · techos de 3,5 m', titulo: 'Luz natural todo el día', texto: 'Paredes blancas, suelo cálido y cortinas que suavizan la luz.' },
  { desde: 0.75, hasta: 1, lugar: 'abajo', antetitulo: 'Zona lounge', titulo: 'Entrevistas, podcast y contenido', texto: 'Sillones nórdicos y mesa baja para grabar con calma.' },
]

const WHATSAPP = 'https://wa.me/34613395533?text=' + encodeURIComponent('Hola, quiero reservar el estudio')

export default function PaginaRecorrido() {
  const reserva = useRef(null)
  const [enReserva, setEnReserva] = useState(false)

  // El botón fijo «Reservar» se esconde cuando ya se ve el calendario
  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => setEnReserva(e.isIntersecting), { threshold: 0.15 })
    if (reserva.current) obs.observe(reserva.current)
    return () => obs.disconnect()
  }, [])

  const irAReservar = () => reserva.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <>
      <Seo
        titulo="Recorre el estudio | AR Studio Valencia"
        descripcion="Recorre AR Studio desde el móvil y reserva tu sesión en un minuto."
        ruta="/recorrido"
        indexar={false}
      />
      <main className="recorrido__pagina">
        <Recorrido tramos={TRAMOS} paradas={PARADAS} />

        <section className="recorrido__reserva" id="reservar" ref={reserva}>
          <p className="recorrido__antetitulo">Reserva online</p>
          <h2>Elige día y hora</h2>
          <p className="recorrido__reserva_texto">Desde 2 horas, con luz natural, material de iluminación y wifi. Confirmación al momento.</p>
          <Script src="https://assets.calendly.com/assets/external/widget.js" strategy="lazyOnload" />
          <div
            className="calendly-inline-widget recorrido__calendario"
            data-url="https://calendly.com/ar-studio?hide_gdpr_banner=1&text_color=4b3828&primary_color=4b3828"
          />
          <div className="recorrido__otras">
            <ButtonArrow texto="ESCRÍBENOS POR WHATSAPP" href={WHATSAPP} />
            <Link href="/condiciones" className="recorrido__condiciones">Condiciones del servicio</Link>
          </div>
        </section>
      </main>

      <button
        type="button"
        className={`recorrido__flotante ${enReserva ? 'recorrido__flotante--oculto' : ''}`}
        onClick={irAReservar}
      >
        RESERVAR
      </button>
    </>
  )
}
