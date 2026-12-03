// Alta en un plan mensual: elige plan, deja sus datos y paga el primer mes en el TPV. El
// contrato no se enseña antes de pagar (menos fricción): junto al botón va el resumen de las
// condiciones. Después de pagar, firma el contrato en /contrato/<token>.
import Head from 'next/head'
import Link from 'next/link'
import { useState } from 'react'
import { PLANES, PLAN_COMUN, formatoEuros, textoDuracion } from '../../lib/reservas/config'
import { irAlTpv, pedirJson } from '../../lib/reservas/navegador'
import Cabecera from '../../components/suscripciones/Cabecera'
import { Icono } from '../../components/miembros/Iconos'

// Diseño: «Hazte miembro» de la plataforma (Editorial, en marrón): los planes en tres cajas
// pegadas, tus datos debajo y, al final, el resumen de las condiciones junto al botón de pagar.
function Campo({ etiqueta, error, ancho, children }) {
  return (
    <label className={`ed-campo${error ? ' is-error' : ''}${ancho ? ' ed-ancho' : ''}`}>
      <span className="ed-campo__etq">{etiqueta}</span>
      {children}
      {error && <span className="ed-error">{error}</span>}
    </label>
  )
}

const capital = (t) => t.charAt(0).toUpperCase() + t.slice(1)

const h = (x) => textoDuracion(x)
function textoSesiones(p) {
  if (p.maxSesiones === 1) return `1 sesión de ${h(p.sesionMinH)}`
  if (p.duracionesH) return `sesiones de ${p.duracionesH.join(' u ')} horas`
  return `sesiones de ${p.sesionMinH} a ${p.sesionMaxH} horas`
}

export default function Alta({ planInicial, cobroAuto }) {
  const [plan, setPlan] = useState(planInicial)
  const [d, setD] = useState({ nombre: '', apellidos: '', email: '', telefono: '' })
  const [errores, setErrores] = useState({})
  const [aviso, setAviso] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const cambiar = (k, v) => setD((x) => ({ ...x, [k]: v }))
  const p = plan ? PLANES[plan] : null

  const pagar = async () => {
    setAviso(null)
    const e = {}
    if (!plan) e.plan = 'Elige un plan.'
    if (!d.nombre.trim()) e.nombre = 'Escribe tu nombre.'
    if (!d.apellidos.trim()) e.apellidos = 'Escribe tus apellidos.'
    if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(d.email.trim())) e.email = 'Revisa el correo.'
    if (d.telefono.replace(/\D/g, '').length < 9) e.telefono = 'Escribe un teléfono de contacto.'
    setErrores(e)
    if (Object.keys(e).length) return
    setEnviando(true)
    try {
      const r = await pedirJson('/api/suscripciones/alta', { method: 'POST', body: { plan, ...d, email: d.email.trim() } })
      irAlTpv(r.pago)
    } catch (err) {
      setEnviando(false)
      if (err.datos?.errores) setErrores(err.datos.errores)
      setAviso(err.message)
    }
  }

  return (
    <>
      <Head>
        <title>Hazte miembro | AR Studio</title>
        <meta name="description" content="Únete al plan mensual de AR Studio en Valencia: elige tu plan, paga el primer mes y firma tu contrato online." />
        <meta name="robots" content="noindex" />
      </Head>
      <div className="ed mb-suelta">
        <Cabecera paso={0} />
        <main className="ed-cuerpo mb-alta">
          <p className="ed-ante">Plan mensual · IVA incluido</p>
          <h1 className="ed-t1">Hazte <b>miembro</b></h1>
          <p className="mb-alta__intro">Elige tu plan y paga el primer mes. Justo después rellenas y firmas tu contrato aquí mismo, desde el móvil o el ordenador.</p>

          <section aria-labelledby="mb-alta-planes">
            <h2 id="mb-alta-planes" className="ed-sr">Elige tu plan</h2>
            <div className="ed-pegadas ed-pegadas--3 ed-pegadas--1m mb-alta__planes">
              {Object.entries(PLANES).map(([id, x]) => (
                <button key={id} type="button" className={`mb-plan${plan === id ? ' is-on' : ''}`} aria-pressed={plan === id} onClick={() => setPlan(id)}>
                  <span className="ed-kpi__rot">
                    <span className="ed-rot">{x.nombre}</span>
                    {plan === id && <span className="ed-estado ed-estado--bien">Elegido</span>}
                  </span>
                  <span className="ed-kpi__cifra">{formatoEuros(x.cuotaCent)}<small>al mes</small></span>
                  <span className="ed-kpi__sub ed-fuerte">{h(x.horasPeriodo)} al mes</span>
                  <span className="mb-plan__lista">
                    <span>{capital(textoSesiones(x))}</span>
                    <span>De lunes a viernes, de {x.franja[0]} a {x.franja[1]}</span>
                  </span>
                </button>
              ))}
            </div>
            {errores.plan && <p className="ed-error mb-alta__error-plan">{errores.plan}</p>}
          </section>

          <section className="ed-caja mb-alta__datos" aria-labelledby="mb-alta-datos">
            <div className="ed-caja__cab">
              <h2 id="mb-alta-datos" className="ed-t2">Tus datos</h2>
              <span className="ed-peq ed-muted">para tu factura y tu área de miembro</span>
            </div>
            <div className="ed-campos">
              <Campo etiqueta="Nombre" error={errores.nombre}>
                <input className="ed-input" value={d.nombre} onChange={(e) => cambiar('nombre', e.target.value)} autoComplete="given-name" aria-invalid={errores.nombre ? 'true' : undefined} />
              </Campo>
              <Campo etiqueta="Apellidos" error={errores.apellidos}>
                <input className="ed-input" value={d.apellidos} onChange={(e) => cambiar('apellidos', e.target.value)} autoComplete="family-name" aria-invalid={errores.apellidos ? 'true' : undefined} />
              </Campo>
              <Campo etiqueta="Correo electrónico" error={errores.email}>
                <input className="ed-input" type="email" value={d.email} onChange={(e) => cambiar('email', e.target.value)} autoComplete="email" inputMode="email" aria-invalid={errores.email ? 'true' : undefined} />
              </Campo>
              <Campo etiqueta="WhatsApp" error={errores.telefono}>
                <input className="ed-input" type="tel" value={d.telefono} onChange={(e) => cambiar('telefono', e.target.value)} autoComplete="tel" placeholder="+34" aria-invalid={errores.telefono ? 'true' : undefined} />
              </Campo>
            </div>
            <p className="ed-nota mb-alta__nota">El contrato y la factura te llegan a este correo. El DNI y la dirección los pones al firmar el contrato.</p>
          </section>

          <div className="mb-alta__resumen">
            <dl className="ed-dl">
              <div><dt>Plan</dt><dd>{p ? p.nombre : '—'}</dd></div>
              <div><dt>Horas</dt><dd>{p ? `${h(p.horasPeriodo)} al mes` : '—'}</dd></div>
              <div><dt>Cada mes</dt><dd>{p ? formatoEuros(p.cuotaCent) : '—'}</dd></div>
              <div><dt>Fianza</dt><dd>{formatoEuros(PLAN_COMUN.fianzaCent)} (al firmar)</dd></div>
            </dl>
            <div className="ed-total">
              <span>Hoy pagas</span>
              <strong>{p ? formatoEuros(p.cuotaCent) : '—'}</strong>
            </div>
          </div>

          {aviso && <p className="ed-aviso ed-aviso--mal mb-alta__aviso" role="alert">{aviso}</p>}

          <div className="ed-pie mb-alta__pie">
            <Link className="ed-btn ed-btn--s" href="/planmensual"><Icono n="izq" />Volver</Link>
            <p className="ed-peq ed-muted mb-alta__condiciones">
              {p ? `${formatoEuros(p.cuotaCent)} al mes (IVA incluido). ` : ''}Permanencia de {PLAN_COMUN.permanenciaMeses} meses.{' '}
              {cobroAuto ? 'Pagas con tarjeta y cada mes se cobra sola en esa tarjeta hasta que te des de baja.' : 'Los meses siguientes te llega un enlace de pago por correo.'}{' '}
              Fianza de {formatoEuros(PLAN_COMUN.fianzaCent)} por transferencia después, al firmar el contrato.{' '}
              Al pagar aceptas las <Link className="ed-enl-s" href="/condiciones" target="_blank">condiciones</Link> y la <Link className="ed-enl-s" href="/privacidad" target="_blank">privacidad</Link>.
            </p>
            <button type="button" className="ed-btn ed-btn--p ed-btn--grande mb-alta__pagar" disabled={!p || enviando} onClick={pagar} aria-busy={enviando}>
              {enviando ? 'Abriendo el pago…' : p ? `Pagar el primer mes · ${formatoEuros(p.cuotaCent)}` : 'Pagar el primer mes'}
            </button>
          </div>
        </main>
      </div>
    </>
  )
}

export async function getServerSideProps({ query }) {
  const { reservasAbiertas } = await import('../../lib/http')
  if (!reservasAbiertas()) return { redirect: { destination: '/planmensual', permanent: false } }
  const { cobroAutomaticoActivo } = await import('../../lib/suscripciones/alta')
  const plan = typeof query.plan === 'string' && PLANES[query.plan] ? query.plan : null
  return { props: { planInicial: plan, cobroAuto: cobroAutomaticoActivo() } }
}
