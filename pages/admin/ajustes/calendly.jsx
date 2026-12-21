// Ajustes › Calendly: lo cobrado por Calendly (Stripe) en un mes, copiado del informe de Stripe
import { useRouter } from 'next/router'
import { useState } from 'react'
import Panel from '../../../components/admin/Panel'
import SubmenuAjustes from '../../../components/admin/ajustes/SubmenuAjustes'
import ImportarCalendly from '../../../components/admin/ajustes/ImportarCalendly'
import { Tarjeta, Boton, Formulario, AccionesForm, GrupoCampos, CampoForm, Casilla, NotaForm, confirmar } from '../../../components/admin/ui'
import { useAccion, Mensaje } from '../../../components/admin/Finanzas'
import { redirigirSiNoAdmin } from '../../../lib/admin/auth'
import { calendlyDelMes, ajustesFinanzas } from '../../../lib/finanzas/servicio'
import { euros, leerImporte, textoMes, sumarMesesMes, mesDe } from '../../../lib/finanzas/calculos'
import { fechaMadrid } from '../../../lib/reservas/tiempo'

const aTexto = (cent) => (cent ? (cent / 100).toFixed(2).replace('.', ',') : '')

function FormularioCalendly({ k }) {
  const router = useRouter()
  const [f, setF] = useState({
    cobrado: aTexto(k.fila?.cobradoCent), devuelto: aTexto(k.fila?.devueltoCent), comision: aTexto(k.comisionCent),
    enlace: k.fila?.enlace || '', nota: k.fila?.nota || '', nada: Boolean(k.fila && !k.fila.cobradoCent && !k.fila.devueltoCent),
  })
  const [total, setTotal] = useState('')
  const [estado, ejecutar] = useAccion()
  const poner = (c, v) => setF((x) => ({ ...x, [c]: v }))
  const pistas = k.pistas
  const t = leerImporte(total)
  const resto = t ? t - pistas.totalPanelCent : null
  const nombre = textoMes(k.mes, { soloNombre: true })
  return (
    <Panel titulo="Calendly" sub={`Lo cobrado por Calendly (Stripe) en ${textoMes(k.mes)}. Aparece en Movimientos.`} clase="adm-ajustes"
      acciones={<Boton variante="secundario" href={`/admin/movimientos?p=${k.mes}`}>Ver en Movimientos</Boton>}>
      <SubmenuAjustes />
      <Tarjeta className="adm-ajustes__calendly">
        <Formulario como="div">
        <GrupoCampos titulo="Qué mes">
          <CampoForm etiqueta="Mes">
            <select value={k.mes} onChange={(e) => router.push(`/admin/ajustes/calendly?mes=${e.target.value}`)}>{k.meses.map((m) => <option key={m} value={m}>{textoMes(m)}</option>)}</select>
          </CampoForm>
          <Casilla ancho checked={f.nada} onChange={(e) => setF((x) => ({ ...x, nada: e.target.checked, ...(e.target.checked ? { cobrado: '', devuelto: '' } : {}) }))}>Ese mes no hubo cobros de Calendly (las comisiones de Stripe se apuntan igual)</Casilla>
        </GrupoCampos>
        <GrupoCampos titulo="Lo del informe de Stripe">
          <CampoForm ancho etiqueta="Reservas de Calendly cobradas ese mes (con IVA)" ayuda="Del informe del mes en la cuenta de Stripe del estudio, solo los cobros de reservas de Calendly (lo bruto, no lo que llegó al banco).">
            <input className="ui-form__importe" inputMode="decimal" disabled={f.nada} value={f.cobrado} onChange={(e) => poner('cobrado', e.target.value)} placeholder="0,00" />
          </CampoForm>
          <div className="ui-form__avisos ui-form__ancho">
            <strong>Lo que el panel ya sabe de Stripe en {nombre} (no lo sumes)</strong>
            <div>Cuotas de suscripción cobradas por Stripe: {pistas.cuotas.n} · <span className="ui-imp">{euros(pistas.cuotas.cent, { decimales: true })}</span></div>
            <div>Horas aparte cobradas por Stripe: {pistas.horasAparte.n}{pistas.horasAparte.n ? <> · <span className="ui-imp">{euros(pistas.horasAparte.cent, { decimales: true })}</span></> : ''}</div>
            <div>Fianzas cobradas por Stripe: {pistas.fianzas.n}{pistas.fianzas.n ? <> · <span className="ui-imp">{euros(pistas.fianzas.cent, { decimales: true })}</span></> : ''}</div>
            <div><b>Total que ya está en el panel: <span className="ui-imp">{euros(pistas.totalPanelCent, { decimales: true })}</span></b></div>
            {pistas.reservasAgenda > 0 && <div>Reservas de Calendly pasadas a la agenda con cobro en {nombre}: {pistas.reservasAgenda}</div>}
          </div>
          <details className="ui-form__ancho ui-form__desplegable">
            <summary>¿Solo tienes el total del informe? (opcional)</summary>
            <CampoForm etiqueta="Total cobrado en Stripe ese mes">
              <input inputMode="decimal" value={total} disabled={f.nada} onChange={(e) => {
                setTotal(e.target.value)
                const tt = leerImporte(e.target.value)
                if (tt && tt - pistas.totalPanelCent >= 0) poner('cobrado', aTexto(tt - pistas.totalPanelCent) || '0')
              }} />
            </CampoForm>
            {resto !== null && resto < 0 && <NotaForm aviso>El total es menor que lo que ya está en el panel: revisa el mes del informe.</NotaForm>}
          </details>
          <CampoForm etiqueta="Devuelto ese mes (de reservas de Calendly)" ayuda={<>Sin las devoluciones de cuotas o de fianzas, que ya se apuntan en su ficha. Cuotas devueltas por Stripe este mes: {pistas.cuotasDevueltas.n}.</>}>
            <input inputMode="decimal" disabled={f.nada} value={f.devuelto} onChange={(e) => poner('devuelto', e.target.value)} placeholder="0,00" />
          </CampoForm>
          <CampoForm etiqueta="Comisiones de Stripe ese mes (todas)" ayuda="Van solas a los gastos, en «Comisiones del banco y de cobro».">
            <input inputMode="decimal" value={f.comision} onChange={(e) => poner('comision', e.target.value)} placeholder="0,00" />
          </CampoForm>
          <CampoForm ancho etiqueta="Enlace al informe (opcional)"><input value={f.enlace} placeholder="https://dashboard.stripe.com/…" onChange={(e) => poner('enlace', e.target.value)} /></CampoForm>
          <CampoForm ancho etiqueta="Nota"><input value={f.nota} onChange={(e) => poner('nota', e.target.value)} /></CampoForm>
        </GrupoCampos>
        <Mensaje estado={estado} />
        <AccionesForm llenas>
          <Boton disabled={estado.enviando} onClick={() => ejecutar('/api/admin/finanzas/calendly', { mes: k.mes, cobrado: f.nada ? '0' : f.cobrado, devuelto: f.nada ? '0' : f.devuelto, comision: f.comision, enlace: f.enlace, nota: f.nota, version: k.fila?.version })}>Guardar</Boton>
          {k.fila && <Boton variante="peligro" disabled={estado.enviando} onClick={async () => { if (await confirmar(`¿Borrar lo apuntado de Calendly en ${nombre}? También se borra su comisión.`, { boton: 'Borrar este mes', peligro: true })) ejecutar('/api/admin/finanzas/calendly', { accion: 'borrar', mes: k.mes }) }}>Borrar este mes</Boton>}
        </AccionesForm>
        </Formulario>
      </Tarjeta>
      <ImportarCalendly />
    </Panel>
  )
}

// Un formulario por mes: al cambiar de mes empieza de cero (no arrastra las cifras del anterior)
export default function CalendlyMes({ k }) {
  return <FormularioCalendly key={k.mes} k={k} />
}

export async function getServerSideProps(ctx) {
  const redir = await redirigirSiNoAdmin(ctx)
  if (redir) return redir
  ctx.res.setHeader('Cache-Control', 'no-store')
  const hoy = fechaMadrid(new Date())
  const aj = await ajustesFinanzas(undefined, { hoy })
  const mesHoy = mesDe(hoy)
  let mes = typeof ctx.query.mes === 'string' && /^\d{4}-\d{2}$/.test(ctx.query.mes) ? ctx.query.mes : sumarMesesMes(mesHoy, -1)
  if (mes > mesHoy) mes = mesHoy
  if (mes < aj.desde) mes = aj.desde
  const k = await calendlyDelMes(mes, { hoy })
  return { props: JSON.parse(JSON.stringify({ k })) }
}
