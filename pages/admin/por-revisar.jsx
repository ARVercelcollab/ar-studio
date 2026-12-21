// Por revisar: todo lo que pide atención hoy, agrupado (como «Por revisar» de la gestión de AR Academy).
// Cada grupo lleva su número, su importe y un botón «Arreglarlo en…» a la pantalla donde se resuelve.
// Junta lo que antes estaba repartido por el Inicio, Miembros y Movimientos. Con todo en orden: «Nada por revisar».
import Panel from '../../components/admin/Panel'
import { Tarjeta, Vacio, Boton, ocultoEnCookie } from '../../components/admin/ui'
import ResumenRevisar from '../../components/admin/revisar/ResumenRevisar'
import GrupoRevisar from '../../components/admin/revisar/GrupoRevisar'
import { redirigirSiNoAdmin } from '../../lib/admin/auth'
import { datosPorRevisar } from '../../lib/admin/por-revisar'

export default function PorRevisar({ d, oculto }) {
  return (
    <Panel
      titulo="Por revisar"
      sub="Lo que hay que mirar, agrupado. Cada grupo te lleva a donde se arregla."
      ocultoInicial={oculto}
      clase="rev"
      acciones={<Boton variante="secundario" href="/admin" icono="casa">Ir al Inicio</Boton>}
    >
      {d.total === 0 ? (
        <Tarjeta className="rev-vacio">
          <Vacio icono="ok" tono="bien" texto="Nada por revisar. Todo en orden.">
            <p className="rev-vacio__nota">Aquí aparecerá lo que haya que cobrar, firmar o apuntar.</p>
          </Vacio>
        </Tarjeta>
      ) : (
        <>
          <ResumenRevisar d={d} />
          <div className="rev-rejilla">
            {d.grupos.map((g) => <GrupoRevisar key={g.id} g={g} />)}
          </div>
          <p className="rev-pie">Se calcula con lo que hay ahora mismo en el panel: al arreglar algo, desaparece solo.</p>
        </>
      )}
    </Panel>
  )
}

export async function getServerSideProps(ctx) {
  const redir = await redirigirSiNoAdmin(ctx)
  if (redir) return redir
  ctx.res.setHeader('Cache-Control', 'no-store')
  const d = await datosPorRevisar({ ahora: new Date() })
  return { props: JSON.parse(JSON.stringify({ d, oculto: ocultoEnCookie(ctx.req) })) }
}
