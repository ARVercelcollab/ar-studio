// Rejilla de horas para reservar, la misma en la web y en el área de miembros. Se toca la hora de
// entrada y queda en marrón toda la franja, hasta la de salida.
import { celdasDeHoras } from '../../lib/reservas/franja'

const ROTULO = { entrada: 'Entrada', salida: 'Salida' }

export default function Horas({ libres, hora, horas, onElegir, className = '' }) {
  return (
    <div className={`ed-horas${className ? ` ${className}` : ''}`} role="group" aria-label="Hora de entrada">
      {celdasDeHoras(libres, hora, horas).map((c) => {
        const cl = c.tramo ? `is-sel is-${c.tramo}` : undefined
        const dentro = <>{c.hora}{ROTULO[c.tramo] && <small>{ROTULO[c.tramo]}</small>}</>
        return c.libre
          ? <button key={c.hora} type="button" className={cl} aria-pressed={c.tramo === 'entrada'} onClick={() => onElegir(c.hora)}>{dentro}</button>
          : <span key={c.hora} className={cl}>{dentro}</span>
      })}
    </div>
  )
}
