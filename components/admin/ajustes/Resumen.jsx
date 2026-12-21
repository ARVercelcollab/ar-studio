// Ajustes: índice de tarjetas (icono, una frase y un chip con el estado) que llevan a cada apartado.
// Los datos de los chips los prepara pages/admin/ajustes/index.jsx.
import Link from 'next/link'
import Panel from '../Panel'
import { Etiqueta, Icono } from '../ui'

// Iconos propios de las tarjetas (trazo de 1,7 px, como los de ui/Icono.jsx)
const TRAZOS = {
  etiqueta: <><path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7a1 1 0 0 1 .7.3l7.6 7.6a1 1 0 0 1 0 1.4l-7.7 7.7a1 1 0 0 1-1.4 0L3.8 12.9a1 1 0 0 1-.3-.7z" /><circle cx="8" cy="8" r="1.3" /></>,
  fijos: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  calendario: <><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4M8.5 14.5l2.2 2.2 4-4" /></>,
  calendly: <><rect x="3.5" y="4" width="17" height="16" rx="2.5" /><path d="M3.5 9.5h17M9.5 9.5V20M3.5 14.5h17" /></>,
  festivo: <><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /><path d="m12 12.2.9 1.9 2.1.3-1.5 1.5.4 2.1-1.9-1-1.9 1 .4-2.1-1.5-1.5 2.1-.3z" /></>,
  bloqueo: <><circle cx="12" cy="12" r="9" /><path d="m5.6 5.6 12.8 12.8" /></>,
  personas: <><circle cx="9" cy="8.5" r="3.5" /><path d="M2.5 20c0-3.5 2.9-6 6.5-6s6.5 2.5 6.5 6" /><path d="M16 5.2a3.5 3.5 0 0 1 0 6.6" /><path d="M18.2 14.6c2 .8 3.3 2.7 3.3 5.4" /></>,
  agentes: <><rect x="4" y="8" width="16" height="11" rx="3" /><path d="M12 4v4M9 13.5h.01M15 13.5h.01M9.5 16.5h5" /><circle cx="12" cy="3.5" r="0.8" /></>,
  historial: <><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5" /><path d="M3.5 4v4.5H8M12 7.5V12l3 2" /></>,
}

function IconoTarjeta({ nombre }) {
  return (
    <svg className="ui-icono" viewBox="0 0 24 24" aria-hidden="true" focusable="false">{TRAZOS[nombre]}</svg>
  )
}

function TarjetaAjuste({ href, icono, titulo, frase, chip }) {
  return (
    <Link href={href} className="adm-ajustes__apartado">
      <span className="adm-ajustes__apartado-icono"><IconoTarjeta nombre={icono} /></span>
      <span className="adm-ajustes__apartado-texto">
        <b>{titulo}</b>
        <small>{frase}</small>
        {chip && <Etiqueta tono={chip.tono || 'borde'} punto={Boolean(chip.punto)}>{chip.texto}</Etiqueta>}
      </span>
    </Link>
  )
}

// apartados: [{ href, icono, titulo, frase, chip: { texto, tono } }] (los arma getServerSideProps)
export default function ResumenAjustes({ apartados }) {
  return (
    <Panel titulo="Ajustes" sub="Lo que se toca poco: precios, gastos fijos, conexiones, accesos y el historial." clase="adm-ajustes">
      <div className="adm-ajustes__indice">
        {apartados.map((a) => <TarjetaAjuste key={a.href} {...a} />)}
      </div>
      <section className="adm-ajustes__rapidos" aria-label="Atajos">
        <h2>Atajos</h2>
        <div>
          <Link href="/admin/anadir?tipo=bloqueo" className="ui-enlace-flecha">Bloquear unas horas<Icono nombre="der" /></Link>
          <Link href="/admin/ajustes/calendly" className="ui-enlace-flecha">Apuntar un mes de Calendly<Icono nombre="der" /></Link>
          <Link href="/admin/ajustes/calendly#importar" className="ui-enlace-flecha">Importar reservas de Calendly<Icono nombre="der" /></Link>
        </div>
      </section>
    </Panel>
  )
}
