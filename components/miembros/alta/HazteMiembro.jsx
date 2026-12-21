// MAQUETA del «Hazte miembro» nuevo (por ahora solo en /miembros/muestra-local): tres pasos, Tu
// plan · Pago · Tu área. Aquí solo elige el plan, deja nombre, correo y WhatsApp y paga el primer
// mes; sus datos para el contrato, la firma y la fianza los hace después, dentro de su área.
// Cuando se programe el recorrido, /planmensual/alta pasará a usar esto con la API de verdad.
// api.alta(datos) → { pago } (al TPV) o { siguiente } (la muestra: a la vuelta del banco)
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import Cabecera, { PASOS_ALTA } from '../../suscripciones/Cabecera'
import { CabezaPaso } from '../primeros-pasos/MarcoPasos'
import { useRutas } from '../Marco'
import { Icono } from '../Iconos'
import { MARCAS_REDONDAS } from '../decisiones'
import { PLANES, PLAN_COMUN, formatoEuros, textoDuracion } from '../../../lib/reservas/config'
import { irAlTpv } from '../../../lib/reservas/navegador'

const h = (x) => textoDuracion(x)
const capital = (t) => t.charAt(0).toUpperCase() + t.slice(1)
function textoSesiones(p) {
  if (p.maxSesiones === 1) return `1 sesión de ${h(p.sesionMinH)}`
  if (p.duracionesH) return `${p.maxSesiones} sesiones de ${p.duracionesH.join(' u ')} horas`
  return `sesiones de ${p.sesionMinH} a ${p.sesionMaxH} horas`
}

function MarcoAlta({ paso, estrecho = false, children }) {
  return (
    <div className={`ed mb-suelta mb-pp mb-alta2${MARCAS_REDONDAS ? ' mb-redondas' : ''}`}>
      <Cabecera paso={paso} pasos={PASOS_ALTA} />
      <main className={`ed-cuerpo mb-pp__cuerpo${estrecho ? ' mb-pp__cuerpo--estrecho' : ''}`} id="contenido">{children}</main>
    </div>
  )
}

function Campo({ etiqueta, error, children }) {
  return (
    <label className={`ed-campo${error ? ' is-error' : ''}`}>
      <span className="ed-campo__etq">{etiqueta}</span>
      {children}
      {error && <span className="ed-error">{error}</span>}
    </label>
  )
}

export default function HazteMiembro({ planInicial = null, cobroAuto = true, api }) {
  const router = useRouter()
  const [plan, setPlan] = useState(planInicial)
  const [d, setD] = useState({ nombre: '', apellidos: '', email: '', telefono: '' })
  const [errores, setErrores] = useState({})
  const [aviso, setAviso] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const cambiar = (k) => (e) => setD((x) => ({ ...x, [k]: e.target.value }))
  const p = plan ? PLANES[plan] : null
  const fianza = formatoEuros(PLAN_COMUN.fianzaCent)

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
      const r = await api.alta({ plan, ...d, email: d.email.trim() })
      if (r?.pago) return irAlTpv(r.pago)
      if (r?.siguiente) return router.push(r.siguiente)
    } catch (err) {
      setEnviando(false)
      if (err.datos?.errores) setErrores(err.datos.errores)
      setAviso(err.message)
    }
  }

  return (
    <MarcoAlta paso={0}>
      <CabezaPaso ante="Plan mensual · IVA incluido" texto="Elige tu plan y paga el primer mes. Justo después entras en tu área: allí pones tus datos, firmas el contrato y dejas la fianza, en unos 10 minutos y desde el móvil.">
        Hazte <b>miembro</b>
      </CabezaPaso>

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

      <div className="mb-pp__dos mb-alta2__dos">
        <section className="mb-pp__caja" aria-labelledby="mb-alta-datos">
          <h2 id="mb-alta-datos" className="mb-pp__cajat">Tus datos <span>para tu factura y tu área</span></h2>
          <div className="ed-campos">
            <Campo etiqueta="Nombre" error={errores.nombre}>
              <input className="ed-input" value={d.nombre} onChange={cambiar('nombre')} autoComplete="given-name" aria-invalid={errores.nombre ? 'true' : undefined} />
            </Campo>
            <Campo etiqueta="Apellidos" error={errores.apellidos}>
              <input className="ed-input" value={d.apellidos} onChange={cambiar('apellidos')} autoComplete="family-name" aria-invalid={errores.apellidos ? 'true' : undefined} />
            </Campo>
            <Campo etiqueta="Correo electrónico" error={errores.email}>
              <input className="ed-input" type="email" value={d.email} onChange={cambiar('email')} autoComplete="email" inputMode="email" aria-invalid={errores.email ? 'true' : undefined} />
            </Campo>
            <Campo etiqueta="WhatsApp" error={errores.telefono}>
              <input className="ed-input" type="tel" value={d.telefono} onChange={cambiar('telefono')} autoComplete="tel" placeholder="+34" aria-invalid={errores.telefono ? 'true' : undefined} />
            </Campo>
          </div>
          <p className="ed-nota mb-pp__nota">El contrato y las facturas te llegan a este correo. El DNI y la dirección los pones después, en tu área.</p>
        </section>

        <aside className="mb-pp__caja mb-alta2__resumen" aria-labelledby="mb-alta-resumen">
          <h2 id="mb-alta-resumen" className="mb-pp__cajat">Tu resumen</h2>
          <dl className="ed-dl">
            <div><dt>Plan</dt><dd>{p ? p.nombre : '—'}</dd></div>
            <div><dt>Horas</dt><dd>{p ? `${h(p.horasPeriodo)} al mes` : '—'}</dd></div>
            <div><dt>Cada mes</dt><dd>{p ? formatoEuros(p.cuotaCent) : '—'}</dd></div>
            <div><dt>Fianza</dt><dd>{fianza} · después, en tu área</dd></div>
          </dl>
          <div className="ed-total">
            <span>Hoy pagas</span>
            <strong>{p ? formatoEuros(p.cuotaCent) : '—'}</strong>
          </div>
          {aviso && <p className="ed-aviso ed-aviso--mal mb-pp__aviso" role="alert">{aviso}</p>}
          <button type="button" className="ed-btn ed-btn--p ed-btn--grande ed-btn--ancho mb-alta2__pagar" disabled={!p || enviando} onClick={pagar} aria-busy={enviando}>
            {enviando ? 'Abriendo el pago…' : p ? `Pagar el primer mes · ${formatoEuros(p.cuotaCent)}` : 'Elige un plan'}
          </button>
          <p className="ed-nota mb-alta2__condiciones">
            {p ? `${formatoEuros(p.cuotaCent)} al mes (IVA incluido). ` : ''}Permanencia de {PLAN_COMUN.permanenciaMeses} meses.{' '}
            {cobroAuto ? 'Pagas con tarjeta y cada mes se cobra sola en esa tarjeta hasta que te des de baja.' : 'Los meses siguientes te llega un enlace de pago por correo.'}{' '}
            La fianza de {fianza} (sin IVA) la dejas en tu área por Bizum o transferencia.{' '}
            Al pagar aceptas las <Link className="ed-enl-s" href="/condiciones" target="_blank">condiciones</Link> y la <Link className="ed-enl-s" href="/privacidad" target="_blank">privacidad</Link>.
          </p>
        </aside>
      </div>

      <div className="ed-pie">
        <Link className="ed-btn ed-btn--s ed-btn--grande" href="/planmensual"><Icono n="izq" />Volver a los planes</Link>
      </div>
    </MarcoAlta>
  )
}

// La vuelta del banco con el pago hecho: su área se abre sola (paso 3, «Tu área»). Si no puede
// (abre el enlace días después, desde otro móvil…), el enlace de abajo le lleva a pedir la entrada.
export function VueltaDelBanco({ planNombre, importeTexto }) {
  const rutas = useRutas()
  return (
    <MarcoAlta paso={2} estrecho>
      <div className="ed-fin mb-pp__fin">
        <div className="ed-fin__check" aria-hidden="true"><Icono n="ok" /></div>
        <p className="mb-pp__ante">{['Pago recibido', planNombre && `Plan ${planNombre}`, importeTexto].filter(Boolean).join(' · ')}</p>
        <h1 className="mb-pp__titulo">Entrando en <b>tu área</b></h1>
        <p className="mb-pp__fintexto">Allí terminas en unos 10 minutos: tus datos, tu contrato y tu fianza. Te hemos mandado la factura del primer mes por correo.</p>
        <p className="mb-alta2__entrando" role="status"><span className="ed-giro" aria-hidden="true" />Un momento…</p>
        <p className="ed-nota mb-pp__nota">¿No se abre? <Link className="ed-enl-s" href={rutas.bienvenida}>Entra en tu área</Link></p>
      </div>
    </MarcoAlta>
  )
}
