// Cambiar un gasto (o el mes de un gasto fijo)
import Link from 'next/link'
import { useRouter } from 'next/router'
import { Boton, Tarjeta, Aviso, AccionesForm, confirmar } from '../../../../components/admin/ui'
import Panel from '../../../../components/admin/Panel'
import { FormularioGasto, useAccion, Mensaje } from '../../../../components/admin/Finanzas'
import { redirigirSiNoAdmin } from '../../../../lib/admin/auth'
import { fichaGasto, datosFormularioGasto, listarCategorias } from '../../../../lib/finanzas/servicio'
import { textoMes, euros } from '../../../../lib/finanzas/calculos'
import { fechaMadrid } from '../../../../lib/reservas/tiempo'

const aTexto = (cent) => (cent === null || cent === undefined ? '' : (cent / 100).toFixed(2).replace('.', ','))

export default function FichaGasto({ ficha, datos, hoy }) {
  const router = useRouter()
  const g = ficha.gasto
  const [estado, ejecutar] = useAccion()
  const url = `/api/admin/finanzas/gastos/${g.id}`
  const volver = `/admin/movimientos?p=${(g.mes || g.fecha).slice(0, 7)}`
  const inicial = {
    categoriaId: g.categoriaId, importeEs: 'pagado', importe: aTexto(g.totalCent), fecha: g.fecha, concepto: g.concepto, proveedor: g.proveedor,
    numFactura: g.numFactura, tipoFactura: g.tipoFactura, ivaPct: g.ivaPct ?? (['nif', 'ticket'].includes(g.tipoFactura) ? 'mano' : 21),
    iva: g.ivaPct ? '' : aTexto(g.ivaCent), retencionPct: g.retencionPct, metodoPago: g.metodoPago || '', enlace: g.enlace || '', nota: g.nota,
  }
  const titulo = g.fijoId ? `${g.concepto} · ${textoMes(g.mes.slice(0, 7))} (gasto fijo)` : 'Cambiar gasto'
  return (
    <Panel titulo={titulo} acciones={<Boton variante="secundario" href={volver} icono="izq">Movimientos</Boton>}>
      {ficha.trimestrePasado && <Aviso tono="aviso">Es de un trimestre ya pasado: si la gestoría ya lo presentó, avisadla del cambio.</Aviso>}
      {ficha.esComisionCalendly ? (
        <Tarjeta>
          <p>Son las comisiones de Stripe de {textoMes(g.calendlyMes.slice(0, 7))} (<span className="ui-imp">{euros(g.totalCent, { decimales: true })}</span>): se cambian en <Link href={`/admin/ajustes/calendly?mes=${g.calendlyMes.slice(0, 7)}`} className="ui-form__enlace">lo de Calendly de ese mes</Link>.</p>
        </Tarjeta>
      ) : g.estado === 'anulado' ? (
        <Tarjeta>
          <p>Este mes no se paga.</p>
          <Mensaje estado={estado} />
          <AccionesForm><Boton disabled={estado.enviando} onClick={() => ejecutar(url, { accion: 'recuperar_mes', version: g.version })}>Volver a contarlo</Boton></AccionesForm>
        </Tarjeta>
      ) : (
        <>
          <FormularioGasto key={`${g.id}-${g.version}`} datos={datos} hoy={hoy} inicial={inicial} gasto={g} fijo={ficha.fijo} volver={volver} />
          <Tarjeta titulo={g.fijoId ? 'Solo este mes' : 'Borrar'} nota={g.fijoId ? 'El gasto fijo sigue igual los demás meses.' : 'Deja de contar en las cuentas. No se puede deshacer.'}>
            <Mensaje estado={estado} />
            <AccionesForm>
              {g.fijoId ? (
                <>
                  <Boton variante="secundario" disabled={estado.enviando} onClick={() => ejecutar(url, { accion: 'anular_mes', version: g.version })}>Este mes no se paga</Boton>
                  {g.editado && <Boton variante="secundario" disabled={estado.enviando} onClick={() => ejecutar(url, { accion: 'como_el_fijo', version: g.version })}>Volver al importe del gasto fijo</Boton>}
                </>
              ) : (
                <Boton variante="peligro" disabled={estado.enviando} onClick={async () => {
                  if (await confirmar('¿Borrar este gasto?', { boton: 'Borrar gasto', peligro: true })) ejecutar(url, { accion: 'borrar', version: g.version }, { despues: () => router.push(`${volver}&ok=borrado`) })
                }}>Borrar gasto</Boton>
              )}
            </AccionesForm>
          </Tarjeta>
        </>
      )}
    </Panel>
  )
}

export async function getServerSideProps(ctx) {
  const redir = await redirigirSiNoAdmin(ctx)
  if (redir) return redir
  ctx.res.setHeader('Cache-Control', 'no-store')
  if (!/^\d+$/.test(String(ctx.params.id))) return { notFound: true }
  const hoy = fechaMadrid(new Date())
  let ficha
  try {
    ficha = await fichaGasto(ctx.params.id, { hoy })
  } catch (e) {
    if (e.estadoHttp === 404) return { notFound: true }
    throw e
  }
  const datos = await datosFormularioGasto()
  // Si su categoría está oculta, se enseña igualmente para poder corregir el gasto
  if (!datos.categorias.some((c) => c.id === ficha.gasto.categoriaId)) {
    const todas = await listarCategorias({ todas: true })
    const c = todas.find((x) => x.id === ficha.gasto.categoriaId)
    if (c) datos.categorias = [...datos.categorias, c]
  }
  return { props: JSON.parse(JSON.stringify({ ficha, datos, hoy })) }
}
