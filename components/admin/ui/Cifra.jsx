// Cifra grande con su comparación, como las de la plataforma: el nombre arriba (con su estado a la
// derecha, si lo hay), la cifra, una línea debajo y, si se pide, dos datos pequeños al pie.
//   <Cifra nombre="Ingresos" valor="5.633 €" delta={{ texto: '2.643 € más que a estas alturas de octubre', tono: 'bien', direccion: 'sube' }}
//          estado={{ texto: 'Por delante', tono: 'bien' }} mini={[['Con IVA', '6.816 €'], ['Reservas', '19']]} />
//   <Cifra nombre="Horas reservadas" valor="109 h" sufijo="· 42 % ocupado" href="/admin/reservas" />
// tono: 'bien' | 'mal' | 'neutro' (colorea la flecha del delta) · direccion: 'sube' | 'baja' | null
// estado.tono: 'bien' | 'aviso' | 'mal' | 'gris' · importe: si es true, la cifra se difumina con «Ocultar importes»
import Link from 'next/link'
import Icono from './Icono'
import Etiqueta from './Etiqueta'

export default function Cifra({ nombre, valor, sufijo, delta, estado, mini, href, importe = false, destacada = false, className = '' }) {
  const cl = ['ui-cifra', destacada ? 'ui-cifra--destacada' : '', className].filter(Boolean).join(' ')
  const filasMini = (mini || []).filter(Boolean)
  const cuerpo = (
    <>
      <div className="ui-cifra__cab">
        <p className="ui-cifra__nombre">{nombre}</p>
        {estado && <Etiqueta tono={estado.tono || 'gris'} punto>{estado.texto}</Etiqueta>}
      </div>
      <p className="ui-cifra__valor">
        <span className={importe ? 'ui-imp' : ''}>{valor}</span>
        {sufijo && <small> {sufijo}</small>}
      </p>
      {delta && (
        <p className={`ui-cifra__delta ui-cifra__delta--${delta.tono || 'neutro'}`}>
          {delta.direccion && <Icono nombre={delta.direccion === 'baja' ? 'baja' : 'sube'} />}
          <span>{delta.texto}</span>
        </p>
      )}
      {filasMini.length > 0 && (
        <>
          <span className="ui-cifra__hueco" aria-hidden="true" />
          <dl className="ui-cifra__mini">
            {filasMini.map(([k, v, s]) => (
              <div key={k}><dt>{k}</dt><dd>{v}{s && <small> {s}</small>}</dd></div>
            ))}
          </dl>
        </>
      )}
    </>
  )
  if (href) return <Link href={href} className={cl}>{cuerpo}</Link>
  return <div className={cl}>{cuerpo}</div>
}

// Totales de una lista, en una sola caja partida (Movimientos 44 · Entra 6.815 € · Sale 1.044 € ·
// Diferencia +5.770 €), como en la gestión de AR Academy: las cajas con filete son para las cifras
// principales (<Cifra>). En el móvil van de dos en dos. nota: una línea pequeña bajo la cifra.
//   <Totales items={[{ nombre: 'Entra', valor: '6.815,38 €', tono: 'bien', importe: true }, …]} />
export function Totales({ items, className = '' }) {
  return (
    <div className={`ui-totales${className ? ` ${className}` : ''}`} style={{ '--n': items.length }}>
      {items.map((it) => (
        <div key={it.nombre}>
          <span>{it.nombre}</span>
          <b className={[it.tono === 'bien' ? 'ui-bien' : it.tono === 'mal' ? 'ui-mal' : '', it.importe ? 'ui-imp' : ''].filter(Boolean).join(' ')}>{it.valor}</b>
          {it.nota && <small>{it.nota}</small>}
        </div>
      ))}
    </div>
  )
}
