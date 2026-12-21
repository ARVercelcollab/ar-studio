// Barra de arriba de las páginas del cliente con el diseño de la plataforma (opción A, 21-12-2026):
// el logo a la izquierda y, a la derecha, «Volver a la web» (solo en ordenador) y WhatsApp.
import Link from 'next/link'
import Logo from '../admin/ui/Logo'
import Icono from './Icono'
import { ESTUDIO } from '../../lib/reservas/config'

export default function BarraArriba({ whatsapp = `https://wa.me/${ESTUDIO.whatsapp}`, volver = true }) {
  return (
    <header className="rvp-top">
      <div className="rvp-top__in">
        <Link href="/" className="rsv-logo" aria-label="AR Studio, ir a la portada"><Logo ancho={116} /></Link>
        <div className="rvp-top__d">
          {volver && <Link href="/" className="rvp-top__enl rvp-solo-ordenador"><Icono n="atras" />Volver a la web</Link>}
          {whatsapp && (
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="rvp-top__enl rvp-top__enl--b"><Icono n="whatsapp" />WhatsApp</a>
          )}
        </div>
      </div>
    </header>
  )
}
