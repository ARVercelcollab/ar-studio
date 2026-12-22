// Ajustes › Historial: quién hizo qué en el panel, sobre qué registro y cuándo. Lo más nuevo
// primero, con filtros por persona (o agente IA), tipo y fechas, y por páginas. Lo apunta solo
// lib/admin/api.js; lo que hacen los agentes IA sale de acciones_agente (lib/admin/historial.js).
// Los filtros van en la dirección (?quien=…&desde=…): sirven sin JavaScript y se pueden guardar.
import Link from 'next/link'
import Panel from '../../../components/admin/Panel'
import SubmenuAjustes from '../../../components/admin/ajustes/SubmenuAjustes'
import { Tarjeta, Boton, Etiqueta, Vacio, Icono, Tabla, BarraFiltros, Campo, Chips, Chip } from '../../../components/admin/ui'
import { redirigirSiNoAdmin } from '../../../lib/admin/auth'
import { listarHistorial, opcionesDeQuien, TIPOS } from '../../../lib/admin/historial'
import { fechaMadrid, horaMadrid, textoFechaCorta } from '../../../lib/reservas/tiempo'

// La dirección de una página con los filtros puestos
function enlacePagina(f, pagina) {
  const p = new URLSearchParams()
  if (f.quien) p.set('quien', f.quien)
  if (f.tipo) p.set('tipo', f.tipo)
  if (f.desde) p.set('desde', f.desde)
  if (f.hasta) p.set('hasta', f.hasta)
  if (pagina > 1) p.set('pagina', String(pagina))
  const t = p.toString()
  return `/admin/ajustes/historial${t ? `?${t}` : ''}`
}

export default function Historial({ lineas, total, pagina, paginas, filtros, quien, tipos }) {
  const hayFiltros = Boolean(filtros.quien || filtros.tipo || filtros.desde || filtros.hasta)
  const quitar = (campo) => enlacePagina({ ...filtros, [campo]: '' }, 1)
  const textoQuien = (quien.find((o) => o.valor === filtros.quien) || {}).texto
  const desde = (pagina - 1) * 30 + 1
  const hasta = desde + lineas.length - 1

  return (
    <Panel titulo="Historial" sub="Quién hizo qué en el panel, sobre qué y cuándo." clase="adm-historial">
      <SubmenuAjustes />
      <div className="adm-ajustes__pila">
      <Tarjeta titulo="Filtros">
        <form method="get" action="/admin/ajustes/historial" className="adm-historial__form">
          <BarraFiltros columnas={4}>
            <Campo etiqueta="Quién">
              <select name="quien" className="ui-control" defaultValue={filtros.quien}>
                <option value="">Todas las personas</option>
                {quien.map((o) => <option key={o.valor} value={o.valor}>{o.texto}</option>)}
              </select>
            </Campo>
            <Campo etiqueta="Sobre qué">
              <select name="tipo" className="ui-control" defaultValue={filtros.tipo}>
                <option value="">Todo</option>
                {tipos.map(([clave, texto]) => <option key={clave} value={clave}>{texto}</option>)}
              </select>
            </Campo>
            <Campo etiqueta="Desde">
              <input type="date" name="desde" className="ui-control" defaultValue={filtros.desde} />
            </Campo>
            <Campo etiqueta="Hasta">
              <input type="date" name="hasta" className="ui-control" defaultValue={filtros.hasta} />
            </Campo>
          </BarraFiltros>
          <div className="adm-historial__botones">
            <Boton type="submit" icono="buscar">Filtrar</Boton>
            {hayFiltros && <Boton variante="texto" href="/admin/ajustes/historial">Quitar los filtros</Boton>}
          </div>
        </form>
        {hayFiltros && (
          <Chips>
            {filtros.quien && <Link href={quitar('quien')} className="ui-chip">{textoQuien || filtros.quien}<Icono nombre="x" /></Link>}
            {filtros.tipo && <Link href={quitar('tipo')} className="ui-chip">{(tipos.find(([clave]) => clave === filtros.tipo) || [])[1]}<Icono nombre="x" /></Link>}
            {filtros.desde && <Link href={quitar('desde')} className="ui-chip">Desde {textoFechaCorta(filtros.desde, { anio: true })}<Icono nombre="x" /></Link>}
            {filtros.hasta && <Link href={quitar('hasta')} className="ui-chip">Hasta {textoFechaCorta(filtros.hasta, { anio: true })}<Icono nombre="x" /></Link>}
          </Chips>
        )}
      </Tarjeta>

      <Tarjeta titulo={total ? `${total} ${total === 1 ? 'cambio' : 'cambios'}` : 'Cambios'} nota="Lo más reciente, primero. Las horas son de Madrid.">
        {lineas.length === 0 ? (
          <Vacio texto={hayFiltros ? 'No hay cambios con esos filtros.' : 'Todavía no hay cambios apuntados. Aquí irá saliendo todo lo que se haga en el panel.'} compacto />
        ) : (
          <Tabla lista titulo="Historial de cambios" columnas={[{ texto: 'Cuándo' }, { texto: 'Quién' }, { texto: 'Qué' }, { texto: 'Sobre qué' }]}>
            {lineas.map((l) => (
              <tr key={l.clave}>
                <td className="m-fecha adm-historial__cuando">{l.dia}<span>{l.hora}</span></td>
                <td className="m-fila">
                  <b className="adm-historial__quien">{l.agente || l.persona || 'Estudio (contraseña compartida)'}</b>
                  {l.agente && <Etiqueta tono="marron">IA</Etiqueta>}
                  {l.agente && l.persona && <span className="adm-historial__sub">clave de {l.persona}</span>}
                </td>
                <td className="m-principal">
                  {l.resumen}
                  {l.deshecha && <Etiqueta tono="gris">Deshecho</Etiqueta>}
                </td>
                <td className="m-fila">
                  {l.enlace ? (
                    <Link href={l.enlace} className="adm-historial__enlace">{l.tipoTexto}{l.ref ? ` ${l.ref}` : ''}<Icono nombre="der" /></Link>
                  ) : (
                    <span>{l.tipoTexto}{l.ref ? ` ${l.ref}` : ''}</span>
                  )}
                </td>
              </tr>
            ))}
          </Tabla>
        )}
        {paginas > 1 && (
          <nav className="adm-historial__paginas" aria-label="Páginas del historial">
            {pagina > 1 ? <Boton variante="secundario" tam="peq" href={enlacePagina(filtros, pagina - 1)} icono="izq">Más nuevos</Boton> : <span />}
            <span>{desde}–{hasta} de {total}</span>
            {pagina < paginas ? <Boton variante="secundario" tam="peq" href={enlacePagina(filtros, pagina + 1)} iconoDerecha="der">Más antiguos</Boton> : <span />}
          </nav>
        )}
      </Tarjeta>
      </div>
    </Panel>
  )
}

export async function getServerSideProps(ctx) {
  const redir = await redirigirSiNoAdmin(ctx)
  if (redir) return redir
  ctx.res.setHeader('Cache-Control', 'no-store')
  const [h, op] = await Promise.all([listarHistorial(ctx.query), opcionesDeQuien()])
  const quien = [
    ...op.personas.map((p) => ({ valor: `p:${p.id}`, texto: p.nombre })),
    { valor: 'p:0', texto: 'Estudio (contraseña compartida)' },
    { valor: 'agentes', texto: 'Todos los agentes IA' },
    ...op.agentes.map((n) => ({ valor: `a:${n}`, texto: `Agente ${n}` })),
  ]
  return {
    props: {
      total: h.total,
      pagina: h.pagina,
      paginas: h.paginas,
      filtros: h.filtros,
      quien,
      tipos: Object.entries(TIPOS),
      lineas: h.lineas.map((l) => {
        const d = new Date(l.creadoEn)
        return {
          clave: l.clave, persona: l.persona, agente: l.agente, resumen: l.resumen, tipoTexto: l.tipoTexto, ref: l.ref, enlace: l.enlace, deshecha: l.deshecha,
          dia: textoFechaCorta(fechaMadrid(d), { anio: true }), hora: horaMadrid(d),
        }
      }),
    },
  }
}
