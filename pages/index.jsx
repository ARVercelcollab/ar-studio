import Seo from '../components/Seo'
import { NEGOCIO } from '../lib/seo'
import ButtonArrow from '../components/button';
import { useState } from 'react';
import { useEffect } from 'react';
import Script from 'next/script';
import Link from 'next/link';
import Image from 'next/image';
import { RESERVAS_PROPIAS } from '../lib/enlaces';
import HeroFotos from '../components/HeroFotos';

// Fotos de la portada (29/11/2026). En ordenador la franja es muy ancha y en móvil, vertical,
// por eso cada una tiene su lista. «posicion» dice qué parte de la foto se ve cuando se recorta.
const FOTOS_ESCRITORIO = [
  { src: '/media/portada/taller-de-yoga.jpg', alt: 'Taller de yoga en AR Studio, estudio con luz natural en Valencia', posicion: '50% 28%' },
  { src: '/media/portada/silla-de-director.jpg', alt: 'Chica sentada en la silla de director junto a los ventanales de AR Studio', posicion: '50% 22%' },
  { src: '/media/portada/arco-y-planta.jpg', alt: 'Estudio AR Studio en Valencia con arco, planta y luz natural', posicion: '50% 55%' },
  { src: '/media/portada/contenido-fitness.jpg', alt: 'Creadora grabando contenido de fitness en AR Studio', posicion: '50% 55%' },
  { src: '/media/portada/sillones.jpg', alt: 'Sillones nórdicos y mesa baja en AR Studio', posicion: '50% 60%' },
  { src: '/media/portada/sesion-lifestyle.jpg', alt: 'Chica leyendo en un sillón de AR Studio', posicion: '50% 24%' },
  { src: '/media/portada/silla-y-softbox.jpg', alt: 'Silla de director y softbox con luz natural en AR Studio', posicion: '50% 55%' },
]

const FOTOS_MOVIL = [
  { src: '/media/portada/taller-de-yoga.jpg', alt: 'Taller de yoga en AR Studio, estudio con luz natural en Valencia', posicion: '40% 50%' },
  { src: '/media/portada/silla-de-director.jpg', alt: 'Chica sentada en la silla de director junto a los ventanales de AR Studio', posicion: '100% 50%' },
  { src: '/media/portada/arco-y-planta.jpg', alt: 'Estudio AR Studio en Valencia con arco, planta y luz natural', posicion: '40% 50%' },
  { src: '/media/portada/contenido-fitness.jpg', alt: 'Creadora grabando contenido de fitness en AR Studio', posicion: '45% 50%' },
  { src: '/media/portada/sillones.jpg', alt: 'Sillones nórdicos y mesa baja en AR Studio', posicion: '35% 50%' },
  { src: '/media/portada/sesion-lifestyle.jpg', alt: 'Chica leyendo en un sillón de AR Studio', posicion: '65% 50%' },
  { src: '/media/portada/silla-y-softbox.jpg', alt: 'Silla de director y softbox con luz natural en AR Studio', posicion: '50% 50%' },
]




export default function Home() {  const [verMas, setVerMas] = useState(false)
  const [scriptCargado, setScriptCargado] = useState(false)

  // Para el inline, solo necesitas que el script esté cargado
  const [inlineActivo, setInlineActivo] = useState(false)

  useEffect(() => {
    setInlineActivo(true) // activa render en cliente, necesario para evitar hidratación rota
  }, [])

  const abrirCalendly = () => {
    // Con las reservas propias activadas, el botón lleva a /reservar
    if (RESERVAS_PROPIAS) {
      window.location.href = '/reservar'
      return
    }
    if (!scriptCargado) {
      const script = document.createElement('script')
      script.src = 'https://assets.calendly.com/assets/external/widget.js'
      script.async = true
      script.onload = () => {
        setScriptCargado(true)
        if (window.Calendly) {
          window.Calendly.initPopupWidget({
            url: 'https://calendly.com/ar-studio?hide_gdpr_banner=1&text_color=4b3828&primary_color=4b3828'
          })
        }
      }
      document.body.appendChild(script)
    } else {
      if (window.Calendly) {
        window.Calendly.initPopupWidget({
          url: 'https://calendly.com/ar-studio?hide_gdpr_banner=1&text_color=4b3828&primary_color=4b3828'
        })
      }
    }
  }



    const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])



  return (
    <>
      <Seo
        titulo="Alquiler de estudio fotográfico en Valencia, con luz natural | AR Studio"
        descripcion="Alquila por horas un estudio de fotografía y vídeo de 89 m² con luz natural en Valencia. Equipo de iluminación profesional y reserva online."
        tituloSocial="AR Studio | Estudio de fotografía en Valencia"
        descripcionSocial="Alquila un espacio versátil y luminoso en Valencia para fotografía, vídeo, talleres y contenido visual."
        descripcionTwitter="Reserva tu sesión en un estudio profesional con luz natural. Ideal para fotografía, contenido y grabaciones."
        ruta="/"
        jsonLd={NEGOCIO}
      />


      <main>

        <section className="hero__master">

          <HeroFotos fotos={FOTOS_ESCRITORIO} className="hero__fotos--escritorio" sizes="(max-width: 900px) 1px, 94vw" />
          <HeroFotos fotos={FOTOS_MOVIL} className="hero__fotos--movil" sizes="(max-width: 900px) 100vw, 1px" />

          <div className="hero__buttons">
            <ButtonArrow texto="RESERVAR" onClick={abrirCalendly} />
            <ButtonArrow texto="PLAN MENSUAL" href="/planmensual" />
          </div>

        </section>



        <section className="info__master">

          <div className="info__title">
            <h1 className="info__kicker">Alquiler de estudio fotográfico en Valencia</h1>
            <h2 className="info__lema">Un espacio pensado para lo que no se improvisa.</h2>

            <div className="buttons">
              <ButtonArrow texto="RESERVAR" onClick={abrirCalendly} />
              <ButtonArrow texto="VER ESPACIO" href="#espacio" variant="light" />
            </div>
          </div>

          <div className="info__text">

            <p><strong>Ubicado en Valencia</strong>, es el lugar perfecto para la creación de contenido, grabación de vídeos, talleres y eventos.</p>

            <p>Con una luz natural que resalta cada detalle, un fondo neutro y un mobiliario minimalista, AR Studio te ofrece el ambiente ideal para hacer que tus ideas encajen perfectamente.</p>

            <p>Diseñado para que tú puedas enfocarte en lo que más importa: <strong>tu proyecto</strong>.</p>

          </div>

        </section>


        <section className="datos__master">

          <Image className="datos__portada" src="/media/studio-2.jpg" alt="el estudio de Arianny Rivas en Valencia cuenta con un fondo blanco y numerosos equipos para la iluminación profesional" loading="lazy" decoding="async" width={400} height={400}></Image>

          <div className="datos__content">

            <h2>Luz natural.<br></br>Fondo neutro.<br></br>Minimalismo.</h2>

            <div className="datos__map">

              <Image className="map" src="/media/mapa2.jpg" alt="mapa del estudio de Arianny Rivas. Todo el espacio medido y explicado para que el cliente pueda comprenderlo antes de ir" loading="lazy" decoding="async" width={300} height={300}></Image>


                 <dl className={`datos__list ${verMas ? 'abierto' : 'reducido'}`}>
            {/* Primeros 5 elementos siempre visibles */}
            <dt className="datos__bold" id="espacio">ESPACIO</dt><dd className="datos__normal">89 m2</dd>
            <dt className="datos__bold">TECHO</dt><dd className="datos__normal">3,5 m</dd>
            {/* <dt className="datos__bold">CICLORAMA</dt><dd className="datos__normal">4×3 m</dd> */}
            <dt className="datos__bold">EQUIPO ILUMINACIÓN</dt>
            <dd className="datos__normal">GODOX MS300 (x2)<br />NANLINE Forza 150w</dd>
            <dt className="datos__bold">ACCESORIOS ILUMINACIÓN</dt>
            <dd className="datos__normal">GODOX X2T-S Sony<br />GODOX X2T-C Canon<br />Softbox GODOX (x2)<br />Paraguas</dd>

            {/* Resto: ocultos si verMas = false */}
            {verMas && (
              <>
                <dt className="datos__bold">KIT PODCAST</dt>
                <dd className="datos__normal">Micrófonos Rode,<br></br>soportes, grabadora<br></br>y tarjeta de sonido /<br></br>2 unidades</dd>
                <dt className="datos__bold">PROYECTOR BLUETOOTH</dt><dd className="datos__normal"></dd>
                <dt className="datos__bold">TELEPROMPTER</dt><dd className="datos__normal"></dd>
                <dt className="datos__bold">TRÍPODE</dt><dd className="datos__normal"></dd>
                <dt className="datos__bold">MESA BLANCA LARGA</dt><dd className="datos__normal">220×115 cm</dd>
                <dt className="datos__bold">MESA BLANCA PEQUEÑA</dt><dd className="datos__normal">x2</dd>
                <dt className="datos__bold">SILLAS PLEGABLES</dt><dd className="datos__normal">x28</dd>
                <dt className="datos__bold">BURRO PORTÁTIL</dt><dd className="datos__normal">y perchas</dd>
                <dt className="datos__bold">SILLONES NÓRDICOS</dt><dd className="datos__normal">x2</dd>
                <dt className="datos__bold">ESPEJO</dt><dd className="datos__normal">180×180 cm</dd>
                <dt className="datos__bold">PLANTAS REALES</dt><dd className="datos__normal"></dd>
                <dt className="datos__bold">SILLA PROFESIONAL DE MAQUILLADOR</dt><dd className="datos__normal"></dd>
                <dt className="datos__bold">PLANCHA A VAPOR</dt><dd className="datos__normal"></dd>
                <dt className="datos__bold">ARCO DE COLORES</dt><dd className="datos__normal">con mando</dd>
                <dt className="datos__bold">CAFETERA</dt><dd className="datos__normal"></dd>
                <dt className="datos__bold">WIFI</dt><dd className="datos__normal"></dd>
              </>
            )}

                       <button className="datos__vermas" onClick={() => setVerMas(!verMas)}>
            {verMas ? 'Ver menos' : 'Ver más'}
          </button>
          </dl>




            </div>

 

          </div>

        </section>




        <section className="instagram__master">

          <h2>Un espacio<br></br>multifuncional.</h2>

          <div className="instagram__grid">

            <Image className="datos__portada" src="/media/col9.jpg" alt="Fotografía de mujer embarazada haciendo una sesión de fotos premamá en Studio AR en Valencia" loading="lazy" decoding="async" width={600} height={600}></Image>

            <Image className="datos__portada" src="/media/col2.jpg" alt="Interior y mobiliario de Studio AR en Valencia" loading="lazy" decoding="async" width={600} height={600}></Image>

            <Image className="datos__portada" src="/media/col3.jpg" alt="Actividad de yoga en el espacio de AR Studio" loading="lazy" decoding="async" width={600} height={600}></Image>

            <Image className="datos__portada" src="/media/col4.jpg" alt="Modelo posando para venta de producto deportivo" loading="lazy" decoding="async" width={600} height={600}></Image>

          </div>

         

        </section>




        <section className="reservas__master">
          <div className="reservas__title">
            <h2>Agenda abierta.<br />Espacio preparado.</h2>
            <p id="reserva">Puedes leer las condiciones de nuestros servicios aquí:</p>
            <ButtonArrow texto="CONDICIONES" href="/condiciones" />
          </div>

          {/* El script se carga solo si mostramos inline */}
          {RESERVAS_PROPIAS && (
            <div className="reservas__propias">
              <p>Elige cuántas horas necesitas, el día y la hora, y paga online. Recibes la confirmación al momento.</p>
              <ButtonArrow texto="VER HORAS LIBRES" href="/reservar" />
            </div>
          )}
          {inlineActivo && !RESERVAS_PROPIAS && (
            <>
              <Script
                src="https://assets.calendly.com/assets/external/widget.js"
                strategy="afterInteractive"
              />
              <div
                className="calendly-inline-widget"
                data-url="https://calendly.com/ar-studio"
              />
            </>
          )}
        </section>

        <div className="dudas__master">
          <h3>¿Tienes alguna duda?</h3>
          <ButtonArrow texto="CORREO" href="mailto:arstudiospain@gmail.com"></ButtonArrow>

        </div>




        <section className="detalles__master">

          <h2>Detalles que completan<br></br>la experiencia</h2>

          <Link href="https://ariannyrivasagency.com"><div className="detalles__cubo">
            <h3>Modelos<br></br>disponibles</h3>
            <Image className="detalles__logo" src="/assets/AR_Agency_vert.svg" alt="AR Agency logo for contract models across AR Studio" width={400} height={100} />
            <p>Perfiles diversos y preparados, disponibles para potenciar tus producciones. Profesionales con experiencia y presencia.</p>
          </div></Link>
        </section>


        <div className="button__cierre"><ButtonArrow texto="RESERVAR" onClick={abrirCalendly} /></div>


      </main>
    </>
  )
}
