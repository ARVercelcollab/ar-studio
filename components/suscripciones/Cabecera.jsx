// Barra de arriba de las páginas sueltas del plan mensual (hazte miembro, contrato, cuota): el
// logo (lleva a la web), los pasos del alta si toca y «¿Dudas? Escríbenos» por WhatsApp.
// Estas páginas van sin la cabecera ni el pie de la web (pages/_app.js).
// paso: 0 Tu plan · 1 Pago · 2 Tu contrato · 3 ¡Listo! (null: sin pasos)
import Link from 'next/link'
import LetrasPlataforma from '../LetrasPlataforma'
import Logo from '../admin/ui/Logo'
import { Icono } from '../miembros/Iconos'
import { ESTUDIO } from '../../lib/reservas/config'

const PASOS = ['Tu plan', 'Pago', 'Tu contrato', '¡Listo!']

export default function Cabecera({ paso = null }) {
  return (
    <header className="ed-top mb-top">
      <LetrasPlataforma />
      <Link className="ed-top__logo" href="/" aria-label="AR Studio, ir a la web">
        <Logo ancho={124} />
      </Link>
      {paso != null && (
        <ol className="ed-pasos" aria-label="Pasos para hacerte miembro">
          {PASOS.map((t, i) => (
            <li key={t} className={i < paso ? 'is-hecho' : i === paso ? 'is-on' : undefined} aria-current={i === paso ? 'step' : undefined}>
              <i aria-hidden="true">{i < paso ? <Icono n="ok" /> : i + 1}</i>
              <span className="mb-pasos__t">{t}</span>
              {i < paso && <span className="ed-sr"> (hecho)</span>}
            </li>
          ))}
        </ol>
      )}
      <a className="ed-ayuda" href={`https://wa.me/${ESTUDIO.whatsapp}`} target="_blank" rel="noopener noreferrer">
        <Icono n="whatsapp" />
        <span>¿Dudas? Escríbenos</span>
      </a>
    </header>
  )
}
