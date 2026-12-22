// Categorías de los gastos: nombre, grupo, cómo suele ser la factura, IVA, retención y aviso si falta
import { useState } from 'react'
import { Boton, Tarjeta, GrupoCampos, CampoForm, NotaForm, AccionesForm } from '../../../components/admin/ui'
import Panel from '../../../components/admin/Panel'
import { useAccion, Mensaje } from '../../../components/admin/Finanzas'
import { redirigirSiNoAdmin } from '../../../lib/admin/auth'
import { listarCategorias } from '../../../lib/finanzas/servicio'
import { GRUPOS, TIPOS_FACTURA, TIPOS_FACTURA_CORTO, RETENCIONES } from '../../../lib/finanzas/config'

const AVISO = { 1: 'Cada mes', 2: 'Cada 2 meses', 3: 'Cada 3 meses' }

function Categorias({ categorias }) {
  const vacia = { nombre: '', grupo: 'variable', tipoFactura: 'nif', ivaPct: 21, retencionPct: 0, avisoCadaMeses: '' }
  const [nueva, setNueva] = useState(vacia)
  const [editando, setEditando] = useState(null)
  const [estado, ejecutar] = useAccion()
  const campos = (v, set) => (
    <>
      <CampoForm etiqueta="Nombre"><input value={v.nombre} onChange={(e) => set({ ...v, nombre: e.target.value })} /></CampoForm>
      <CampoForm etiqueta="Grupo"><select value={v.grupo} onChange={(e) => set({ ...v, grupo: e.target.value })}>{GRUPOS.map(([g, t]) => <option key={g} value={g}>{t}</option>)}</select></CampoForm>
      <CampoForm etiqueta="Cómo es la factura"><select value={v.tipoFactura} onChange={(e) => set({ ...v, tipoFactura: e.target.value })}>{TIPOS_FACTURA.map(([id]) => <option key={id} value={id}>{TIPOS_FACTURA_CORTO[id]}</option>)}</select></CampoForm>
      <CampoForm etiqueta="IVA"><select value={v.ivaPct ?? 21} onChange={(e) => set({ ...v, ivaPct: Number(e.target.value) })}>{[21, 10, 4].map((p) => <option key={p} value={p}>{p} %</option>)}</select></CampoForm>
      <CampoForm etiqueta="Retención"><select value={v.retencionPct} onChange={(e) => set({ ...v, retencionPct: Number(e.target.value) })}>{RETENCIONES.map(([p, t]) => <option key={p} value={p}>{t}</option>)}</select></CampoForm>
      <CampoForm etiqueta="Avisar si falta"><select value={v.avisoCadaMeses ?? ''} onChange={(e) => set({ ...v, avisoCadaMeses: e.target.value })}><option value="">No</option>{[1, 2, 3].map((n) => <option key={n} value={n}>{AVISO[n]}</option>)}</select></CampoForm>
    </>
  )
  return (
    <Tarjeta>
      <div className="ui-form__tabla-caja">
        <table className="ui-form__tabla mov-categorias">
          <thead><tr><th>Nombre</th><th>Grupo</th><th>Factura habitual</th><th>IVA</th><th>Retención</th><th>Avisar si falta</th><th /></tr></thead>
          <tbody>
            {categorias.map((c) => (editando?.id === c.id ? (
              <tr key={c.id}><td colSpan={7}><GrupoCampos>{campos(editando, setEditando)}</GrupoCampos>
                <NotaForm>Si cambias el grupo, sus gastos de antes también cambian de grupo.</NotaForm>
                <AccionesForm>
                  <Boton tam="peq" disabled={estado.enviando} onClick={async () => { if (await ejecutar('/api/admin/finanzas/categorias', { accion: 'editar', ...editando })) setEditando(null) }}>Guardar</Boton>
                  <Boton variante="secundario" tam="peq" onClick={() => setEditando(null)}>Cancelar</Boton>
                </AccionesForm></td></tr>
            ) : (
              <tr key={c.id} className={c.activa ? '' : 'is-apagado'}>
                <td className="mov-categorias__nombre">{c.nombre}</td><td data-t="Grupo">{GRUPOS.find((g) => g[0] === c.grupo)[1]}</td><td data-t="Factura">{TIPOS_FACTURA_CORTO[c.tipoFactura]}</td>
                <td data-t="IVA">{c.ivaPct ? `${c.ivaPct} %` : '—'}</td><td data-t="Retención">{c.retencionPct ? `${c.retencionPct} %` : 'No'}</td><td data-t="Avisar si falta">{AVISO[c.avisoCadaMeses] || 'No'}</td>
                <td className="mov-categorias__acciones">
                  <button type="button" className="ui-form__enlace" onClick={() => setEditando({ ...c, avisoCadaMeses: c.avisoCadaMeses ?? '' })}>Cambiar</button>{' · '}
                  <button type="button" className="ui-form__enlace" disabled={estado.enviando} onClick={() => ejecutar('/api/admin/finanzas/categorias', { accion: c.activa ? 'ocultar' : 'mostrar', id: c.id })}>{c.activa ? 'Ocultar' : 'Mostrar'}</button>
                </td>
              </tr>
            )))}
          </tbody>
        </table>
      </div>
      <NotaForm>Las ocultas no salen al apuntar, pero sí en los informes.</NotaForm>
      <GrupoCampos titulo="Añadir categoría" className="ui-form__aparte">{campos(nueva, setNueva)}</GrupoCampos>
      <Mensaje estado={estado} />
      <AccionesForm><Boton variante="secundario" disabled={estado.enviando} onClick={async () => { if (await ejecutar('/api/admin/finanzas/categorias', { accion: 'crear', ...nueva })) setNueva(vacia) }}>Añadir categoría</Boton></AccionesForm>
    </Tarjeta>
  )
}

export default function PaginaCategorias({ categorias }) {
  return (
    <Panel titulo="Categorías de gastos" sub="Cómo se agrupan los gastos en Movimientos y en Mes a mes." acciones={<Boton variante="secundario" href="/admin/movimientos" icono="izq">Movimientos</Boton>}>
      <Categorias categorias={categorias} />
    </Panel>
  )
}

export async function getServerSideProps(ctx) {
  const redir = await redirigirSiNoAdmin(ctx)
  if (redir) return redir
  ctx.res.setHeader('Cache-Control', 'no-store')
  return { props: JSON.parse(JSON.stringify({ categorias: await listarCategorias({ todas: true }) })) }
}
