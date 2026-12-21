// «Para ti»: los avisos del área (cuota sin pagar, contrato por firmar, cobro rechazado, tarjeta
// que caduca…) como una lista de cosas por hacer, con la última cuota pagada ya tachada. La fianza
// por transferir va aparte, en su caja beige con los datos para copiarlos.
// Cada aviso: { tipo, titulo?, texto, tono?, enlace?, boton?, iban?, titular?, importeTexto?, concepto?,
// bizum? } (bizum: se puede pagar con Bizum; el botón sale si la página pasa api.fianza)
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { irAlTpv } from '../../lib/reservas/navegador'
import { Icono } from './Iconos'
import { useRutas } from './Marco'
import { euros, fechaCorta } from './formato'

export function Copiar({ valor, etiqueta = 'Copiar' }) {
  const [hecho, setHecho] = useState(false)
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(valor)
      setHecho(true)
      setTimeout(() => setHecho(false), 2000)
    } catch {
      setHecho(false)
    }
  }
  return (
    <button type="button" className="ed-fianza__copiar" onClick={copiar} aria-live="polite">
      <Icono n={hecho ? 'ok' : 'copiar'} />
      {hecho ? 'Copiado' : etiqueta}
    </button>
  )
}

// Datos para transferir la fianza
// tono: 'mal' fuera de plazo · 'info' ya dice que la ha hecho (la estamos comprobando)
export function FianzaAviso({ aviso, id, api = null }) {
  const router = useRouter()
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState(null)
  const importe = aviso.importeCent ?? aviso.fianzaCent
  const importeTexto = aviso.importeTexto || (importe != null ? euros(importe) : null)
  const concepto = aviso.concepto || (aviso.codigo ? `Fianza ${aviso.codigo}` : 'Fianza')
  const tono = aviso.tono || null
  const conBizum = Boolean(aviso.bizum && api?.fianza)
  const pagarBizum = async () => {
    setError(null)
    setEnviando(true)
    try {
      const r = await api.fianza({ accion: 'bizum', origen: 'area' })
      if (r?.pago) return irAlTpv(r.pago)
      if (r?.siguiente) return router.push(r.siguiente)
      setEnviando(false)
    } catch (e) {
      setEnviando(false)
      setError(e.message)
    }
  }
  return (
    <section id={id} className={`ed-fianza mb-fianza${tono ? ` mb-fianza--${tono}` : ''}`} aria-labelledby="mb-fianza-titulo">
      <h2 id="mb-fianza-titulo" className="ed-rot">{aviso.titulo || `Falta la fianza${importeTexto ? ` de ${importeTexto}` : ''}`}</h2>
      {importeTexto && tono !== 'info' && <p className="ed-cifra-xl" aria-hidden="true">{importeTexto}</p>}
      <p className="mb-fianza__texto">
        {aviso.texto || 'Es el depósito de garantía del contrato. Se hace por transferencia y se devuelve al terminar si el estudio y el equipo quedan bien.'}
        {aviso.limite && <> Tienes hasta el <strong>{fechaCorta(aviso.limite)}</strong>.</>}
      </p>
      {aviso.iban ? (
        <dl className="ed-fianza__datos">
          <div>
            <dt>IBAN</dt>
            <dd><span className="mb-fianza__iban">{aviso.iban}</span><Copiar valor={String(aviso.iban).replace(/\s/g, '')} etiqueta="Copiar IBAN" /></dd>
          </div>
          {aviso.titular && <div><dt>Titular</dt><dd>{aviso.titular}</dd></div>}
          {importeTexto && <div><dt>Importe</dt><dd>{importeTexto}</dd></div>}
          <div>
            <dt>Concepto</dt>
            <dd><span>{concepto}</span><Copiar valor={concepto} /></dd>
          </div>
        </dl>
      ) : aviso.texto ? null : (
        <p className="mb-fianza__texto">Escríbenos y te pasamos el número de cuenta. Pon como concepto <strong>{concepto}</strong>.</p>
      )}
      {conBizum && (
        <button type="button" className="ed-btn ed-btn--p ed-btn--grande ed-btn--ancho mb-fianza__bizum" onClick={pagarBizum} disabled={enviando} aria-busy={enviando}>
          {enviando ? 'Abriendo Bizum…' : `Pagar${importeTexto ? ` ${importeTexto}` : ''} con Bizum`}
        </button>
      )}
      {error && <p className="ed-error" role="alert">{error}</p>}
    </section>
  )
}

const TONOS = { impago: 'mal', cobro: 'mal', cobro_fallido: 'mal', contrato: 'aviso', tarjeta: 'info', fianza: 'aviso' }
const BOTONES = { impago: 'Pagar la cuota', cobro: 'Pagar la cuota', cobro_fallido: 'Pagar la cuota', contrato: 'Firmar el contrato', tarjeta: 'Ver' }

function Enlace({ href, children, principal }) {
  const cl = principal ? 'ed-btn ed-btn--p ed-btn--chico' : 'ed-enl'
  const dentro = <>{children}{!principal && <Icono n="flecha" />}</>
  if (/^https?:/.test(href)) return <a className={cl} href={href}>{dentro}</a>
  return <Link className={cl} href={href}>{dentro}</Link>
}

const urlFactura = (f) => f.url || `/api/miembros/factura/${encodeURIComponent(f.id)}`

export default function ParaTi({ avisos = [], cuotas = [], api = null }) {
  const rutas = useRutas()
  const normales = avisos.filter((a) => a.tipo !== 'fianza')
  const fianzas = avisos.filter((a) => a.tipo === 'fianza')
  // La última cuota pagada, ya hecha (las cuotas llegan de la más reciente a la más antigua)
  const pagada = cuotas.find((c) => c.estado === 'pagada') || null
  const caja = normales.length > 0 || pagada
  if (!caja && !fianzas.length) return null
  const n = normales.length + fianzas.length
  return (
    <>
      {caja && (
        <section id="para-ti" className="ed-caja mb-caja" aria-labelledby="mb-parati">
          <div className="ed-caja__cab">
            <h2 id="mb-parati" className="ed-t2">Para ti</h2>
            <span className="ed-peq ed-muted">{n ? `${n} ${n === 1 ? 'aviso' : 'avisos'}` : 'Sin avisos'}</span>
          </div>
          <ul className="ed-tareas">
            {normales.map((a, i) => {
              const tono = a.tono || TONOS[a.tipo] || 'aviso'
              const principal = tono === 'mal' || a.tipo === 'contrato'
              return (
                <li key={`${a.tipo}${i}`} className={tono === 'mal' ? 'is-mal' : 'is-cita'}>
                  <span className="ed-tareas__bola" aria-hidden="true" />
                  <div role={tono === 'mal' ? 'alert' : undefined}>
                    <strong>{a.titulo || a.texto}</strong>
                    {a.titulo && <span className="ed-filas__s">{a.texto}</span>}
                  </div>
                  {a.enlace ? <Enlace href={a.enlace} principal={principal}>{a.boton || BOTONES[a.tipo] || 'Ver'}</Enlace> : <span />}
                </li>
              )
            })}
            {pagada && (
              <li className="is-hecha">
                <span className="ed-tareas__bola" aria-hidden="true"><Icono n="ok" /></span>
                <div>
                  <strong>Cuota · {pagada.texto || pagada.periodoTexto}</strong>
                  <span className="ed-filas__s">{[pagada.estadoTexto, pagada.importeTexto || (pagada.importeCent != null ? euros(pagada.importeCent) : null)].filter(Boolean).join(' · ')}</span>
                </div>
                {pagada.factura ? (
                  <a className="ed-enl" href={urlFactura(pagada.factura)} target="_blank" rel="noopener noreferrer">Factura <Icono n="flecha" /><span className="ed-sr"> (PDF)</span></a>
                ) : (
                  <Link className="ed-enl" href={rutas.pagos}>Pagos <Icono n="flecha" /></Link>
                )}
              </li>
            )}
          </ul>
        </section>
      )}
      {fianzas.map((a, i) => <FianzaAviso key={`fianza${i}`} aviso={a} api={api} id={!caja && i === 0 ? 'para-ti' : undefined} />)}
    </>
  )
}
