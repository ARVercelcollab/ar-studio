// Cambiar o borrar otro ingreso
import { useRouter } from 'next/router'
import { Boton, Tarjeta, AccionesForm, confirmar } from '../../../../components/admin/ui'
import Panel from '../../../../components/admin/Panel'
import { FormularioIngreso, useAccion, Mensaje } from '../../../../components/admin/Finanzas'
import { redirigirSiNoAdmin } from '../../../../lib/admin/auth'
import { fichaIngreso, reservasParaIngreso } from '../../../../lib/finanzas/servicio'
import { fechaMadrid } from '../../../../lib/reservas/tiempo'

const aTexto = (cent) => (cent / 100).toFixed(2).replace('.', ',')

export default function FichaIngreso({ ingreso, hoy, reservas }) {
  const router = useRouter()
  const [estado, ejecutar] = useAccion()
  const i = ingreso
  const inicial = {
    tipo: i.tipo, sentido: i.sentido, fecha: i.fecha, concepto: i.concepto, importe: aTexto(i.totalCent), ivaPct: i.ivaPct ?? 'mano', iva: i.ivaPct === null ? aTexto(i.ivaCent) : '',
    reservaId: i.reservaId ? String(i.reservaId) : '', facturaRef: i.facturaRef, clienteNombre: i.clienteNombre, clienteNif: i.clienteNif, metodoPago: i.metodoPago || '', enlace: i.enlace || '', nota: i.nota,
  }
  const lista = i.reservaId && !reservas.some((r) => r.id === i.reservaId) ? [{ id: i.reservaId, texto: i.reservaCodigo || `Reserva ${i.reservaId}` }, ...reservas] : reservas
  return (
    <Panel titulo="Cambiar ingreso" acciones={<Boton variante="secundario" href={`/admin/movimientos?p=${i.fecha.slice(0, 7)}`} icono="izq">Movimientos</Boton>}>
      <FormularioIngreso hoy={hoy} reservas={lista} inicial={inicial} ingreso={i} />
      <Tarjeta titulo="Borrar" nota="Deja de contar en las cuentas. No se puede deshacer.">
        <Mensaje estado={estado} />
        <AccionesForm>
          <Boton variante="peligro" disabled={estado.enviando} onClick={async () => {
            if (await confirmar('¿Borrar este ingreso?', { boton: 'Borrar ingreso', peligro: true })) ejecutar(`/api/admin/finanzas/ingresos/${i.id}`, { accion: 'borrar', version: i.version }, { despues: () => router.push(`/admin/movimientos?p=${i.fecha.slice(0, 7)}&ok=borrado`) })
          }}>Borrar ingreso</Boton>
        </AccionesForm>
      </Tarjeta>
    </Panel>
  )
}

export async function getServerSideProps(ctx) {
  const redir = await redirigirSiNoAdmin(ctx)
  if (redir) return redir
  ctx.res.setHeader('Cache-Control', 'no-store')
  const ingreso = await fichaIngreso(ctx.params.id)
  if (!ingreso) return { notFound: true }
  const hoy = fechaMadrid(new Date())
  return { props: JSON.parse(JSON.stringify({ ingreso, hoy, reservas: await reservasParaIngreso({ hoy }) })) }
}
