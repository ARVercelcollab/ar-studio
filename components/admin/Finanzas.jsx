// Piezas compartidas del dinero: selector de mes, acciones con mensaje y formularios de gasto, ingreso y gasto fijo
// (los usan Movimientos, Añadir y Ajustes → Gastos fijos)
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useMemo, useState } from 'react'
import { Boton, Conmutador, Etiqueta, GrupoCampos, CampoForm, Casilla, NotaForm, MensajeForm, Formulario, OpcionesForm, AccionesForm, conImportes } from './ui'
import { pedirJson } from '../../lib/reservas/navegador'
import { euros, leerImporte, desgloseGasto, textoMes, sumarMesesMes, costeGasto } from '../../lib/finanzas/calculos'
import { GRUPOS, TIPOS_FACTURA, TIPOS_FACTURA_CORTO, RETENCIONES, METODOS_GASTO, METODOS_INGRESO, TIPOS_INGRESO, CADA_MESES } from '../../lib/finanzas/config'
import { desglose } from '../../lib/facturas/iva'

export function SelectorMes({ valor, onCambio, desde, hasta, extra = [] }) {
  const meses = []
  for (let m = hasta; m >= desde; m = sumarMesesMes(m, -1)) meses.push(m)
  return (
    <select value={valor} onChange={(e) => onCambio(e.target.value)}>
      {extra.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      {meses.map((m) => <option key={m} value={m}>{textoMes(m)}</option>)}
    </select>
  )
}

export function useAccion() {
  const router = useRouter()
  const [estado, setEstado] = useState({ enviando: false, mensaje: null, error: false })
  async function ejecutar(url, datos, { despues, recargar = true } = {}) {
    setEstado({ enviando: true, mensaje: null, error: false })
    try {
      const r = await pedirJson(url, { method: 'POST', body: datos })
      if (despues) {
        await despues(r)
        setEstado({ enviando: false, mensaje: null, error: false })
        return r
      }
      setEstado({ enviando: false, mensaje: r?.mensaje || 'Hecho.', error: false })
      if (recargar) router.replace(router.asPath, undefined, { scroll: false })
      return r
    } catch (e) {
      setEstado({ enviando: false, mensaje: e.message, error: true })
      return null
    }
  }
  return [estado, ejecutar]
}

export function Mensaje({ estado }) {
  if (!estado.mensaje) return null
  return <MensajeForm error={estado.error}>{estado.mensaje}</MensajeForm>
}

const ivaTexto = (v) => (v === 'mano' ? 'IVA a mano' : `IVA ${v} %`)

// ---------- Formulario de gasto (alta y edición) ----------

export function FormularioGasto({ datos, hoy, inicial = null, gasto = null, fijo = null, volver = '/admin/movimientos', categoriaInicial = null }) {
  const router = useRouter()
  const { categorias, ultimos, proveedores } = datos
  const porId = useMemo(() => Object.fromEntries(categorias.map((c) => [c.id, c])), [categorias])
  const vacio = (catId) => {
    const c = porId[catId]
    return {
      categoriaId: catId || '',
      importeEs: c && c.retencionPct > 0 ? 'base' : 'pagado',
      importe: '',
      fecha: hoy,
      concepto: '',
      proveedor: '',
      numFactura: '',
      tipoFactura: c?.tipoFactura || 'nif',
      ivaPct: c?.ivaPct ?? 21,
      iva: '',
      retencionPct: c?.retencionPct ?? 0,
      metodoPago: '',
      enlace: '',
      nota: '',
    }
  }
  const [f, setF] = useState(() => inicial || vacio(categoriaInicial))
  const [clave] = useState(() => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}-gasto`))
  const [claveActual, setClaveActual] = useState(clave)
  const [estado, setEstado] = useState({ enviando: false, error: null, ok: null })
  const poner = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const elegirCategoria = (id) => {
    const c = porId[id]
    setF((x) => ({ ...x, categoriaId: id, tipoFactura: c.tipoFactura, ivaPct: c.ivaPct ?? 21, retencionPct: c.retencionPct, importeEs: c.retencionPct > 0 ? 'base' : x.importeEs }))
  }
  const cat = porId[f.categoriaId]
  const ultimo = !gasto && f.categoriaId ? ultimos[f.categoriaId] : null
  const conIva = ['nif', 'ticket'].includes(f.tipoFactura)
  const imp = leerImporte(f.importe)
  const des = imp ? desgloseGasto({ importeCent: imp, importeEs: f.importeEs, tipoFactura: f.tipoFactura, ivaPct: conIva ? f.ivaPct : null, ivaCent: f.ivaPct === 'mano' ? leerImporte(f.iva) : null, retencionPct: Number(f.retencionPct) }) : null
  const linea = des?.ok
    ? `Base ${euros(des.baseCent, { decimales: true })} + IVA ${euros(des.ivaCent, { decimales: true })}${des.retencionCent ? ` − retención ${euros(des.retencionCent, { decimales: true })} = pagas al proveedor ${euros(des.totalCent, { decimales: true })}` : ` = ${euros(des.totalCent, { decimales: true })}`}${f.tipoFactura === 'ticket' ? ` · cuenta como gasto ${euros(costeGasto({ ...des, tipoFactura: 'ticket' }), { decimales: true })} (el IVA no se descuenta)` : ''}`
    : des ? des.texto : ''
  const resumenFactura = `${TIPOS_FACTURA_CORTO[f.tipoFactura]}${conIva ? ` · ${ivaTexto(f.ivaPct)}` : ''} · ${Number(f.retencionPct) ? `retención ${f.retencionPct} %` : 'sin retención'}`
  const comoLaUltima = () => {
    const u = ultimo
    setF((x) => ({
      ...x,
      importe: euros(x.importeEs === 'base' ? u.baseCent : u.totalCent, { decimales: true }).replace(' €', '').replace(/\./g, ''),
      concepto: u.concepto, proveedor: u.proveedor, tipoFactura: u.tipoFactura, ivaPct: u.ivaPct === 'mano' ? x.ivaPct : u.ivaPct,
      retencionPct: u.retencionPct, metodoPago: u.metodoPago || '',
    }))
  }

  async function guardar(otro = false) {
    setEstado({ enviando: true, error: null, ok: null })
    try {
      const cuerpo = { ...f, clave: claveActual, ivaPct: conIva ? f.ivaPct : null }
      const r = gasto
        ? await pedirJson(`/api/admin/finanzas/gastos/${gasto.id}`, { method: 'POST', body: { ...cuerpo, accion: 'editar', version: gasto.version } })
        : await pedirJson('/api/admin/finanzas/gastos/nuevo', { method: 'POST', body: cuerpo })
      if (otro) {
        setF({ ...vacio(null), fecha: f.fecha })
        setClaveActual(`${clave}-${Date.now()}`)
        setEstado({ enviando: false, error: null, ok: `Añadido: ${r.concepto} · ${euros(r.totalCent, { decimales: true })}` })
        return
      }
      const destino = volver.startsWith('/admin') ? volver : '/admin/movimientos'
      router.push(`${destino}${destino.includes('?') ? '&' : '?'}ok=${gasto ? 'cambiado' : 'gasto'}:${r.id}`)
    } catch (e) {
      setEstado({ enviando: false, error: e.message, ok: null })
    }
  }

  return (
    <Formulario tarjeta onSubmit={(e) => { e.preventDefault(); guardar(false) }}>
      <GrupoCampos
        titulo="¿Qué es?"
        nota={fijo
          ? <>Este cambio es solo para {textoMes(gasto.mes.slice(0, 7))}. Para cambiarlo todos los meses, ve a <Link href="/admin/ajustes/fijos" className="ui-form__enlace">Gastos fijos</Link>.</>
          : 'No apuntes aquí el IVA ni el IRPF que pagáis a Hacienda, ni la cuota de autónomos: no son gastos del estudio.'}
      >
        <div className="ui-form__ancho">
          {fijo ? (
            <p><Etiqueta tono="marron">{cat?.nombre}</Etiqueta></p>
          ) : (
            ['variable', 'material', 'fijo'].map((g) => {
              const cs = categorias.filter((c) => c.grupo === g && (c.activa || c.id === Number(f.categoriaId)))
              if (!cs.length) return null
              const nombreGrupo = GRUPOS.find((x) => x[0] === g)[1]
              return (
                <div key={g} className="ui-form__bloque">
                  <h4 className="ui-form__subtitulo">{nombreGrupo}</h4>
                  <OpcionesForm etiqueta={nombreGrupo} opciones={cs.map((c) => ({ valor: c.id, texto: c.nombre }))} valor={Number(f.categoriaId)} onCambio={elegirCategoria} />
                </div>
              )
            })
          )}
        </div>
        {cat?.ayuda && <NotaForm ancho>{cat.ayuda}</NotaForm>}
      </GrupoCampos>

      <GrupoCampos titulo="¿Cuánto?">
        <div className="ui-form__ancho">
          <Conmutador etiqueta={'Importe'} opciones={([['pagado', 'Lo que has pagado'], ['base', 'Sin IVA (base)']]).map(([valor, texto]) => ({ valor, texto }))} valor={f.importeEs} onCambio={(v) => poner('importeEs', v)} />
        </div>
        <CampoForm ancho etiqueta={f.importeEs === 'base' ? 'Importe sin IVA (€)' : 'Importe pagado (€)'}>
          <input className="ui-form__importe" inputMode="decimal" placeholder="0,00" value={f.importe} onChange={(e) => poner('importe', e.target.value)} required />
        </CampoForm>
        {ultimo && <p className="ui-form__ancho"><Boton variante="secundario" tam="peq" onClick={comoLaUltima}>Como la última vez: <span className="ui-imp">{euros(ultimo.totalCent, { decimales: true })}</span></Boton></p>}
        <NotaForm ancho aviso={Boolean(des && !des.ok)} aria-live="polite">{conImportes(linea)}</NotaForm>
        <CampoForm etiqueta="Fecha de la factura (o del cargo)">
          <input type="date" value={f.fecha} max={fijo ? undefined : hoy} onChange={(e) => poner('fecha', e.target.value)} required />
        </CampoForm>
        {!fijo && (
          <p className="ui-form__atajos">
            <Boton variante="secundario" tam="peq" onClick={() => poner('fecha', hoy)}>Hoy</Boton>
            <Boton variante="secundario" tam="peq" onClick={() => {
              const d = new Date(`${hoy}T12:00:00Z`)
              d.setUTCDate(d.getUTCDate() - 1)
              poner('fecha', d.toISOString().slice(0, 10))
            }}>Ayer</Boton>
          </p>
        )}
        <CampoForm ancho etiqueta="Concepto (opcional)"><input value={f.concepto} placeholder={cat?.nombre || ''} onChange={(e) => poner('concepto', e.target.value)} /></CampoForm>
      </GrupoCampos>

      <details className="ui-form__desplegable">
        <summary>Factura, IVA y proveedor: {resumenFactura} · cambiar</summary>
        <GrupoCampos>
          <CampoForm ancho grupo etiqueta="¿Cómo es la factura?" ayuda="Los recibos de la luz, el agua o internet son facturas: si llevan el NIF de la titular, elige la primera.">
            <div className="ui-form__radios">
              {TIPOS_FACTURA.map(([id, t]) => (
                <Casilla key={id} type="radio" name="tipoFactura" checked={f.tipoFactura === id} onChange={() => poner('tipoFactura', id)}>{t}</Casilla>
              ))}
            </div>
          </CampoForm>
          {conIva && (
            <CampoForm ancho grupo etiqueta="IVA de la factura">
              <Conmutador etiqueta={'IVA'} opciones={([[21, '21 %'], [10, '10 %'], [4, '4 %'], ['mano', 'A mano']]).map(([valor, texto]) => ({ valor, texto }))} valor={f.ivaPct} onCambio={(v) => poner('ivaPct', v)} />
              {f.ivaPct === 'mano' && <CampoForm etiqueta="IVA en euros (el total que pone la factura)"><input inputMode="decimal" value={f.iva} onChange={(e) => poner('iva', e.target.value)} /></CampoForm>}
            </CampoForm>
          )}
          <CampoForm ancho grupo etiqueta="Retención de IRPF" ayuda="Solo si la factura pone «Retención IRPF». Lo retenido no se paga al proveedor: lo ingresa la gestoría a Hacienda (alquiler: modelo 115; profesionales: modelo 111).">
            <Conmutador etiqueta={'Retención'} opciones={(RETENCIONES.map(([p, t]) => [p, t])).map(([valor, texto]) => ({ valor, texto }))} valor={Number(f.retencionPct)} onCambio={(v) => poner('retencionPct', v)} />
          </CampoForm>
          <CampoForm etiqueta="Proveedor">
            <input list="proveedores" value={f.proveedor} onChange={(e) => poner('proveedor', e.target.value)} />
          </CampoForm>
          <CampoForm etiqueta="N.º de factura"><input value={f.numFactura} onChange={(e) => poner('numFactura', e.target.value)} /></CampoForm>
          <CampoForm etiqueta="Cómo se pagó">
            <select value={f.metodoPago} onChange={(e) => poner('metodoPago', e.target.value)}>
              <option value="">Sin indicar</option>
              {METODOS_GASTO.map(([id, t]) => <option key={id} value={id}>{t}</option>)}
            </select>
          </CampoForm>
          <CampoForm etiqueta="Enlace a la factura (Drive)"><input value={f.enlace} placeholder="https://drive.google.com/…" onChange={(e) => poner('enlace', e.target.value)} /></CampoForm>
          <CampoForm ancho etiqueta="Nota"><textarea value={f.nota} onChange={(e) => poner('nota', e.target.value)} /></CampoForm>
        </GrupoCampos>
        <datalist id="proveedores">{proveedores.map((p) => <option key={p} value={p} />)}</datalist>
      </details>

      <MensajeForm>{estado.ok}</MensajeForm>
      <MensajeForm error>{estado.error}</MensajeForm>
      <AccionesForm llenas>
        <Boton type="submit" disabled={estado.enviando || !f.categoriaId}>{estado.enviando ? 'Guardando…' : 'Guardar gasto'}</Boton>
        {!gasto && <Boton variante="secundario" disabled={estado.enviando || !f.categoriaId} onClick={() => guardar(true)}>Guardar y añadir otro</Boton>}
      </AccionesForm>
    </Formulario>
  )
}

// ---------- Formulario de otro ingreso ----------

export function FormularioIngreso({ hoy, reservas, inicial = null, ingreso = null, reservaInicial = null, sentidoInicial = 'cobro', volver = null }) {
  const router = useRouter()
  const [f, setF] = useState(() => inicial || {
    tipo: 'extras', sentido: sentidoInicial, fecha: hoy, concepto: '', importe: '', ivaPct: 21, iva: '', reservaId: reservaInicial ? String(reservaInicial) : '',
    facturaRef: '', clienteNombre: '', clienteNif: '', metodoPago: '', enlace: '', nota: '',
  })
  const [clave] = useState(() => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}-ingreso`))
  const [estado, setEstado] = useState({ enviando: false, error: null })
  const poner = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const imp = leerImporte(f.importe)
  const d = imp ? (f.ivaPct === 'mano' ? { baseCent: imp - (leerImporte(f.iva) || 0), ivaCent: leerImporte(f.iva) || 0 } : desglose(imp, Number(f.ivaPct))) : null
  const ejemplo = { extras: 'Fondo blanco 3 m', factura_manual: 'Horas extra · empresa X', otro: 'Colaboración con…' }[f.tipo]
  async function guardar(e) {
    e.preventDefault()
    setEstado({ enviando: true, error: null })
    try {
      const r = ingreso
        ? await pedirJson(`/api/admin/finanzas/ingresos/${ingreso.id}`, { method: 'POST', body: { ...f, accion: 'editar', version: ingreso.version } })
        : await pedirJson('/api/admin/finanzas/ingresos/nuevo', { method: 'POST', body: { ...f, clave } })
      const destino = volver && volver.startsWith('/admin') ? volver : `/admin/movimientos?p=${String(f.fecha || hoy).slice(0, 7)}`
      router.push(`${destino}${destino.includes('?') ? '&' : '?'}ok=${ingreso ? 'ingreso_guardado' : 'ingreso'}:${r.id}`)
    } catch (err) {
      setEstado({ enviando: false, error: err.message })
    }
  }
  return (
    <Formulario tarjeta onSubmit={guardar}>
      <GrupoCampos titulo="¿Qué es?">
        <OpcionesForm className="ui-form__ancho" columnas={3} etiqueta="Tipo de ingreso" opciones={TIPOS_INGRESO.map(([id, t]) => ({ valor: id, texto: t }))} valor={f.tipo} onCambio={(v) => poner('tipo', v)} />
        <NotaForm ancho>
          {f.sentido === 'devolucion'
            ? 'Para dinero devuelto que no se puede apuntar en el panel, por ejemplo unas horas aparte pagadas de una sesión cancelada por la baja, o un pago que llegó después de cancelar. Elige la reserva.'
            : f.tipo === 'extras' ? 'Lo que se cobra el mismo día aparte de lo pagado al reservar: los metros de fondo de más (20 € + IVA por metro), normalmente por Bizum. El equipo va incluido.'
              : f.tipo === 'factura_manual' ? 'Facturas hechas fuera del panel. Si es de una reserva o de unas horas aparte que ya están en el panel como pagadas, no la apuntes: ya cuenta.' : 'Cualquier otro ingreso que no pase por el panel.'}
        </NotaForm>
        <div className="ui-form__ancho"><Conmutador etiqueta={'Cobro o devolución'} opciones={([['cobro', 'Cobro'], ['devolucion', 'Devolución']]).map(([valor, texto]) => ({ valor, texto }))} valor={f.sentido} onCambio={(v) => poner('sentido', v)} /></div>
        <CampoForm ancho etiqueta="Concepto"><input required value={f.concepto} placeholder={ejemplo} onChange={(e) => poner('concepto', e.target.value)} /></CampoForm>
      </GrupoCampos>
      <GrupoCampos titulo="¿Cuánto y cuándo?">
        <CampoForm etiqueta="Importe (con IVA, €)"><input className="ui-form__importe" inputMode="decimal" required placeholder="0,00" value={f.importe} onChange={(e) => poner('importe', e.target.value)} /></CampoForm>
        <CampoForm etiqueta={f.sentido === 'devolucion' ? 'Fecha de la devolución' : 'Fecha'}><input type="date" max={hoy} required value={f.fecha} onChange={(e) => poner('fecha', e.target.value)} /></CampoForm>
        <CampoForm ancho grupo etiqueta="IVA" ayuda={d ? <span aria-live="polite">Base <span className="ui-imp">{euros(d.baseCent, { decimales: true })}</span> · IVA <span className="ui-imp">{euros(d.ivaCent, { decimales: true })}</span></span> : null}>
          <Conmutador etiqueta={'IVA'} opciones={([[21, '21 %'], [10, '10 %'], [4, '4 %'], [0, 'Sin IVA'], ['mano', 'A mano']]).map(([valor, texto]) => ({ valor, texto }))} valor={f.ivaPct} onCambio={(v) => poner('ivaPct', v)} />
          {f.ivaPct === 'mano' && <CampoForm etiqueta="IVA en euros"><input inputMode="decimal" value={f.iva} onChange={(e) => poner('iva', e.target.value)} /></CampoForm>}
        </CampoForm>
      </GrupoCampos>
      <GrupoCampos titulo="Reserva, factura y cobro">
        <CampoForm ancho etiqueta="¿De qué reserva? (opcional)">
          <select value={f.reservaId} onChange={(e) => poner('reservaId', e.target.value)}>
            <option value="">Ninguna</option>
            {reservas.map((r) => <option key={r.id} value={r.id}>{r.texto}</option>)}
          </select>
        </CampoForm>
        <CampoForm etiqueta={<>N.º de factura{f.tipo === 'factura_manual' && f.sentido === 'cobro' ? '' : ' (opcional)'}</>}><input value={f.facturaRef} placeholder="AR-M-2026-002" onChange={(e) => poner('facturaRef', e.target.value)} /></CampoForm>
        <CampoForm etiqueta="Cómo se cobró">
          <select value={f.metodoPago} onChange={(e) => poner('metodoPago', e.target.value)}>
            <option value="">Sin indicar</option>
            {METODOS_INGRESO.map(([id, t]) => <option key={id} value={id}>{t}</option>)}
          </select>
        </CampoForm>
        {f.tipo === 'factura_manual' && (
          <>
            <CampoForm etiqueta="Cliente"><input value={f.clienteNombre} onChange={(e) => poner('clienteNombre', e.target.value)} /></CampoForm>
            <CampoForm etiqueta="NIF"><input value={f.clienteNif} onChange={(e) => poner('clienteNif', e.target.value)} /></CampoForm>
          </>
        )}
        <CampoForm etiqueta="Enlace (opcional)"><input value={f.enlace} placeholder="https://…" onChange={(e) => poner('enlace', e.target.value)} /></CampoForm>
        <CampoForm ancho etiqueta="Nota"><textarea value={f.nota} onChange={(e) => poner('nota', e.target.value)} /></CampoForm>
      </GrupoCampos>
      <MensajeForm error>{estado.error}</MensajeForm>
      <AccionesForm llenas>
        <Boton type="submit" disabled={estado.enviando}>{estado.enviando ? 'Guardando…' : ingreso ? 'Guardar cambios' : 'Guardar ingreso'}</Boton>
      </AccionesForm>
    </Formulario>
  )
}

// ---------- Formulario de gasto fijo ----------

export function FormularioFijo({ categorias, hoy, onHecho }) {
  const mesHoy = hoy.slice(0, 7)
  const [f, setF] = useState(() => {
    const c = categorias.find((x) => x.grupo === 'fijo' && x.activa) || categorias[0]
    return {
      concepto: '', categoriaId: c?.id || '', importeEs: c?.retencionPct > 0 ? 'base' : 'pagado', importe: '', cadaMeses: 1, dia: 1, desdeMes: mesHoy,
      tipoFactura: c?.tipoFactura || 'nif', ivaPct: c?.ivaPct ?? 21, retencionPct: c?.retencionPct ?? 0, metodoPago: 'domiciliacion', proveedor: '', nota: '',
    }
  })
  const [estado, ejecutar] = useAccion()
  const poner = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const porId = Object.fromEntries(categorias.map((c) => [c.id, c]))
  const elegirCategoria = (id) => {
    const c = porId[id]
    setF((x) => ({ ...x, categoriaId: id, tipoFactura: c.tipoFactura, ivaPct: c.ivaPct ?? 21, retencionPct: c.retencionPct, importeEs: c.retencionPct > 0 ? 'base' : x.importeEs, concepto: x.concepto || c.nombre }))
  }
  const conIva = ['nif', 'ticket'].includes(f.tipoFactura)
  const imp = leerImporte(f.importe)
  const des = imp ? desgloseGasto({ importeCent: imp, importeEs: f.importeEs, tipoFactura: f.tipoFactura, ivaPct: conIva ? f.ivaPct : null, retencionPct: Number(f.retencionPct) }) : null
  return (
    <Formulario como="div">
      <GrupoCampos titulo="El gasto">
        <CampoForm etiqueta="Qué es"><input value={f.concepto} placeholder="Alquiler del local" onChange={(e) => poner('concepto', e.target.value)} /></CampoForm>
        <CampoForm etiqueta="Categoría">
          <select value={f.categoriaId} onChange={(e) => elegirCategoria(Number(e.target.value))}>
            {['fijo', 'variable', 'material'].map((g) => (
              <optgroup key={g} label={GRUPOS.find((x) => x[0] === g)[1]}>
                {categorias.filter((c) => c.grupo === g && c.activa).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </optgroup>
            ))}
          </select>
        </CampoForm>
        <CampoForm etiqueta="Proveedor"><input value={f.proveedor} onChange={(e) => poner('proveedor', e.target.value)} /></CampoForm>
        <CampoForm etiqueta="Nota"><input value={f.nota} onChange={(e) => poner('nota', e.target.value)} /></CampoForm>
      </GrupoCampos>
      <GrupoCampos titulo="¿Cuánto?">
        <div className="ui-form__ancho">
          <Conmutador etiqueta={'Importe'} opciones={([['pagado', 'Lo que has pagado'], ['base', 'Sin IVA (base)']]).map(([valor, texto]) => ({ valor, texto }))} valor={f.importeEs} onCambio={(v) => poner('importeEs', v)} />
        </div>
        <CampoForm
          etiqueta="Importe (€)"
          ayuda={des?.ok ? conImportes(`Base ${euros(des.baseCent, { decimales: true })} + IVA ${euros(des.ivaCent, { decimales: true })}${des.retencionCent ? ` − retención ${euros(des.retencionCent, { decimales: true })}` : ''} = ${euros(des.totalCent, { decimales: true })}`) : des?.texto || null}
        >
          <input className="ui-form__importe" inputMode="decimal" placeholder="0,00" value={f.importe} onChange={(e) => poner('importe', e.target.value)} />
        </CampoForm>
        <div />
        <CampoForm etiqueta="Cómo es la factura">
          <select value={f.tipoFactura} onChange={(e) => poner('tipoFactura', e.target.value)}>{TIPOS_FACTURA.map(([id]) => <option key={id} value={id}>{TIPOS_FACTURA_CORTO[id]}</option>)}</select>
        </CampoForm>
        {conIva ? (
          <CampoForm etiqueta="IVA">
            <select value={f.ivaPct} onChange={(e) => poner('ivaPct', Number(e.target.value))}>{[21, 10, 4].map((p) => <option key={p} value={p}>{p} %</option>)}</select>
          </CampoForm>
        ) : <div />}
        <CampoForm etiqueta="Retención">
          <select value={f.retencionPct} onChange={(e) => poner('retencionPct', Number(e.target.value))}>{RETENCIONES.map(([p, t]) => <option key={p} value={p}>{t}</option>)}</select>
        </CampoForm>
        <CampoForm etiqueta="Cómo se paga">
          <select value={f.metodoPago} onChange={(e) => poner('metodoPago', e.target.value)}>{METODOS_GASTO.map(([id, t]) => <option key={id} value={id}>{t}</option>)}</select>
        </CampoForm>
        <NotaForm ancho>Si el IVA cambia cada mes (por ejemplo la luz), apúntalo como gasto variable cuando llegue la factura.</NotaForm>
      </GrupoCampos>
      <GrupoCampos titulo="¿Cuándo?">
        <CampoForm etiqueta="Se paga">
          <select value={f.cadaMeses} onChange={(e) => poner('cadaMeses', Number(e.target.value))}>{CADA_MESES.map(([n, t]) => <option key={n} value={n}>{t}</option>)}</select>
        </CampoForm>
        <CampoForm etiqueta="Día del cargo" ayuda="Si el mes tiene menos días, el último."><input type="number" min="1" max="31" value={f.dia} onChange={(e) => poner('dia', e.target.value)} /></CampoForm>
        <CampoForm etiqueta="Desde" ayuda="Si eliges un mes pasado, se apuntan también los meses de atrás.">
          <SelectorMes valor={f.desdeMes} onCambio={(v) => poner('desdeMes', v)} desde={sumarMesesMes(mesHoy, -24)} hasta={sumarMesesMes(mesHoy, 12)} />
        </CampoForm>
      </GrupoCampos>
      <Mensaje estado={estado} />
      <AccionesForm>
        <Boton disabled={estado.enviando} onClick={() => ejecutar('/api/admin/finanzas/fijos/nuevo', f, { despues: onHecho })}>Guardar gasto fijo</Boton>
      </AccionesForm>
    </Formulario>
  )
}

export { euros }
