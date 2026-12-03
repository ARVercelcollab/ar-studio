// «Tu plan» (en Inicio): la cuota, lo que incluye y sus condiciones, con el enlace a Pagos.
// Escribenos (en Pagos): pedir la baja o cambiar algo, por aquí o por WhatsApp.
import { useState } from 'react'
import Link from 'next/link'
import { pedirJson } from '../../lib/reservas/navegador'
import { ESTUDIO } from '../../lib/reservas/config'
import { Icono } from './Iconos'
import { useRutas } from './Marco'
import { lineas, fechaCorta, whatsapp } from './formato'

// '2812' -> '12/28' (si ya llega como '12/28', tal cual)
export const caducidad = (aamm) => (aamm && /^\d{4}$/.test(aamm) ? `${aamm.slice(2)}/${aamm.slice(0, 2)}` : aamm || '')

export function Escribenos({ nombre, plan }) {
  const [tipo, setTipo] = useState('consulta')
  const [texto, setTexto] = useState('')
  const [estado, setEstado] = useState({ enviando: false, ok: null, error: null })
  const enviar = async (e) => {
    e.preventDefault()
    if (texto.trim().length < 3 || estado.enviando) return
    setEstado({ enviando: true, ok: null, error: null })
    try {
      const r = await pedirJson('/api/miembros/mensaje', { method: 'POST', body: { tipo, texto: texto.trim() } })
      setTexto('')
      setEstado({ enviando: false, ok: r?.mensaje || 'Mensaje enviado. Te contestamos lo antes posible.', error: null })
    } catch (err) {
      setEstado({ enviando: false, ok: null, error: err.message })
    }
  }
  const saludo = `Hola, soy ${nombre || ''}${plan ? ` (plan ${plan})` : ''}. `
  return (
    <form className="ed-caja mb-caja mb-escribenos" onSubmit={enviar} aria-labelledby="mb-escribenos">
      <div className="ed-caja__cab">
        <h2 id="mb-escribenos" className="ed-t2">Escríbenos</h2>
      </div>
      <p className="mb-escribenos__intro">¿Quieres darte de baja o cambiar algo? Escríbenos</p>
      <fieldset className="ed-chips">
        <legend className="ed-sr">Qué quieres</legend>
        {[['consulta', 'Cambiar algo o preguntar'], ['baja', 'Darme de baja']].map(([id, t]) => (
          <label key={id} className={`ed-chip${tipo === id ? ' is-on' : ''}`}>
            <input type="radio" name="tipo-mensaje" value={id} checked={tipo === id} onChange={() => setTipo(id)} />
            {t}
          </label>
        ))}
      </fieldset>
      {tipo === 'baja' && <p className="ed-nota mb-escribenos__nota">Te contestamos con tu último día según tu contrato y lo que pasa con la fianza. No se da de baja hasta que te lo confirmemos.</p>}
      <label className="ed-campo mb-escribenos__campo">
        <span className="ed-campo__etq">Tu mensaje</span>
        <textarea className="ed-input" value={texto} onChange={(e) => setTexto(e.target.value)} rows={3} maxLength={2000} required />
      </label>
      {estado.error && <p className="ed-aviso ed-aviso--mal" role="alert">{estado.error}</p>}
      {estado.ok && <p className="ed-aviso ed-aviso--bien" role="status">{estado.ok}</p>}
      <div className="mb-escribenos__pie">
        <button type="submit" className="ed-btn ed-btn--p ed-btn--sin" disabled={estado.enviando || texto.trim().length < 3}>{estado.enviando ? 'Enviando…' : 'Enviar'}</button>
        <a className="ed-enl" href={whatsapp(saludo)} target="_blank" rel="noopener noreferrer">
          <Icono n="whatsapp" />
          O por WhatsApp ({ESTUDIO.whatsappVisible})
        </a>
      </div>
    </form>
  )
}

// cuota: la más reciente ({ importeTexto }), para la primera fila; cobroAutomatico: si se cobra sola
export default function TuPlan({ suscripcion = {}, cuota = null, cobroAutomatico = false }) {
  const rutas = useRutas()
  const condiciones = lineas(suscripcion.condiciones)
  return (
    <section className="ed-caja mb-caja mb-plan" aria-labelledby="mb-plan">
      <div className="ed-caja__cab">
        <h2 id="mb-plan" className="ed-t2">Tu plan{suscripcion.planNombre ? ` ${suscripcion.planNombre}` : ''}</h2>
        <Link className="ed-enl" href={rutas.pagos}>Pagos <Icono n="flecha" /></Link>
      </div>
      {suscripcion.ultimoDia && <p className="ed-aviso ed-aviso--info mb-plan__fin">Tu último día es el <strong>{fechaCorta(suscripcion.ultimoDia, true)}</strong>.</p>}
      {cuota?.importeTexto && (
        <p className="mb-plan__cuota">
          <strong>{cuota.importeTexto} al mes</strong>
          <span className="ed-filas__s">{cobroAutomatico ? 'Se cobra sola cada mes.' : 'Te avisamos por correo cuando toca pagar.'}</span>
        </p>
      )}
      {condiciones.length > 0 && (
        <ul className="mb-condiciones">
          {condiciones.map((c) => (
            <li key={c}>
              <Icono n="ok" />
              <span>{c}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
