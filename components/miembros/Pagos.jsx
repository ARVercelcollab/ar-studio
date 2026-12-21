// Área de miembros con sesión · Pagos: la cuota, el próximo cobro y la fianza o el contrato
// arriba; las cuotas de cada mes, las facturas y el contrato a la izquierda; la fianza por
// transferir, la tarjeta guardada y «Escríbenos» (baja o cambios) a la derecha.
// Mismos datos que Inicio: datosArea() (lib/miembros/area.js), leídos con deArea().
// Cuota: { id, periodoTexto, importeTexto, estado, estadoTexto, factura: { id, numero, url } | null, enlacePago }
// Factura de horas aparte: { id, numero, fechaTexto, importeTexto, url }
import Marco from './Marco'
import { FianzaAviso } from './Avisos'
import { Escribenos, caducidad } from './TuPlan'
import { Icono } from './Iconos'
import { euros, estadoCorto, cuotaDelPlan, fechaCorta } from './formato'
import { deArea } from './datos'

const urlFactura = (f) => f.url || `/api/miembros/factura/${encodeURIComponent(f.id)}`
const importe = (x) => x.importeTexto || (x.importeCent != null ? euros(x.importeCent) : '')
const periodo = (c) => c.texto || c.periodoTexto || `${fechaCorta(c.desde)} – ${fechaCorta(c.ultimoDia || c.hasta)}`
const TONOS = { bien: 'ed-estado--bien', neutro: 'ed-estado--neutro', aviso: 'ed-estado--aviso', mal: 'ed-estado--mal' }

function Pdf({ href, children = 'PDF' }) {
  return (
    <a className="ed-enl" href={href} target="_blank" rel="noopener noreferrer">
      {children} <Icono n="flecha" />
    </a>
  )
}

function Kpi({ rot, cifra, children }) {
  return (
    <section className="ed-caja mb-kpi">
      <p className="ed-kpi__rot"><span className="ed-rot">{rot}</span></p>
      <p className="ed-kpi__cifra">{cifra}</p>
      <div className="ed-kpi__sub">{children}</div>
    </section>
  )
}

function Cuotas({ cuotas }) {
  return (
    <section className="ed-caja mb-caja" aria-labelledby="mb-cuotas">
      <div className="ed-caja__cab">
        <h2 id="mb-cuotas" className="ed-t2">Tus cuotas</h2>
      </div>
      {cuotas.length === 0 ? (
        <p className="ed-texto ed-muted">Aún no hay pagos.</p>
      ) : (
        <ul className="mb-cuotas">
          {cuotas.map((c) => {
            const e = estadoCorto(c)
            const largo = c.estadoTexto && c.estadoTexto !== e.texto ? c.estadoTexto : null
            return (
              <li key={c.id ?? `${c.periodo}-${c.desde}`} className={`is-${e.tono}`}>
                <span className="mb-cuotas__punto" aria-hidden="true" />
                <div className="mb-cuotas__txt">
                  <strong>Cuota · {periodo(c)}</strong>
                  {largo && <span className="ed-filas__s">{largo}</span>}
                </div>
                <span className="mb-cuotas__imp">{importe(c)}</span>
                <span className={`ed-estado ${TONOS[e.tono] || ''}`}>{e.texto}</span>
                {c.enlacePago && <a className="ed-btn ed-btn--p ed-btn--chico mb-cuotas__pagar" href={c.enlacePago}>Pagar</a>}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function Contrato({ contrato }) {
  if (contrato?.firmado || contrato?.estado === 'firmado') {
    return (
      <li>
        <div className="ed-filas__txt">
          <strong>Tu contrato</strong>
          <span className="ed-filas__s">Firmado{contrato.firmadoEn ? ` el ${fechaCorta(String(contrato.firmadoEn).slice(0, 10), true)}` : ''}</span>
        </div>
        <Pdf href={contrato.url || '/api/miembros/contrato'}>Descargar (PDF)</Pdf>
      </li>
    )
  }
  if (contrato?.enlaceFirmar) {
    return (
      <li>
        <div className="ed-filas__txt">
          <strong>Tu contrato</strong>
          <span className="ed-filas__s">Sin firmar</span>
        </div>
        <a className="ed-btn ed-btn--p ed-btn--chico" href={contrato.enlaceFirmar}>Firmar el contrato</a>
      </li>
    )
  }
  return (
    <li>
      <div className="ed-filas__txt">
        <strong>Tu contrato</strong>
        <span className="ed-filas__s">Lo tiene el estudio. Si lo necesitas, pídenoslo.</span>
      </div>
    </li>
  )
}

// La caja «Tu contrato» de la columna derecha (como en la app de las alumnas): el estado y el botón
function TuContrato({ contrato }) {
  const firmado = contrato?.firmado || contrato?.estado === 'firmado'
  const fecha = contrato?.firmadoEn ? fechaCorta(String(contrato.firmadoEn).slice(0, 10), true) : null
  return (
    <section className="ed-caja mb-caja mb-contrato" aria-labelledby="mb-tucontrato">
      <div className="ed-caja__cab">
        <h2 id="mb-tucontrato" className="ed-t2">Tu contrato</h2>
        <span className={`ed-estado ${firmado ? 'ed-estado--bien' : contrato?.enlaceFirmar ? 'ed-estado--aviso' : 'ed-estado--neutro'}`}>{firmado ? 'Firmado' : contrato?.enlaceFirmar ? 'Sin firmar' : 'En el estudio'}</span>
      </div>
      <p className="ed-texto">{firmado ? (fecha ? `Firmado el ${fecha}.` : 'Firmado.') : contrato?.enlaceFirmar ? 'Falta firmarlo. Son dos minutos, desde el móvil.' : 'Lo tiene el estudio. Si lo necesitas, pídenoslo.'}</p>
      {firmado ? (
        <a className="ed-btn ed-btn--s ed-btn--ancho mb-contrato__boton" href={contrato.url || '/api/miembros/contrato'} target="_blank" rel="noopener noreferrer">Ver tu contrato</a>
      ) : contrato?.enlaceFirmar ? (
        <a className="ed-btn ed-btn--p ed-btn--ancho mb-contrato__boton" href={contrato.enlaceFirmar}>Firmar el contrato</a>
      ) : null}
    </section>
  )
}

function Facturas({ cuotas, extras, contrato }) {
  const conFactura = cuotas.filter((c) => c.factura)
  return (
    <section className="ed-caja mb-caja" aria-labelledby="mb-facturas">
      <div className="ed-caja__cab">
        <h2 id="mb-facturas" className="ed-t2">Facturas y contrato</h2>
      </div>
      <ul className="ed-filas">
        {conFactura.map((c) => (
          <li key={`c${c.id}`}>
            <div className="ed-filas__txt">
              <strong>Factura{c.factura.numero ? ` ${c.factura.numero}` : ''}</strong>
              <span className="ed-filas__s">Cuota · {periodo(c)}{importe(c) ? ` · ${importe(c)}` : ''}</span>
            </div>
            <Pdf href={urlFactura(c.factura)} />
          </li>
        ))}
        {extras.map((f) => (
          <li key={`f${f.id}`}>
            <div className="ed-filas__txt">
              <strong>Factura{f.numero ? ` ${f.numero}` : ''}</strong>
              <span className="ed-filas__s">
                {f.concepto || 'Horas aparte'}
                {f.fechaTexto ? ` · ${f.fechaTexto}` : f.fecha ? ` · ${fechaCorta(f.fecha)}` : ''}
                {importe(f) ? ` · ${importe(f)}` : ''}
              </span>
            </div>
            <Pdf href={urlFactura(f)} />
          </li>
        ))}
        <Contrato contrato={contrato} />
      </ul>
    </section>
  )
}

function Tarjeta({ tarjeta, cobroAutomatico, aviso }) {
  return (
    <section className="ed-caja mb-caja" aria-labelledby="mb-tarjeta">
      <div className="ed-caja__cab">
        <h2 id="mb-tarjeta" className="ed-t2">Tu tarjeta</h2>
        {aviso && <span className="ed-estado ed-estado--aviso">Caduca</span>}
      </div>
      {tarjeta?.ultimos ? (
        <div className="mb-tarjeta">
          <span className="mb-tarjeta__chip" aria-hidden="true" />
          <div>
            <strong className="mb-tarjeta__num">···· {tarjeta.ultimos}</strong>
            {tarjeta.caduca && <p className="ed-peq ed-muted">Caduca {caducidad(tarjeta.caduca)}</p>}
          </div>
        </div>
      ) : (
        <p className="ed-texto">Sin tarjeta guardada</p>
      )}
      {aviso && <p className="ed-aviso ed-aviso--aviso mb-tarjeta__aviso">{aviso.texto}</p>}
      <p className="ed-peq ed-muted mb-tarjeta__nota">{cobroAutomatico ? 'Se cobra sola cada mes.' : 'Te avisamos por correo cuando toca pagar.'}</p>
    </section>
  )
}

export default function PaginaPagos(props) {
  const { miembro, suscripcion, periodo, avisos, cuotas, facturasExtra, contrato, tarjeta, cobroAutomatico } = deArea(props)
  const plan = suscripcion.planNombre ? `Plan ${suscripcion.planNombre}` : 'Tu plan'
  const delPlan = cuotaDelPlan(cuotas)
  // Las cuotas llegan de la más reciente a la más antigua: la próxima es la última «proxima»
  const proximas = cuotas.filter((c) => c.estado === 'proxima')
  const proxima = proximas[proximas.length - 1] || null
  const cuandoProxima = proxima?.estadoTexto?.match(/el (.+)$/)?.[1] || null
  // Sin cuota «próxima» todavía: si la de este mes está pagada, hasta cuándo
  const actual = periodo?.texto ? cuotas.find((c) => (c.periodoTexto || c.texto) === periodo.texto) : null
  const pagadoHasta = !proxima && actual?.estado === 'pagada' && periodo?.ultimoDia ? fechaCorta(periodo.ultimoDia) : null
  const fianza = avisos.find((a) => a.tipo === 'fianza') || null
  // El importe de la fianza va en los datos de la transferencia; sin cuenta puesta, en el título («Falta la fianza de 100 €»)
  const fianzaImporte = fianza ? fianza.importeTexto || fianza.titulo?.match(/\d[\d.]*(,\d+)?\s?€/)?.[0] || null : null
  const avisoTarjeta = avisos.find((a) => a.tipo === 'tarjeta') || null
  const firmado = contrato?.firmado || contrato?.estado === 'firmado'
  const ante = [plan, delPlan ? `${importe(delPlan)} al mes, IVA incluido` : null].filter(Boolean).join(' · ')
  return (
    <Marco activo="pagos" nombre={miembro.nombre} plan={plan} avisos={avisos.length}>
      <header className="ed-cab mb-cab">
        <div>
          <p className="ed-ante">{ante}</p>
          <h1 className="ed-t1">Tus <b>pagos</b></h1>
        </div>
      </header>

      {/* La tercera cifra solo si hay algo que hacer (fianza o firmar): firmado, el contrato ya sale
          en «Facturas y contrato» y en «Tu contrato», y aquí sobraba */}
      <div className={`ed-pegadas ${fianza || !firmado ? 'ed-pegadas--3' : 'ed-pegadas--2'} mb-kpis`}>
        <Kpi rot="Tu cuota" cifra={delPlan ? importe(delPlan) : '—'}>al mes · IVA incluido</Kpi>
        <Kpi rot={pagadoHasta ? 'Pagado hasta el' : cobroAutomatico ? 'Próximo cobro' : 'Próxima cuota'} cifra={cuandoProxima || pagadoHasta || '—'}>
          {cobroAutomatico ? 'Se cobra sola cada mes.' : 'Te avisamos por correo cuando toca pagar.'}
        </Kpi>
        {fianza ? (
          <Kpi rot="Fianza" cifra={fianzaImporte || '—'}>
            <a className="ed-enl-s" href="#fianza">Falta pagarla</a>
          </Kpi>
        ) : !firmado ? (
          <Kpi rot="Contrato" cifra={contrato?.enlaceFirmar ? 'Sin firmar' : '—'}>
            {contrato?.enlaceFirmar ? <a className="ed-enl-s" href={contrato.enlaceFirmar}>Firmar el contrato</a> : 'Lo tiene el estudio. Si lo necesitas, pídenoslo.'}
          </Kpi>
        ) : null}
      </div>

      <div className="ed-rejilla ed-rejilla--21 mb-pagos">
        <div className="ed-pila">
          <Cuotas cuotas={cuotas} />
          <Facturas cuotas={cuotas} extras={facturasExtra} contrato={contrato} />
        </div>
        <div className="ed-pila">
          {fianza && <FianzaAviso aviso={fianza} id="fianza" api={props.api || null} />}
          <TuContrato contrato={contrato} />
          <Tarjeta tarjeta={tarjeta} cobroAutomatico={cobroAutomatico} aviso={avisoTarjeta} />
          <Escribenos nombre={miembro.nombre} plan={suscripcion.planNombre} />
        </div>
      </div>
    </Marco>
  )
}
