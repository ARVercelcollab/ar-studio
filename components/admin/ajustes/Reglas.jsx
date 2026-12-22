// Ajustes › Precios y reglas: lo que cuesta cada sesión, el horario, las reglas de reserva y los planes
// mensuales. Solo lectura: se cambia en lib/reservas/config.js.
import Panel from '../Panel'
import SubmenuAjustes from './SubmenuAjustes'
import { Tarjeta, Datos, Icono } from '../ui'
import { DURACIONES, REGLAS, HORARIO, PLANES, PLAN_COMUN, PLAN_HORA_EXTRA_CENT, FIANZA_PLAZO_DIAS, textoDuracion } from '../../../lib/reservas/config'

// 96,80 € · 5.157 € (con punto de miles también en las de cuatro cifras)
export const euro = (cent) => {
  const c = Math.abs(Math.round(cent))
  const ent = String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${cent < 0 ? '−' : ''}${ent}${c % 100 ? `,${String(c % 100).padStart(2, '0')}` : ''} €`
}
// Precio sin IVA de un importe con IVA del 21 % (6050 → «50 €»)
const sinIva = (cent) => euro(Math.round(cent / 1.21))

function franja(p) {
  return `L–V de ${p.franja[0]} a ${p.franja[1]}`
}

function textoSesiones(p) {
  if (p.duracionesH && p.duracionesH.length === 1) return `${p.maxSesiones === 1 ? '1 sesión' : 'sesiones'} de ${p.duracionesH[0]} h`
  if (p.duracionesH) return `sesiones de ${p.duracionesH.join(' u ')} h${p.maxSesiones ? ` (hasta ${p.maxSesiones} al mes)` : ''}`
  return `sesiones de ${p.sesionMinH} a ${p.sesionMaxH} h`
}

export default function ReglasAjustes() {
  return (
    <Panel titulo="Precios y reglas" sub="Lo que cuesta cada sesión, el horario y los planes mensuales. Solo se leen." clase="adm-ajustes">
      <SubmenuAjustes />
      <div className="adm-ajustes__pila adm-ajustes__pila--dos">
      <Tarjeta id="precios" titulo="Precios y reglas" nota="Precios con IVA. Los que se cobran en la web por horas." tabla>
        <div className="ui-tabla-caja">
          <table className="ui-tabla adm-ajustes__precios">
            <thead><tr><th scope="col">Duración</th><th scope="col" className="der">Entre semana</th><th scope="col" className="der">Finde y festivos</th></tr></thead>
            <tbody>
              {DURACIONES.map((d) => (
                <tr key={d.horas}>
                  <th scope="row">{textoDuracion(d.horas)}</th>
                  <td className="der ui-num">{euro(d.laborable)}</td>
                  <td className={`der ui-num${d.finde == null ? ' ui-t3' : ''}`}>{d.finde == null ? 'No se vende' : euro(d.finde)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="adm-ajustes__datos">
          <Datos filas={[
            ['Horario', HORARIO.laborable.abre === HORARIO.finde.abre && HORARIO.laborable.cierra === HORARIO.finde.cierra ? `De ${HORARIO.laborable.abre} a ${HORARIO.laborable.cierra}, todos los días` : `Entre semana de ${HORARIO.laborable.abre} a ${HORARIO.laborable.cierra}; finde de ${HORARIO.finde.abre} a ${HORARIO.finde.cierra}`],
            ['Entre reservas', `${REGLAS.margenEntreReservasMin} minutos para preparar el estudio`],
            ['Antelación', `${REGLAS.antelacionMinimaHoras} horas en la web (miembros: ${PLAN_COMUN.antelacionH} horas)`],
            ['Mientras paga', `La hora se guarda ${REGLAS.minutosRetencionPago} minutos`],
            ['Horas aparte', `Miembros, el mismo día: ${sinIva(PLAN_HORA_EXTRA_CENT.laborable).replace(' €', '')} €/h + IVA (finde ${sinIva(PLAN_HORA_EXTRA_CENT.finde).replace(' €', '')} €/h + IVA). Con antelación, el precio de la web`],
          ]} />
          <p className="adm-ajustes__pie"><Icono nombre="info" />Para cambiar precios u horarios hay que tocar el programa (lib/reservas/config.js): pídelo y se cambia en un momento.</p>
        </div>
      </Tarjeta>

      <Tarjeta id="planes" titulo="Planes" nota="Los de la web (/planmensual). A quien ya es miembro, sus condiciones se le cambian en su ficha.">
        <ul className="adm-ajustes__lista">
          {Object.entries(PLANES).map(([id, p]) => (
            <li key={id}>
              <span><b>{p.nombre} · {textoDuracion(p.horasPeriodo)} al mes</b><small>{textoSesiones(p)} · {franja(p)}</small></span>
              <span className="ui-num">{euro(p.cuotaCent)}/mes</span>
            </li>
          ))}
        </ul>
        <Datos filas={[
          ['Permanencia', `${PLAN_COMUN.permanenciaMeses} meses`],
          ['Fianza', `${euro(PLAN_COMUN.fianzaCent)} por Bizum o transferencia, ${FIANZA_PLAZO_DIAS} días desde la firma; hasta que llega no puede reservar`],
          ['Cancelar', `Con menos de ${PLAN_COMUN.avisoCancelacionH} horas, la sesión cuenta como usada`],
          ['Si no paga', 'No puede usar el estudio hasta pagar; si al final no paga, pierde la fianza'],
        ]} />
      </Tarjeta>
      </div>
    </Panel>
  )
}
