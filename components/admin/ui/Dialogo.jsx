// Diálogo del panel (como el de la gestión de AR Academy) y la pregunta de confirmación que
// sustituye a la ventana gris del navegador. Estilos en styles/admin/_piezas.scss.
//   <Dialogo abierto={abierto} titulo="Mover la reserva" descripcion="Se avisa al cliente." onCerrar={cerrar}
//     pie={<><Boton variante="secundario" onClick={cerrar}>Cancelar</Boton><Boton onClick={guardar}>Mover</Boton></>}>
//     … campos …
//   </Dialogo>
//   if (await confirmar('¿Cancelar esta reserva? La hora queda libre.', { boton: 'Cancelar reserva', peligro: true })) …
import { useId, useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import Boton, { BotonIcono } from './Boton'

export default function Dialogo({ abierto, titulo, descripcion, pie, onCerrar, className = '', children }) {
  const ref = useRef(null)
  const id = useId()
  // showModal() atrapa el foco, cierra con Escape y, al cerrar, devuelve el foco a donde estaba
  useLayoutEffect(() => {
    const d = ref.current
    if (!d) return undefined
    if (abierto && !d.open) {
      d.showModal()
      const foco = d.querySelector('[data-foco]')
      if (foco) foco.focus()
    } else if (!abierto && d.open) d.close()
    return () => { if (d.open) d.close() }
  }, [abierto])
  return (
    <dialog
      ref={ref}
      className={`ui-dialogo${className ? ` ${className}` : ''}`}
      aria-labelledby={`${id}-titulo`}
      aria-describedby={descripcion ? `${id}-texto` : undefined}
      onClose={() => { if (abierto) onCerrar?.() }}
      // Tocar fuera (el fondo oscuro) cierra, como Escape
      onClick={(e) => {
        if (e.target !== ref.current) return
        const r = ref.current.getBoundingClientRect()
        const fuera = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
        if (fuera) onCerrar?.()
      }}
    >
      <div className="ui-dialogo__cab">
        <div>
          <h2 id={`${id}-titulo`}>{titulo}</h2>
          {descripcion && <p id={`${id}-texto`} className="ui-dialogo__texto">{descripcion}</p>}
        </div>
        <BotonIcono icono="x" etiqueta="Cerrar" onClick={() => onCerrar?.()} />
      </div>
      {children && <div className="ui-dialogo__cuerpo">{children}</div>}
      {pie && <div className="ui-dialogo__pie">{pie}</div>}
    </dialog>
  )
}

// «¿Cancelar esta reserva? La hora queda libre.» → la pregunta al título y el resto debajo
export function partirPregunta(pregunta) {
  const m = /^(¿[^?]+\?)\s*([\s\S]*)$/.exec(String(pregunta))
  return m ? { titulo: m[1], texto: m[2] || null } : { titulo: String(pregunta), texto: null }
}

function Confirmacion({ titulo, texto, boton, cancelar, peligro, alResponder }) {
  const [abierto, setAbierto] = useState(true)
  const responder = (v) => {
    setAbierto(false)
    alResponder(v)
  }
  return (
    <Dialogo
      abierto={abierto}
      titulo={titulo}
      descripcion={texto}
      onCerrar={() => responder(false)}
      pie={(
        <>
          <Boton variante="secundario" onClick={() => responder(false)} data-foco={peligro ? '' : undefined}>{cancelar}</Boton>
          <Boton variante={peligro ? 'peligro' : 'primario'} onClick={() => responder(true)} data-foco={peligro ? undefined : ''}>{boton}</Boton>
        </>
      )}
    />
  )
}

// Pregunta antes de hacer algo y devuelve una promesa: true si se acepta, false si se cancela,
// se pulsa Escape o se toca fuera. Se usa como la ventana de confirmación del navegador, pero dentro del panel:
//   if (await confirmar('¿Borrar este gasto?', { boton: 'Borrar gasto', peligro: true })) …
// opciones: boton (texto del botón que acepta) · cancelar · peligro (acepta en rojo y el foco
// empieza en «Cancelar») · titulo (si la pregunta no empieza por «¿…?», va de explicación)
export function confirmar(pregunta, { titulo, boton = 'Aceptar', cancelar = 'Cancelar', peligro = false } = {}) {
  if (typeof document === 'undefined') return Promise.resolve(false)
  return new Promise((resolve) => {
    // Dentro de .adm, para que tenga los colores y la letra del panel
    const anfitrion = document.querySelector('.adm') || document.body
    const nodo = document.createElement('div')
    anfitrion.appendChild(nodo)
    const raiz = createRoot(nodo)
    let hecho = false
    const alResponder = (v) => {
      if (hecho) return
      hecho = true
      resolve(v)
      setTimeout(() => {
        raiz.unmount()
        nodo.remove()
      }, 0)
    }
    const partes = titulo ? { titulo, texto: pregunta } : partirPregunta(pregunta)
    raiz.render(<Confirmacion {...partes} boton={boton} cancelar={cancelar} peligro={peligro} alResponder={alResponder} />)
  })
}
