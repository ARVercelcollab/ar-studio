import { useEffect, useRef, useState } from 'react'

// Recorrido por el estudio que avanza con el scroll (prototipo, 29/11/2026).
// Cada «tramo» es un vídeo generado con Higgsfield entre dos fotos reales del estudio,
// pasado a fotogramas (public/recorrido/<tramo>/f000.webp…). Al hacer scroll se dibuja
// el fotograma que toca en un canvas fijo, así la cámara avanza al ritmo del dedo.
// Encima van los textos de cada parada. Pensado primero para el móvil (vídeo vertical).

function dibujar(ctx, img, w, h) {
  const ir = img.naturalWidth / img.naturalHeight
  const cr = w / h
  ctx.clearRect(0, 0, w, h)
  if (cr <= 0.8) {
    // Móvil: la foto llena toda la pantalla
    let dw = w
    let dh = w / ir
    if (dh < h) { dh = h; dw = h * ir }
    ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh)
    return
  }
  // Pantalla ancha: la misma foto desenfocada de fondo y la nítida en el centro, a toda altura
  try {
    ctx.save()
    ctx.filter = 'blur(40px) brightness(1.05)'
    const bw = w * 1.2
    const bh = bw / ir
    ctx.drawImage(img, (w - bw) / 2, (h - bh) / 2, bw, bh)
    ctx.restore()
  } catch (e) { /* sin filtros: queda el fondo beige */ }
  const dh = h
  const dw = h * ir
  ctx.drawImage(img, (w - dw) / 2, 0, dw, dh)
}

export default function Recorrido({ tramos, paradas, pantallasPorTramo = 2.2 }) {
  const contenedor = useRef(null)
  const lienzo = useRef(null)
  const [progreso, setProgreso] = useState(0)

  // Lista de todos los fotogramas, tramo tras tramo
  const rutas = []
  tramos.forEach((t) => {
    for (let i = 0; i < t.fotogramas; i++) rutas.push(`${t.carpeta}/f${String(i).padStart(3, '0')}.webp`)
  })

  useEffect(() => {
    const canvas = lienzo.current
    const ctx = canvas.getContext('2d')
    const imagenes = rutas.map(() => null)
    let objetivo = 0
    let actual = 0
    let dibujado = -1
    let raf = 0

    // Carga: primero el primer fotograma, luego el resto en orden
    const cargar = (i) => new Promise((resolve) => {
      const img = new Image()
      img.decoding = 'async'
      img.onload = () => { imagenes[i] = img; resolve() }
      img.onerror = () => resolve()
      img.src = rutas[i]
    })
    let cancelado = false
    ;(async () => {
      await cargar(0)
      dibujado = -1
      for (let i = 1; i < rutas.length && !cancelado; i += 6) {
        await Promise.all([...Array(6)].map((_, k) => (i + k < rutas.length ? cargar(i + k) : null)))
      }
    })()

    const ajustarTamano = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(canvas.clientWidth * dpr)
      canvas.height = Math.round(canvas.clientHeight * dpr)
      dibujado = -1
    }

    const leerScroll = () => {
      const caja = contenedor.current.getBoundingClientRect()
      const recorrible = caja.height - window.innerHeight
      const p = recorrible > 0 ? Math.min(1, Math.max(0, -caja.top / recorrible)) : 0
      objetivo = p * (rutas.length - 1)
      setProgreso(p)
    }

    // El más cercano ya cargado, para no dejar la pantalla en blanco
    const cercano = (i) => {
      for (let d = 0; d < rutas.length; d++) {
        if (imagenes[i - d]) return imagenes[i - d]
        if (imagenes[i + d]) return imagenes[i + d]
      }
      return null
    }

    const bucle = () => {
      actual += (objetivo - actual) * 0.18
      if (Math.abs(objetivo - actual) < 0.01) actual = objetivo
      const i = Math.round(actual)
      if (i !== dibujado) {
        const img = cercano(i)
        if (img) { dibujar(ctx, img, canvas.width, canvas.height); dibujado = imagenes[i] ? i : -1 }
      }
      raf = requestAnimationFrame(bucle)
    }

    ajustarTamano()
    leerScroll()
    window.addEventListener('scroll', leerScroll, { passive: true })
    window.addEventListener('resize', ajustarTamano)
    raf = requestAnimationFrame(bucle)
    return () => {
      cancelado = true
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', leerScroll)
      window.removeEventListener('resize', ajustarTamano)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <section
      ref={contenedor}
      className="recorrido"
      style={{ height: `${Math.max(1, tramos.length) * pantallasPorTramo * 100 + 100}svh` }}
    >
      <div className="recorrido__fijo">
        <canvas ref={lienzo} className="recorrido__lienzo" aria-hidden="true" />
        <div className="recorrido__velo" />
        {paradas.map((p, i) => {
          const visible = progreso >= p.desde && progreso <= p.hasta
          return (
            <div key={i} className={`recorrido__parada recorrido__parada--${p.lugar || 'abajo'} ${visible ? 'recorrido__parada--visible' : ''}`}>
              {p.antetitulo && <p className="recorrido__antetitulo">{p.antetitulo}</p>}
              <h2 className="recorrido__titulo">{p.titulo}</h2>
              {p.texto && <p className="recorrido__texto">{p.texto}</p>}
            </div>
          )
        })}
        <div className={`recorrido__pista ${progreso > 0.03 ? 'recorrido__pista--oculta' : ''}`}>Desliza para recorrer el estudio</div>
        <div className="recorrido__barra"><span style={{ transform: `scaleX(${progreso})` }} /></div>
      </div>
    </section>
  )
}
