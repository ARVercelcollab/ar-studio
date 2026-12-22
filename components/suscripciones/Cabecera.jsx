// Barra de arriba de las páginas sueltas (hazte miembro, contrato, cuota y los primeros pasos del
// área), como la de la app de las alumnas de AR Academy: el logo a la izquierda, los pasos en el
// centro y «¿Dudas? Escríbenos» por WhatsApp a la derecha. En el móvil, solo los números.
// Estas páginas van sin la cabecera ni el pie de la web (pages/_app.js).
// paso: el de ahora (desde 0; null: sin pasos). Los hechos llevan ✓ en negro y el de ahora, marrón.
import Link from 'next/link'
import LetrasPlataforma from '../LetrasPlataforma'
import Logo from '../admin/ui/Logo'
import { Icono } from '../miembros/Iconos'
import { ESTUDIO } from '../../lib/reservas/config'

// Los pasos de hoy: el contrato se firma en /contrato/<token> después de pagar
export const PASOS_HOY = ['Tu plan', 'Pago', 'Tu contrato', '¡Listo!']
// Los de la maqueta: después de pagar, el resto se hace en su área (sus datos, el contrato y la
// fianza). Pasará a ser el de por defecto cuando se programe ese recorrido.
export const PASOS_ALTA = ['Tu plan', 'Pago', 'Tu área']

export default function Cabecera({ paso = null, pasos = PASOS_HOY, etiqueta = 'Pasos para hacerte miembro', inicio = '/' }) {
  return (
    <header className="ed-top mb-top">
      <LetrasPlataforma />
      <Link className="ed-top__logo" href={inicio} aria-label={inicio === '/' ? 'AR Studio, ir a la web' : 'AR Studio, ir a tu área'}>
        <Logo ancho={160} />
      </Link>
      {paso != null ? (
        <ol className="ed-pasos" aria-label={etiqueta}>
          {pasos.map((t, i) => (
            <li key={t} className={i < paso ? 'is-hecho' : i === paso ? 'is-on' : undefined} aria-current={i === paso ? 'step' : undefined}>
              <i aria-hidden="true">{i < paso ? <Icono n="ok" /> : i + 1}</i>
              <span className="mb-pasos__t">{t}</span>
              {i < paso && <span className="ed-sr"> (hecho)</span>}
            </li>
          ))}
        </ol>
      ) : (
        <span aria-hidden="true" />
      )}
      <a className="ed-ayuda" href={`https://wa.me/${ESTUDIO.whatsapp}`} target="_blank" rel="noopener noreferrer" aria-label="¿Dudas? Escríbenos por WhatsApp">
        <Icono n="whatsapp" />
        <span>¿Dudas? Escríbenos</span>
      </a>
    </header>
  )
}
