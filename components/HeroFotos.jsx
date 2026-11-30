import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'

// Pase de fotos de la portada (29/11/2026): sustituye al vídeo de Andrés, que cambiaba de foto cada segundo.
// Cada foto se queda unos segundos y pasa a la siguiente con un fundido suave, con un zoom muy lento.
// Con «reducir movimiento» activado en el sistema, se queda la primera foto quieta.
// Las fotos son las que el usuario eligió para la ficha de Google (Fotos/ficha-google).

const SEGUNDOS_POR_FOTO = 5

export default function HeroFotos({ fotos, className = '', sizes = '100vw' }) {
  const [actual, setActual] = useState(0)
  // Qué fotos ya han cargado: solo se pasa a la siguiente cuando ya está lista, para no ver nunca el hueco vacío
  const listas = useRef([])

  useEffect(() => {
    if (fotos.length < 2) return
    let quieto = false
    try {
      quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    } catch (e) { /* navegador antiguo */ }
    if (quieto) return
    const id = setInterval(() => {
      setActual((i) => {
        const siguiente = (i + 1) % fotos.length
        return listas.current[siguiente] ? siguiente : i
      })
    }, SEGUNDOS_POR_FOTO * 1000)
    return () => clearInterval(id)
  }, [fotos.length])

  return (
    <div className={`hero__fotos ${className}`}>
      {fotos.map((foto, i) => (
        <div
          key={foto.src}
          className={`hero__foto ${i === actual ? 'hero__foto--activa' : ''}`}
          aria-hidden={i === actual ? undefined : true}
        >
          <Image
            src={foto.src}
            alt={foto.alt}
            fill
            sizes={sizes}
            priority={i === 0}
            loading={i === 0 ? undefined : 'eager'}
            onLoad={() => { listas.current[i] = true }}
            style={{ objectFit: 'cover', objectPosition: foto.posicion || '50% 50%' }}
          />
        </div>
      ))}
    </div>
  )
}
