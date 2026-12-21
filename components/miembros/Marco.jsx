// Marco del área de miembros (diseño Editorial, como lo que ven las alumnas de AR Academy, en
// marrón): en el ordenador, el menú de la izquierda («Mi estudio» y «El estudio») con su nombre
// abajo; en el móvil, la barra marrón de arriba (el logo y su inicial, que abre el menú entero) y
// las cuatro pestañas de abajo.
// Las direcciones salen de RutasMiembro (la página de muestra pone las suyas).
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import LetrasPlataforma from '../LetrasPlataforma'
import Logo from '../admin/ui/Logo'
import { Icono } from './Iconos'
import MenuMovil from './MenuMovil'
import { pedirJson } from '../../lib/reservas/navegador'
import { MARCAS_REDONDAS, MOVIL_SOLO_INICIAL } from './decisiones'
import { WHATSAPP } from './formato'

export const RUTAS = {
  inicio: '/miembros',
  reservar: '/miembros/reservar',
  pagos: '/miembros/pagos',
  // Primeros pasos (mientras no está «dentro»: lib/miembros/primeros-pasos.js)
  bienvenida: '/miembros',
  datos: '/miembros/primeros-pasos/datos',
  contrato: '/miembros/primeros-pasos/contrato',
  fianza: '/miembros/primeros-pasos/fianza',
  listo: '/miembros/primeros-pasos/listo',
  primera: '/miembros/reservar?primera=1',
}
export const RutasMiembro = createContext(RUTAS)
export const useRutas = () => useContext(RutasMiembro)

const MENU = [
  ['inicio', 'Inicio', 'inicio'],
  ['reservar', 'Reservar', 'agenda'],
  ['pagos', 'Pagos', 'pagos'],
]

// Cerrar la sesión y volver a la entrada
function useSalir() {
  const [saliendo, setSaliendo] = useState(false)
  const salir = async () => {
    setSaliendo(true)
    try {
      await pedirJson('/api/miembros/salir', { method: 'POST', body: {} })
    } catch {}
    window.location.href = '/miembros'
  }
  return [saliendo, salir]
}

// Su nombre (abajo del menú) o su inicial (arriba en el móvil): al tocarlo, «Salir»
function MenuYo({ nombre, plan, movil = false }) {
  const ref = useRef(null)
  const [saliendo, salir] = useSalir()
  const inicial = (nombre || '').trim().charAt(0) || '·'
  useEffect(() => {
    const fuera = (e) => {
      if (ref.current?.open && !ref.current.contains(e.target)) ref.current.open = false
    }
    document.addEventListener('click', fuera)
    return () => document.removeEventListener('click', fuera)
  }, [])
  return (
    <details ref={ref} className={`mb-yo${movil ? ' mb-yo--movil' : ''}`}>
      <summary aria-label={movil ? `Tu cuenta${nombre ? ` (${nombre})` : ''}` : undefined}>
        <span className={`ed-av${movil ? ' ed-av--s ed-av--claro' : ''}`} aria-hidden="true">{inicial}</span>
        {!movil && (
          <>
            <span className="mb-yo__txt">
              <strong>{nombre || 'Tu cuenta'}</strong>
              {plan && <small>{plan}</small>}
            </span>
            <Icono n="abajo" />
          </>
        )}
      </summary>
      <div className="mb-yo__menu">
        {movil && (nombre || plan) && (
          <p className="mb-yo__quien">
            <strong>{nombre}</strong>
            {plan && <small>{plan}</small>}
          </p>
        )}
        <button type="button" className="mb-yo__salir" onClick={salir} disabled={saliendo}>
          <Icono n="salir" />
          {saliendo ? 'Saliendo…' : 'Salir'}
        </button>
      </div>
    </details>
  )
}

// El menú entero del móvil: «Mi estudio», «El estudio» y «Tú» (su nombre y Salir)
function MenuEntero({ activo, nombre, plan, avisos, enlace }) {
  const [saliendo, salir] = useSalir()
  return (
    <>
      <p className="mb-lat__grupo">Mi estudio</p>
      {MENU.map(([id, texto, icono]) => (
        <Link key={id} className={`mb-lat__item${activo === id ? ' is-on' : ''}`} {...enlace(id)}>
          <Icono n={icono} />
          <span>{texto}</span>
          {id === 'pagos' && avisos > 0 && <span className="ed-n" aria-label={`${avisos} ${avisos === 1 ? 'aviso' : 'avisos'}`}>{avisos}</span>}
        </Link>
      ))}
      <p className="mb-lat__grupo">El estudio</p>
      <a className="mb-lat__item" href={WHATSAPP} target="_blank" rel="noopener noreferrer">
        <Icono n="whatsapp" />
        <span>Escribir al estudio</span>
      </a>
      <p className="mb-lat__grupo">Tú</p>
      <p className="mb-lat__item mb-mas__yo">
        <Icono n="usuario" />
        <span>{[nombre, plan].filter(Boolean).join(' · ') || 'Tu cuenta'}</span>
      </p>
      <button type="button" className="mb-lat__item" onClick={salir} disabled={saliendo}>
        <Icono n="salir" />
        <span>{saliendo ? 'Saliendo…' : 'Salir'}</span>
      </button>
    </>
  )
}

// menuAbierto (solo la muestra): el menú del móvil ya abierto, para verlo
export default function Marco({ activo, nombre, plan, avisos = 0, menuAbierto = false, children }) {
  const rutas = useRutas()
  const enlace = (id) => ({
    href: rutas[id],
    'aria-current': activo === id ? 'page' : undefined,
  })
  const inicial = (nombre || '').trim().charAt(0) || '·'
  return (
    <div className={`ed mb${MARCAS_REDONDAS ? ' mb-redondas' : ''}`}>
      <LetrasPlataforma />
      <div className="mb-app">
        <aside className="mb-lat">
          <Link className="mb-lat__logo" href="/" aria-label="AR Studio, ir a la web">
            <Logo ancho={150} />
          </Link>
          <nav aria-label="Tu área de miembro">
            <p className="mb-lat__grupo">Mi estudio</p>
            {MENU.map(([id, texto, icono]) => (
              <Link key={id} className={`mb-lat__item${activo === id ? ' is-on' : ''}`} {...enlace(id)}>
                <Icono n={icono} />
                <span>{texto}</span>
                {id === 'pagos' && avisos > 0 && <span className="ed-n" aria-label={`${avisos} ${avisos === 1 ? 'aviso' : 'avisos'}`}>{avisos}</span>}
              </Link>
            ))}
            <p className="mb-lat__grupo">El estudio</p>
            <a className="mb-lat__item" href={WHATSAPP} target="_blank" rel="noopener noreferrer">
              <Icono n="whatsapp" />
              <span>Escribir al estudio</span>
            </a>
          </nav>
          <div className="mb-lat__pie">
            <MenuYo nombre={nombre} plan={plan} />
          </div>
        </aside>

        <div className="mb-col">
          <header className="mb-mtop">
            <Link className="mb-mtop__logo" href="/" aria-label="AR Studio, ir a la web">
              <Logo ancho={120} />
            </Link>
            <div className="mb-mtop__d">
              {MOVIL_SOLO_INICIAL ? (
                <MenuMovil inicial={inicial} avisos={avisos} abierto={menuAbierto}>
                  <MenuEntero activo={activo} nombre={nombre} plan={plan} avisos={avisos} enlace={enlace} />
                </MenuMovil>
              ) : (
                <>
                  <Link className="mb-mtop__ic" href={`${rutas.inicio}#para-ti`} aria-label={avisos > 0 ? `Avisos: ${avisos}` : 'Avisos'}>
                    <Icono n="campana" />
                    {avisos > 0 && <i aria-hidden="true" />}
                  </Link>
                  <MenuYo nombre={nombre} plan={plan} movil />
                </>
              )}
            </div>
          </header>

          <main className="mb-main">
            <div className="mb-main__ancho">{children}</div>
          </main>

          <nav className="mb-mtabs" aria-label="Tu área de miembro">
            {MENU.map(([id, texto, icono]) => (
              <Link key={id} className={activo === id ? 'is-on' : undefined} {...enlace(id)}>
                <Icono n={icono} />
                <span>{texto}</span>
              </Link>
            ))}
            <a href={WHATSAPP} target="_blank" rel="noopener noreferrer">
              <Icono n="whatsapp" />
              <span>Escribir</span>
            </a>
          </nav>
        </div>
      </div>
    </div>
  )
}

// Mensaje al volver de reservar, cambiar, cancelar o pagar (?reservada=…, ?pago=ko…)
export function Vuelta({ aviso }) {
  if (!aviso) return null
  return (
    <p className={`ed-aviso ed-aviso--${aviso.tono === 'mal' ? 'mal' : aviso.tono === 'aviso' ? 'aviso' : aviso.tono === 'bien' ? 'bien' : 'info'} mb-vuelta`} role={aviso.tono === 'mal' ? 'alert' : 'status'}>
      {aviso.texto}
    </p>
  )
}
