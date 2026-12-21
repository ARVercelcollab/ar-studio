// Estado vacío. Dos tamaños:
// - el de dentro de una tarjeta o una tabla: una línea con su icono y una acción opcional
//   <Vacio texto="Todavía no hay clientes." accion={<Boton href="/admin/anadir">Añadir reserva</Boton>} />
//   <Vacio icono="ok" tono="bien" texto="Nada pendiente." compacto />
// - grande, para una pantalla entera sin nada (como la gestión de AR Academy): icono en su cuadro,
//   título, explicación y el botón del primer paso. tarjeta: lo pinta en una tarjeta blanca.
//   <Vacio grande tarjeta icono="gente" titulo="Todavía no hay miembros" texto="Aquí aparecerán…"
//     accion={<Boton href="/admin/miembros/nueva" icono="mas">Nueva suscripción</Boton>} />
import Icono from './Icono'

export default function Vacio({ texto, titulo, icono = 'info', tono, accion, compacto = false, grande = false, tarjeta = false, children }) {
  if (grande) {
    return (
      <div className={`ui-vacio ui-vacio--grande${tarjeta ? ' ui-vacio--tarjeta' : ''}${tono ? ` ui-vacio--${tono}` : ''}`}>
        {icono && <span className="ui-vacio__icono"><Icono nombre={icono} /></span>}
        <p className="ui-vacio__titulo">{titulo || texto}</p>
        {titulo && texto && <p className="ui-vacio__texto">{texto}</p>}
        {children}
        {accion && <div className="ui-vacio__accion">{accion}</div>}
      </div>
    )
  }
  return (
    <div className={`ui-vacio${compacto ? ' ui-vacio--compacto' : ''}${tono ? ` ui-vacio--${tono}` : ''}`}>
      {icono && <Icono nombre={icono} />}
      <div>
        <p>{texto}</p>
        {children}
        {accion && <div className="ui-vacio__accion">{accion}</div>}
      </div>
    </div>
  )
}

// Aviso en caja (ámbar «Es una cuenta orientativa», rojo «No puede usar el estudio», azul informativo)
//   <Aviso tono="aviso" titulo="Es una cuenta orientativa.">Sirve para saber cuánto apartar…</Aviso>
export function Aviso({ tono = 'aviso', titulo, children, className = '', icono: iconoPedido }) {
  const icono = iconoPedido || (tono === 'mal' ? 'aviso' : tono === 'info' ? 'info' : 'aviso')
  return (
    <div className={`ui-aviso ui-aviso--${tono}${className ? ` ${className}` : ''}`} role={tono === 'mal' ? 'alert' : undefined}>
      <Icono nombre={icono} />
      <p>{titulo && <strong>{titulo} </strong>}{children}</p>
    </div>
  )
}
