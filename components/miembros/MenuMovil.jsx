// El menú del móvil (como MenuMovil de la app de las alumnas): su inicial arriba a la derecha y,
// al tocarla, el menú entero a pantalla completa. Se cierra al tocar un enlace o con Escape.
import { useEffect, useRef } from 'react'

export default function MenuMovil({ inicial, avisos = 0, abierto = false, children }) {
  const caja = useRef(null)
  useEffect(() => {
    if (abierto && caja.current) caja.current.open = true
  }, [abierto])
  useEffect(() => {
    const tecla = (e) => {
      if (e.key === 'Escape' && caja.current?.open) caja.current.open = false
    }
    document.addEventListener('keydown', tecla)
    return () => document.removeEventListener('keydown', tecla)
  }, [])
  return (
    <details
      ref={caja}
      className="mb-mas"
      onClick={(e) => {
        if (e.target.closest('a') && caja.current) caja.current.open = false
      }}
    >
      <summary className="mb-mas__boton" aria-label={`Menú de tu área${avisos > 0 ? ` (${avisos} ${avisos === 1 ? 'aviso' : 'avisos'})` : ''}`}>
        <span className="ed-av ed-av--s ed-av--claro" aria-hidden="true">{inicial}</span>
        {avisos > 0 && <i className="mb-mas__punto" aria-hidden="true" />}
      </summary>
      <nav className="mb-mas__panel" aria-label="Tu área de miembro">{children}</nav>
    </details>
  )
}
