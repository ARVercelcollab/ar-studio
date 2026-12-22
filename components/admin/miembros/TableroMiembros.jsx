// Miembros · tablero: una columna por estado (cuota sin pagar → contrato por firmar → fianza → al día
// → baja), como el tablero de la plataforma. El estado sale de los datos, así que no se arrastra:
// cada tarjeta abre la ficha. Si alguien no ha pagado la cuota, esa columna va primero y en rojo.
import Link from 'next/link'
import { conImportes } from '../ui'
import { COLUMNAS, columnaDe, detalleTablero, alMes } from './estado'
import { textoDuracion } from '../../../lib/reservas/config'

const h = (x) => textoDuracion(x, { corto: true }).replace(/ h$/, '')
const iniciales = (n) => String(n || '').trim().split(/\s+/).slice(0, 2).map((p) => p.charAt(0).toUpperCase()).join('') || '·'

export default function TableroMiembros({ filas, hoy }) {
  const porColumna = Object.fromEntries(COLUMNAS.map(([c]) => [c, []]))
  for (const f of filas) porColumna[columnaDe(f)].push(f)
  // La de bajas solo sale si hay alguien dándose de baja; la de cuota sin pagar, primero si hay alguien
  const orden = porColumna.impago.length ? ['impago', ...COLUMNAS.map(([c]) => c).filter((c) => c !== 'impago')] : COLUMNAS.map(([c]) => c)
  const titulos = Object.fromEntries(COLUMNAS)
  const columnas = orden.filter((c) => c !== 'baja' || porColumna.baja.length)
  return (
    <>
      <div className="mb-tablero" style={{ '--columnas': columnas.length }}>
        {columnas.map((c) => {
          const alerta = c === 'impago' && porColumna[c].length > 0
          return (
            <section key={c} className={`mb-columna mb-columna--${c}${alerta ? ' es-alerta' : ''}`} aria-label={titulos[c]}>
              <h2 className="mb-columna__titulo">{c === 'baja' ? 'Bajas' : titulos[c]}<span className="mb-columna__n">{porColumna[c].length}</span></h2>
              {porColumna[c].length === 0 && <p className="mb-columna__vacia">Nadie</p>}
              {porColumna[c].map((f) => {
                const terminada = f.estado === 'finalizada'
                const usadas = Math.max(0, (f.horas || 0) - (f.restantes || 0))
                const pct = f.horas > 0 ? Math.min(100, Math.round((usadas * 100) / f.horas)) : 0
                return (
                  <Link key={f.id} href={`/admin/miembros/${f.id}`} className="mb-tarjeta">
                    <span className="mb-tarjeta__top">
                      <span className="adm-avatar mb-tarjeta__av" aria-hidden="true">{iniciales(f.nombre)}</span>
                      <span className="mb-tarjeta__quien">
                        <strong className="mb-tarjeta__nombre">{f.nombre}</strong>
                        <small className="mb-tarjeta__sub">{f.planNombre}</small>
                      </span>
                    </span>
                    <span className="mb-tarjeta__dato"><span>cuota</span><b className="ui-imp">{alMes(f)}</b></span>
                    {terminada ? (
                      <span className="mb-tarjeta__dato"><span>horas</span><b>terminada</b></span>
                    ) : (
                      <>
                        <span className="mb-tarjeta__dato"><span>horas este mes</span><b>{h(usadas)} de {h(f.horas)} h</b></span>
                        <span className="mb-tarjeta__barra" aria-hidden="true"><i style={{ width: `${pct}%` }} /></span>
                      </>
                    )}
                    <span className="mb-tarjeta__detalle">{conImportes(detalleTablero(f, c, hoy))}</span>
                  </Link>
                )
              })}
            </section>
          )
        })}
      </div>
      <p className="mb-tablero__nota">Cada miembro está en la columna que le toca según sus datos: pasa solo de una a otra al firmar el contrato, al llegar la fianza y al cobrarse la cuota. Toca una tarjeta para abrir su ficha.</p>
    </>
  )
}
