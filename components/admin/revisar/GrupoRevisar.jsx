// Una tarjeta de «Por revisar»: un grupo de cosas parecidas, con su número, su importe, las primeras
// filas y el botón «Arreglarlo en…» que lleva a la pantalla donde se resuelve. Lo urgente, en rojo.
import Link from 'next/link'
import { useState } from 'react'
import { useEuros } from '../graficas'
import { Icono, Etiqueta } from '../ui'

const VISIBLES = 3

export default function GrupoRevisar({ g }) {
  const e = useEuros()
  const [todas, setTodas] = useState(false)
  const filas = todas ? g.items : g.items.slice(0, VISIBLES)
  return (
    <section className={`rev-grupo${g.urgentes > 0 ? ' rev-grupo--urgente' : ''}`} aria-labelledby={`rev-${g.id}`}>
      <header className="rev-grupo__cab">
        <span className="rev-grupo__icono"><Icono nombre={g.icono} /></span>
        <h3 id={`rev-${g.id}`}>{g.titulo}</h3>
        {g.importeCent !== null && <b className="rev-grupo__importe ui-imp">{e(g.importeCent)}</b>}
      </header>
      <p className="rev-grupo__texto">
        {g.texto}
        {g.urgentes > 0 && <Etiqueta tono="mal" punto className="rev-grupo__urgente">{g.urgentes === 1 ? '1 urgente' : `${g.urgentes} urgentes`}</Etiqueta>}
      </p>
      <ul className="rev-grupo__lista">
        {filas.map((f) => {
          const dentro = (
            <>
              <strong>{f.titulo}{f.importeCent ? <> · <span className="ui-imp ui-num">{e(f.importeCent)}</span></> : null}</strong>
              <span className="rev-grupo__detalle">{f.detalle}</span>
            </>
          )
          return (
            <li key={f.clave} className={f.urgente ? 'es-urgente' : ''}>
              {f.enlace ? <Link href={f.enlace}>{dentro}</Link> : <div>{dentro}</div>}
            </li>
          )
        })}
      </ul>
      {g.items.length > VISIBLES && (
        <button type="button" className="ui-boton ui-boton--texto ui-boton--peq rev-grupo__mas" onClick={() => setTodas(!todas)} aria-expanded={todas}>
          {todas ? 'Ver menos' : `Ver las ${g.items.length}`}
        </button>
      )}
      <Link href={g.enlace} className="rev-grupo__arreglar">
        <span>Arreglarlo en {g.destino}</span>
        <Icono nombre="der" />
      </Link>
    </section>
  )
}
