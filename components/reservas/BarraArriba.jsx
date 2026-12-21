// Barra de arriba de las páginas del cliente, como la del alta de la academia y «Hazte miembro»
// (diseño Editorial, 21-12-2026): el logo a la izquierda, los pasos en círculos en el centro (solo al
// reservar) y, a la derecha, «Volver a la web» (solo en ordenador) y WhatsApp (en el móvil, el icono).
import Link from 'next/link'
import Logo from '../admin/ui/Logo'
import Icono from './Icono'
import { ESTUDIO } from '../../lib/reservas/config'

// pasos: [{ nombre, estado: 'hecho' | 'ahora' | null, alPulsar? }]
export function Pasos({ pasos }) {
  return (
    <ol className="ed-pasos ra-pasos" aria-label="Pasos de la reserva">
      {pasos.map(({ nombre, estado, alPulsar }, i) => {
        const contenido = (
          <>
            <i>{estado === 'hecho' ? <Icono n="ok" /> : i + 1}</i>
            <span>{nombre}</span>
          </>
        )
        return (
          <li key={nombre} className={estado === 'hecho' ? 'is-hecho' : estado === 'ahora' ? 'is-on' : ''} aria-current={estado === 'ahora' ? 'step' : undefined}>
            {alPulsar ? <button type="button" onClick={alPulsar}>{contenido}</button> : contenido}
          </li>
        )
      })}
    </ol>
  )
}

export default function BarraArriba({ whatsapp = `https://wa.me/${ESTUDIO.whatsapp}`, volver = true, pasos = null }) {
  return (
    <header className="ed-top ra-top">
      <Link href="/" className="ed-top__logo ra-top__logo" aria-label="AR Studio, ir a la portada"><Logo ancho={150} /></Link>
      {pasos ? <Pasos pasos={pasos} /> : <span className="ra-top__hueco" />}
      <div className="ra-top__d">
        {volver && <Link href="/" className="ed-ayuda ra-top__volver"><Icono n="atras" /><span>Volver a la web</span></Link>}
        {whatsapp && (
          <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="ed-ayuda ra-top__wa" aria-label="WhatsApp"><Icono n="whatsapp" /><span>WhatsApp</span></a>
        )}
      </div>
    </header>
  )
}
