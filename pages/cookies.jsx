import ButtonArrow from "../components/button"
import { RESERVAS_PROPIAS } from "../lib/enlaces"
import Seo from "../components/Seo"
import Link from "next/link"
import { abrirAvisoCookies } from "../lib/medicion"

// Política de cookies (29/11/2026), desde que la web usa Google Analytics propio (G-7SGRYB4K71) con aviso de cookies,
// y el píxel de Meta solo después de «Aceptar». Mismo planteamiento que la web de Gartalia.
export default function PoliticaCookies() {
  return (
    <>
      <Seo
        titulo="Política de cookies | AR Studio"
        descripcion="Qué cookies usa la web de AR Studio y cómo gestionarlas."
        ruta="/cookies"
        indexar={false}
      />
    <main>
      <section className="legal__master">
        <h1>Política de cookies</h1>
        <h2>Última actualización: 29 de noviembre de 2026.</h2>

        <h2>1. Qué son las cookies</h2>
        <ul className="legal__lista">
          <li>Son pequeños archivos que una web guarda en tu navegador para recordar datos de tu visita.</li>
        </ul>

        <h2>2. Qué cookies usamos</h2>
        <ul className="legal__lista">
          <li><strong>Cookies técnicas:</strong> necesarias para el funcionamiento básico del sitio. No hace falta aceptarlas.</li>
          {RESERVAS_PROPIAS && <li><strong>Área de miembros:</strong> si eres miembro y entras en tu área, guardamos la cookie técnica <em>ar_miembro</em> durante 30 días para mantener tu sesión abierta. Solo sirve para saber que eres tú; se borra al pulsar «Salir» o al caducar. Es necesaria para el área, así que no pide consentimiento.</li>}
          <li>Solo cookies de análisis, y <strong>solo si pulsas «Aceptar»</strong> en el aviso de cookies:</li>
          <li><strong>_ga</strong>: distingue una visita de otra para contar cuántas personas entran. La pone Google Analytics. Dura 2 años.</li>
          <li><strong>_ga_7SGRYB4K71</strong>: guarda el estado de tu visita. La pone Google Analytics. Dura 2 años.</li>
          <li><strong>_fbp</strong>: la pone el píxel de Meta (Facebook e Instagram) para medir las visitas que llegan desde sus anuncios y publicaciones. Dura 3 meses.</li>
          <li>Google Analytics es un servicio de Google Ireland Limited y el píxel de Meta, de Meta Platforms Ireland Limited.</li>
          {!RESERVAS_PROPIAS && <li>Si reservas, el calendario de reservas lo muestra Calendly, que tiene su propia política de cookies.</li>}
        </ul>

        <h2>3. Para qué las usamos</h2>
        <ul className="legal__lista">
          <li>Para saber cuántas personas visitan la web, cómo llegan (por ejemplo, desde Google o desde Instagram) y desde qué páginas pulsan «Reservar», nos escriben por WhatsApp o terminan una reserva.</li>
          <li>Nunca enviamos a Google ni a Meta tu nombre, tu correo, tu teléfono ni los datos de tu reserva.</li>
        </ul>

        <h2>4. Si no las aceptas</h2>
        <ul className="legal__lista">
          <li>No se guarda ninguna cookie de análisis y el píxel de Meta no envía nada.</li>
          <li>Usamos el modo de consentimiento de Google: la web solo envía a Google avisos sin cookies, que no te identifican, y que Google usa para estimar el número de visitas.</li>
        </ul>

        <h2>5. Dónde se guarda tu elección</h2>
        <ul className="legal__lista">
          <li>En tu propio navegador (en su almacenamiento local, con el nombre «cookieAccepted»), para no volver a preguntarte en cada visita. No es una cookie y no se envía a nadie.</li>
        </ul>

        <h2>6. Cómo cambiar tu elección</h2>
        <ul className="legal__lista">
          <li>Puedes aceptar o rechazar otra vez cuando quieras con este botón. Si rechazas, borramos de tu navegador las cookies de Google Analytics y de Meta.</li>
          <li>También puedes borrar las cookies desde los ajustes de privacidad de tu navegador.</li>
        </ul>
        <div className="button__cierre">
          <ButtonArrow texto="CAMBIAR MI ELECCIÓN" onClick={abrirAvisoCookies} />
        </div>

        <h2>7. Datos fuera de la Unión Europea</h2>
        <ul className="legal__lista">
          <li>Google y Meta pueden tratar estos datos en Estados Unidos. Las dos están adheridas al Marco de Privacidad de Datos entre la Unión Europea y Estados Unidos, que garantiza un nivel de protección equivalente al europeo.</li>
        </ul>

        <h2>8. Más información</h2>
        <ul className="legal__lista">
          <li>Sobre el resto de tus datos, consulta nuestra <Link href="/privacidad"><strong>política de privacidad</strong></Link>. Si tienes cualquier duda, escríbenos a arstudiospain@gmail.com o al 613 39 55 33.</li>
        </ul>

        <div className="button__cierre">
          <ButtonArrow texto="VOLVER AL INICIO" href="/" />
        </div>
      </section>
    </main>
    </>
  )
}
