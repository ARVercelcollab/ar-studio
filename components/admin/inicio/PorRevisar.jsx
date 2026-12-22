// «Por revisar» del Inicio, como en la plataforma: una caja con lo que hay que mirar (cobros
// pendientes, miembros por resolver y avisos). Cada fila lleva a su ficha. Lo urgente va primero
// con el punto en rojo. Si hay muchas, se enseñan cinco y el resto con «Ver todo».
import Link from 'next/link'
import { useState } from 'react'
import { useEuros } from '../graficas'
import { Tarjeta, Vacio, Icono, EnlaceFlecha } from '../ui'

const VISIBLES = 5

export default function PorRevisar({ porCobrar, porResolver, avisos = [] }) {
  const e = useEuros()
  const [todas, setTodas] = useState(false)

  const filas = [
    ...(porCobrar?.items || []).map((x) => ({
      clave: x.clave, urgente: Boolean(x.impago), titulo: x.titulo, detalle: x.detalle, importe: e(x.importeCent), enlace: x.enlace,
    })),
    ...(porResolver?.items || []).map((x) => ({
      clave: x.clave, urgente: Boolean(x.urgente), titulo: x.titulo, detalle: x.detalle, enlace: x.enlace,
    })),
    ...avisos.map((a, i) => ({
      clave: `a${i}`, urgente: a.nivel === 'error', titulo: a.chip, detalle: a.texto, enlace: a.enlace || null,
    })),
  ].sort((a, b) => Number(b.urgente) - Number(a.urgente))

  const n = filas.length
  const visibles = todas ? filas : filas.slice(0, VISIBLES)

  return (
    <Tarjeta titulo="Por revisar" acciones={n > 0 ? <><span className="ui-contador" aria-label={`${n} ${n === 1 ? 'cosa' : 'cosas'}`}>{n}</span><EnlaceFlecha href="/admin/por-revisar">Ver todo</EnlaceFlecha></> : null} className="ini-revisar">
      {n === 0 ? (
        <Vacio compacto icono="ok" tono="bien" texto="Nada por revisar. Todo en orden." />
      ) : (
        <>
          <ul className="ui-filas ini-revisar__lista">
            {visibles.map((f) => {
              const dentro = (
                <>
                  <span className={`ui-punto ini-revisar__punto ini-revisar__punto--${f.urgente ? 'mal' : 'aviso'}`} aria-hidden="true" />
                  <span className="ini-revisar__texto">
                    <strong>{f.titulo}{f.importe ? <> · <span className="ini-revisar__importe ui-imp ui-num">{f.importe}</span></> : null}</strong>
                    <span className="ui-filas__sub">{f.detalle}</span>
                  </span>
                  {f.enlace ? <Icono nombre="der" /> : <span />}
                </>
              )
              return (
                <li key={f.clave}>
                  {f.enlace ? <Link href={f.enlace} className="ini-revisar__fila">{dentro}</Link> : <div className="ini-revisar__fila">{dentro}</div>}
                </li>
              )
            })}
          </ul>
          {n > VISIBLES && (
            <button type="button" className="ui-boton ui-boton--texto ui-boton--peq ini-revisar__mas" onClick={() => setTodas(!todas)} aria-expanded={todas}>
              {todas ? 'Ver menos' : `Ver las ${n} aquí`}
            </button>
          )}
        </>
      )}
    </Tarjeta>
  )
}
