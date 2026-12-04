// Etiquetas (píldoras) de estado: Pagada, Rechazada, Sin firmar, Miembro, Repite, AR-S-2026-001…
//   <Etiqueta tono="bien" punto>Pagada</Etiqueta>
//   <Etiqueta tono="borde">AR-S-2026-030</Etiqueta>
// tono: 'gris' (por defecto) | 'bien' | 'mal' | 'aviso' | 'marron' | 'arena' | 'borde' | 'info'
// Con punto es una píldora de estado (redonda); sin punto, una etiqueta pequeña de esquinas suaves.

export default function Etiqueta({ tono = 'gris', punto = false, children, className = '', title }) {
  return (
    <span className={`ui-etiqueta ui-etiqueta--${tono}${punto ? ' ui-etiqueta--punto' : ''}${className ? ` ${className}` : ''}`} title={title}>
      {punto && <i aria-hidden="true" />}
      {children}
    </span>
  )
}

// Los colores de categoría que vienen de las cuentas (lib/finanzas) tienen azul y verde azulado; en el
// panel se pintan con la escala del estudio, del marrón al beige. Solo cambia el color, no los datos.
const A_MARRONES = {
  '#5b7fb8': '#7a5c44', // fijos, Calendly y Stripe (era azul)
  '#2f7d6d': '#d4c4b2', // cuotas y material (era verde azulado)
  '#6b5848': '#6b5341',
  '#a39a91': '#c9cdd3',
}
export const colorPanel = (color) => (typeof color === 'string' ? A_MARRONES[color.toLowerCase()] || color : color)

// Punto de color de una categoría (en listas y leyendas)
export function Punto({ color }) {
  return <i className="ui-punto" style={{ background: colorPanel(color) }} aria-hidden="true" />
}
