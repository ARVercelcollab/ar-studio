// Texto del contrato de suscripción (el de contratoSecciones), para la web.
// papel: como una hoja (diseño Editorial de /contrato/<token>): en una caja con su propio
// scroll y el botón «Ver el contrato entero» para abrirla del todo. Sin papel, como antes
// (lo usa también pages/planmensual/contrato.jsx, con los estilos .rsv-contrato).
import { useState } from 'react'

function Cuerpo({ t, cl }) {
  return (
    <>
      <h2 className={cl.titulo}>{t.titulo}</h2>
      <p className={cl.sub}>{t.subtitulo}</p>
      <p className={cl.lugar}>{t.lugarFecha}</p>
      {t.partes.map((p) => (
        <div key={p.titulo} className={cl.parte}>
          <h3>{p.titulo}</h3>
          {p.texto && <p>{p.texto}</p>}
          {p.lineas && (
            <dl>
              {p.lineas.map(([k, v]) => (
                <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
              ))}
            </dl>
          )}
        </div>
      ))}
      <p>{t.intro}</p>
      {t.clausulas.map((c) => (
        <section key={c.titulo}>
          <h3>{c.titulo}</h3>
          {c.parrafos.map((p, i) => <p key={i}>{p}</p>)}
          {c.lista && <ul>{c.lista.map((x) => <li key={x}>{x}</li>)}</ul>}
        </section>
      ))}
      <p>{t.cierre}</p>
    </>
  )
}

const CLASES = { titulo: undefined, sub: 'rsv-contrato__sub', lugar: undefined, parte: 'rsv-contrato__parte' }
const CLASES_PAPEL = { titulo: 'mb-papel__titulo', sub: 'mb-papel__sub', lugar: 'mb-papel__lugar', parte: 'mb-papel__parte' }

export default function TextoContrato({ t, completo = false, papel = false }) {
  const [abierto, setAbierto] = useState(completo)
  if (!papel) {
    return (
      <article className={`rsv-contrato${completo ? ' is-completo' : ''}`}>
        <Cuerpo t={t} cl={CLASES} />
      </article>
    )
  }
  return (
    <div className={`mb-papel${abierto ? ' is-abierto' : ''}`}>
      <article className="mb-papel__hoja" tabIndex={abierto ? undefined : 0} aria-label={abierto ? undefined : 'Texto del contrato (se puede desplazar)'}>
        <Cuerpo t={t} cl={CLASES_PAPEL} />
      </article>
      {!completo && (
        <button type="button" className="ed-btn ed-btn--s ed-btn--chico mb-papel__abrir" onClick={() => setAbierto((x) => !x)} aria-expanded={abierto}>
          {abierto ? 'Ver menos' : 'Ver el contrato entero'}
        </button>
      )}
    </div>
  )
}
