import ButtonArrow from "../components/button"
import { URL_RESERVAR, RESERVAS_PROPIAS } from "../lib/enlaces"
import Seo from "../components/Seo"

export default function Condiciones() {


  return (

    <>
      <Seo
        titulo="Condiciones generales de contratación | AR Studio Valencia"
        descripcion="Condiciones de reserva y uso del estudio de fotografía AR Studio en Valencia: horarios, cancelaciones, horas extra, fondos y normas del espacio."
        ruta="/condiciones"
      />
    <main>
        <section className="condiciones__master">
      <h1>Condiciones generales de contratación</h1>
      <h2>La reserva implica la lectura y aceptación de estas condiciones.<br></br>Su cumplimiento es obligatorio.</h2>

      <ul className="condiciones__lista">

        <li><strong>No ofrecemos asistencia para la configuración de flashes.</strong> En el apartado de &quot;Equipo&quot;, encontrarás información detallada sobre los flashes y receptores disponibles. Te recomendamos revisar esta información con antelación y tomar las previsiones necesarias.</li>
        <li>Si al hacer la reserva elegiste usar alguno de los <strong>fondos</strong> que tenemos disponibles deberás tener en cuenta varias cosas: tendrás que montar y desmontar tu mismo la estructura de trípodes para montar el fondo. {RESERVAS_PROPIAS
          ? <>Los metros de fondo se pagan <strong>al reservar, a 20€ + IVA por metro</strong>; si ese día usas más metros, la diferencia se abona allí por Bizum.</>
          : <>Y deberás abonar <strong>20€ + IVA (Bizum o transferencia)</strong> por metro pisado de los fondos.</>}</li>
        <li><strong>Está prohibido subirse a las mesas o sofás</strong> con tacones, zapatos o incluso descalzo. La penalización por incumplir esta norma será de 30€ + IVA. Si la mesa principal llega a sufrir rayones, quemaduras u otros daños, se deberá cubrir el coste total de la reparación o sustitución por una mesa nueva.</li>
        <li>Se permite el desplazamiento de todo el mobiliario, pero <strong>en ningún caso deberá ser arrastrado</strong>. El incumplimiento de esta condición implicará una penalización de 20€ + IVA.</li>
        <li><strong>En caso de utilizar las plantas, estas deben ser manipuladas con extremo cuidado</strong> y está completamente prohibido arrastrarlas. El incumplimiento de esta condición supondrá una penalización de 20€ + IVA.</li>
        <li>Antes de finalizar su reserva, <strong>el estudio se debe dejar en las mismas condiciones</strong> en las que se entregó. Si el local se entrega con suciedad  y/o manchas en el suelo, restos de comida, cabello de animales u otros desperfectos, se cobrará un <strong>suplemento de 40€ + IVA </strong>por limpieza profunda.</li>
        <li><strong>El estudio no está insonorizado</strong>, por lo que se puede percibir ruido externo durante la grabación o sesión. No nos hacemos responsables de posibles interferencias sonoras.</li>
        <li>En caso de dañar, manchar o manipular incorrectamente el equipo o mobiliario, <strong>las reparaciones o la reposición deberán correr a cargo del cliente</strong>. En caso de que un equipo esté estropeado o sin arreglo, el cliente se hará cargo de pagar a AR STUDIO el coste total del reemplazo.</li>
        <li><strong>Solo se puede ingresar al estudio a partir de la hora reservada y la salida debe realizarse en el plazo agendado</strong>. En caso de querer una hora no contratada dependerá de la disponibilidad y el precio es de 50€/h + IVA entre semana y de 60€/h + IVA los fines de semana y festivos.</li>
        <li>En caso de <strong>superar la hora de salida por 5 minutos</strong>, se cobrará una media hora adicional a un coste de 25€ + IVA entre semana y 30€ + IVA fines de semana.</li>
        <li>Está completamente <strong>prohibido fumar</strong> dentro del estudio.</li>
        <li>Si <strong>cancelas</strong> tu reserva con más de 30 días de antelación, recibirás un 100% de reembolso sobre el importe abonado.</li>
        <li>Si la <strong>cancelación</strong> se realiza entre 30 y 15 días antes de la fecha de la sesión, se reembolsará el 70% del importe abonado.</li>
        <li>Si la <strong>cancelación</strong> se efectúa entre 15 y 7 días antes de la sesión, se reembolsará el 50% del importe abonado.</li>
        <li>Si la <strong>cancelación</strong> se realiza dentro de los últimos 7 días antes de la sesión, no se otorgará ningún reembolso.</li>
        <li>Para <strong>solicitar un cambio de fecha</strong>, este deberá ser realizado como mínimo 7 días antes de la nueva fecha deseada. El cambio estará sujeto a la disponibilidad del estudio.</li>
        <li>Si no te presentas a la sesión sin previo aviso, se considerará una cancelación tardía y <strong>no se realizará ningún reembolso</strong>.</li>
        <li>En casos excepcionales, como emergencias con justificante, <strong>se podrá considerar una reprogramación (no una devolución)</strong>, sin cargo adicional.</li>
        </ul>


      <div className="button__cierre"><ButtonArrow texto="RESERVAR" href={URL_RESERVAR} /></div>

        </section>
    </main>
    </>
  )
}
