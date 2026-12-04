// Entrada al área de miembros: pedir el enlace por correo (sin contraseñas) y, desde el
// enlace del correo, entrar con un botón (así los programas que abren los enlaces del
// correo para revisarlos no lo gastan).
// Diseño: la pantalla partida de la plataforma (foto del estudio a la izquierda, con el lema de
// la portada; el formulario a la derecha). En el móvil, la foto arriba y el formulario debajo.
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import LetrasPlataforma from '../LetrasPlataforma'
import Logo from '../admin/ui/Logo'
import { pedirJson } from '../../lib/reservas/navegador'
import { WHATSAPP } from './formato'

function Pantalla({ children }) {
  return (
    <div className="ed mb-entrar">
      <LetrasPlataforma />
      <div className="mb-entrar__foto" style={{ backgroundImage: 'url(/media/portada/silla-de-director.jpg)' }}>
        <Link className="mb-entrar__logo" href="/" aria-label="AR Studio, ir a la web">
          <Logo ancho={150} />
        </Link>
        <p className="ed-t1 mb-entrar__lema">Un espacio pensado para lo que <b>no se improvisa.</b></p>
      </div>
      <main className="mb-entrar__lado">
        <div className="mb-entrar__caja">{children}</div>
      </main>
    </div>
  )
}

const correoValido = (t) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t.trim())

export default function Entrada({ aviso = null, cerrada = false, minutosEnlace = null }) {
  const [email, setEmail] = useState('')
  const [estado, setEstado] = useState({ enviando: false, enviado: null, error: null })
  const pedir = async (e) => {
    e.preventDefault()
    if (estado.enviando) return
    if (!correoValido(email)) return setEstado({ enviando: false, enviado: null, error: 'Escribe tu correo completo, por ejemplo nombre@gmail.com.' })
    setEstado({ enviando: true, enviado: null, error: null })
    try {
      await pedirJson('/api/miembros/enlace', { method: 'POST', body: { email: email.trim() } })
      setEstado({ enviando: false, enviado: email.trim(), error: null })
    } catch (err) {
      setEstado({ enviando: false, enviado: null, error: err.message })
    }
  }

  if (cerrada) {
    return (
      <Pantalla>
        <h1 className="ed-t1 mb-entrar__t">Área de <b>miembros</b></h1>
        <p className="mb-entrar__texto">El área de miembros abre muy pronto. Mientras tanto, para reservar o cambiar tus sesiones escríbenos por WhatsApp.</p>
        <a className="ed-btn ed-btn--p ed-btn--ancho ed-btn--grande" href={WHATSAPP} target="_blank" rel="noopener noreferrer">Escribir por WhatsApp</a>
        <p className="mb-entrar__nota"><Link className="ed-enl-s" href="/planmensual">Ver los planes</Link></p>
      </Pantalla>
    )
  }

  if (estado.enviado) {
    return (
      <Pantalla>
        <h1 className="ed-t1 mb-entrar__t">Revisa tu <b>correo</b></h1>
        <p className="mb-entrar__texto">
          Si <strong>{estado.enviado}</strong> es el correo de tu plan, te acabamos de mandar un enlace para entrar. Ábrelo en este mismo móvil u ordenador.
        </p>
        <p className="mb-entrar__nota">Si en unos minutos no te llega, mira en la carpeta de spam o escríbenos por <a className="ed-enl-s" href={WHATSAPP} target="_blank" rel="noopener noreferrer">WhatsApp</a>.</p>
        <button type="button" className="ed-btn ed-btn--s ed-btn--ancho ed-btn--grande" onClick={() => setEstado({ enviando: false, enviado: null, error: null })}>Probar con otro correo</button>
      </Pantalla>
    )
  }

  return (
    <Pantalla>
      <h1 className="ed-t1 mb-entrar__t">Tu área de <b>miembro</b></h1>
      <p className="mb-entrar__texto">Escribe el correo con el que te diste de alta y te mandamos un enlace para entrar.</p>
      {aviso && <p className={`ed-aviso ed-aviso--${['bien', 'info', 'aviso', 'mal'].includes(aviso.tono) ? aviso.tono : 'aviso'}`} role="status">{aviso.texto}</p>}
      <form className="mb-entrar__form" onSubmit={pedir} noValidate>
        <label className="ed-campo">
          <span className="ed-campo__etq">Tu correo</span>
          <input
            className="ed-input"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              if (estado.error) setEstado({ ...estado, error: null })
            }}
            aria-invalid={estado.error ? 'true' : undefined}
            aria-describedby={estado.error ? 'mb-entrar-error' : undefined}
            required
          />
        </label>
        {estado.error && <p id="mb-entrar-error" className="ed-aviso ed-aviso--mal" role="alert">{estado.error}</p>}
        <button type="submit" className="ed-btn ed-btn--p ed-btn--sin ed-btn--ancho ed-btn--grande" disabled={estado.enviando}>{estado.enviando ? 'Enviando…' : 'Enviarme el enlace'}</button>
        {minutosEnlace ? <p className="mb-entrar__nota">Te llega un enlace para entrar, <b>sin contraseña</b>. Vale {minutosEnlace} minutos.</p> : null}
        <p className="mb-entrar__nota">¿Aún no eres miembro? <Link className="ed-enl-s" href="/planmensual">Mira los planes</Link></p>
      </form>
    </Pantalla>
  )
}

// /miembros/entrar?t=…: un botón que gasta el enlace y abre la sesión
export function EntrarConEnlace({ token: tokenInicial }) {
  const router = useRouter()
  // El código del enlace se guarda en memoria y se quita de la barra de direcciones en cuanto
  // carga la página (para que no quede en el historial ni lo vea ningún script de terceros)
  const [token] = useState(tokenInicial)
  const marca = useRef(false)
  useEffect(() => {
    const limpiar = () => {
      if (window.location.pathname !== '/miembros/entrar' || !window.location.search) return
      const limpia = window.location.pathname
      const st = window.history.state
      // Se mantiene el estado del router de Next, con la dirección ya sin el código
      const nuevo = st && typeof st === 'object' ? { ...st, url: limpia, as: limpia } : st
      window.history.replaceState(nuevo, '', limpia)
    }
    limpiar()
    // Por si el router de Next vuelve a apuntar la dirección de entrada justo después
    const t = setTimeout(limpiar, 500)
    return () => clearTimeout(t)
  }, [])
  const [estado, setEstado] = useState({ entrando: false, error: null })
  const entrar = async () => {
    if (marca.current) return
    marca.current = true
    setEstado({ entrando: true, error: null })
    try {
      await pedirJson('/api/miembros/entrar', { method: 'POST', body: { token } })
      router.replace('/miembros')
    } catch (e) {
      marca.current = false
      setEstado({ entrando: false, error: e.message || 'El enlace no es válido o ha caducado.' })
    }
  }
  if (!token) {
    return (
      <Pantalla>
        <h1 className="ed-t1 mb-entrar__t">Falta el <b>enlace</b></h1>
        <p className="mb-entrar__texto">Abre el enlace tal cual te llegó al correo, o pide uno nuevo.</p>
        <Link className="ed-btn ed-btn--p ed-btn--sin ed-btn--ancho ed-btn--grande" href="/miembros">Pedir un enlace</Link>
      </Pantalla>
    )
  }
  return (
    <Pantalla>
      <h1 className="ed-t1 mb-entrar__t">Entrar en tu <b>área</b></h1>
      {estado.error ? (
        <>
          <p className="ed-aviso ed-aviso--mal" role="alert">{estado.error}</p>
          <p className="mb-entrar__texto">Los enlaces caducan al poco tiempo y solo sirven una vez. Pide otro y entra desde el correo nuevo.</p>
          <Link className="ed-btn ed-btn--p ed-btn--sin ed-btn--ancho ed-btn--grande" href="/miembros">Pedir otro enlace</Link>
        </>
      ) : (
        <>
          <p className="mb-entrar__texto">Pulsa el botón para entrar. Te quedarás dentro en este dispositivo durante 30 días.</p>
          <button type="button" className="ed-btn ed-btn--p ed-btn--sin ed-btn--ancho ed-btn--grande" onClick={entrar} disabled={estado.entrando}>{estado.entrando ? 'Entrando…' : 'Entrar'}</button>
        </>
      )}
    </Pantalla>
  )
}
