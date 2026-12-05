// Reserva del estudio por horas, en dos pantallas (como la maqueta aprobada por Carlos el 03-12-2026):
// 1) duración, día y hora; 2) tus datos, con el carrito (estudio + metros de fondo) y el pago.
import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import {
  DURACIONES, HORARIO, ACTIVIDADES, FONDOS, EQUIPO_DISPONIBLE, TEXTO_FONDOS, TEXTO_EQUIPO, REGLAS, ESTUDIO, FONDO_METROS, FONDO_METRO_CENT,
  formatoEuros, fondoCent, metrosDeFondo, textoFondo, textoEquipo,
} from '../../lib/reservas/config'
import Logo from '../admin/ui/Logo'
import { fechaMadrid, sumarDias, diaSemana, nombreMes, textoFecha, textoDia } from '../../lib/reservas/tiempo'
import { irAlTpv, pedirJson } from '../../lib/reservas/navegador'
import { datosDePagina, medir } from '../../lib/medicion'

const SEMANA = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
const dos = (n) => String(n).padStart(2, '0')

function diasDelMes(mes) {
  const [y, m] = mes.split('-').map(Number)
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return Array.from({ length: n }, (_, i) => `${mes}-${dos(i + 1)}`)
}

function moverMes(mes, delta) {
  const [y, m] = mes.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + delta, 1))
  return `${d.getUTCFullYear()}-${dos(d.getUTCMonth() + 1)}`
}

const CLIENTE_VACIO = {
  nombre: '',
  apellidos: '',
  email: '',
  telefono: '',
  actividad: '',
  fondos: 'no',
  fondoMetros: {},
  equipo: [],
  comentarios: '',
  quiereFactura: false,
  factura: { nombre: '', nif: '', direccion: '' },
  aceptaCondiciones: false,
}

function faltaAlgo(c) {
  if (!c.nombre.trim() || !c.apellidos.trim()) return true
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.email.trim())) return true
  if (c.telefono.replace(/[^0-9]/g, '').length < 6) return true
  if (!c.actividad) return true
  const colores = FONDOS.find((f) => f.id === c.fondos)?.colores || []
  if (colores.some((color) => !FONDO_METROS.includes(c.fondoMetros?.[color]))) return true
  if (c.quiereFactura && (!c.factura.nombre.trim() || c.factura.nif.trim().length < 5 || !c.factura.direccion.trim())) return true
  return !c.aceptaCondiciones
}

function Campo({ etiqueta, error, ancho, children }) {
  return (
    <label className={`rsv-campo${error ? ' is-error' : ''}${ancho ? ' rsv-ancho' : ''}`}>
      <span className="rsv-campo__etq">{etiqueta}</span>
      {children}
      {error && <span className="rsv-error">{error}</span>}
    </label>
  )
}

// Una pregunta con opciones en «chips» (radio o casillas)
function Pregunta({ etiqueta, nota, error, children }) {
  return (
    <div className="rsv-campo rsv-ancho">
      <span className="rsv-campo__etq">{etiqueta}</span>
      {children}
      {nota && <small className="rsv-nota">{nota}</small>}
      {error && <span className="rsv-error">{error}</span>}
    </div>
  )
}

const mayus = (t) => `${t[0].toUpperCase()}${t.slice(1)}`
const finDe = (hora, horas) => `${String(Number(hora.slice(0, 2)) + horas).padStart(2, '0')}:${hora.slice(3)}`

export default function Reservador() {
  const [hoy, setHoy] = useState(null)
  const [horas, setHoras] = useState(null)
  const [mes, setMes] = useState(null)
  const [dias, setDias] = useState({})
  const [festivos, setFestivos] = useState([])
  const [cargandoDias, setCargandoDias] = useState(false)
  const [fecha, setFecha] = useState(null)
  const [libres, setLibres] = useState(null)
  const [precioDia, setPrecioDia] = useState(null)
  const [hora, setHora] = useState(null)
  const [cliente, setCliente] = useState(CLIENTE_VACIO)
  const [errores, setErrores] = useState({})
  const [aviso, setAviso] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [paso, setPaso] = useState(1)
  const refDia = useRef(null)
  const refArriba = useRef(null)

  useEffect(() => {
    const h = fechaMadrid(new Date())
    setHoy(h)
    setMes(h.slice(0, 7))
  }, [])

  const ultimoDia = hoy ? sumarDias(hoy, REGLAS.horizonteDias) : null

  // Días con huecos del mes visible
  useEffect(() => {
    if (!horas || !mes || !hoy) return
    const lista = diasDelMes(mes)
    const desde = lista[0] < hoy ? hoy : lista[0]
    const hasta = lista.at(-1) > ultimoDia ? ultimoDia : lista.at(-1)
    if (desde > hasta) return setDias({})
    let vivo = true
    setCargandoDias(true)
    pedirJson(`/api/reservas/dias?desde=${desde}&hasta=${hasta}&horas=${horas}`)
      .then((r) => {
        if (!vivo) return
        setDias(r.dias)
        setFestivos(r.festivos || [])
      })
      .catch((e) => vivo && setAviso({ tipo: 'error', texto: e.message }))
      .finally(() => vivo && setCargandoDias(false))
    return () => {
      vivo = false
    }
  }, [horas, mes, hoy, ultimoDia])

  // Horas libres del día elegido
  useEffect(() => {
    if (!horas || !fecha) return
    let vivo = true
    setLibres(null)
    pedirJson(`/api/reservas/horas?fecha=${fecha}&horas=${horas}`)
      .then((r) => {
        if (!vivo) return
        setLibres(r.horas)
        setPrecioDia(r.precioCent)
        if (hora && !r.horas.includes(hora)) setHora(null)
      })
      .catch((e) => vivo && setAviso({ tipo: 'error', texto: e.message }))
    return () => {
      vivo = false
    }
  }, [horas, fecha]) // eslint-disable-line react-hooks/exhaustive-deps

  const elegirDuracion = (h) => {
    setHoras(h)
    setPrecioDia(null)
    setHora(null)
    setLibres(null)
    setAviso(null)
    setTimeout(() => refDia.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }

  const elegirHora = (h) => setHora(h)
  const irAPaso = (n) => {
    setPaso(n)
    setAviso(null)
    setTimeout(() => refArriba.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30)
  }

  const cambiar = (campo, valor) => {
    setCliente((c) => ({ ...c, [campo]: valor }))
    setErrores((e) => ({ ...e, [campo]: undefined }))
  }
  const cambiarFactura = (campo, valor) => setCliente((c) => ({ ...c, factura: { ...c.factura, [campo]: valor } }))
  const elegirFondo = (id) => {
    setCliente((c) => ({ ...c, fondos: id, fondoMetros: metrosDeFondo(id, c.fondoMetros) }))
    setErrores((e) => ({ ...e, fondos: undefined, fondoMetros: undefined }))
  }
  const elegirMetros = (color, n) => {
    setCliente((c) => ({ ...c, fondoMetros: { ...c.fondoMetros, [color]: n } }))
    setErrores((e) => ({ ...e, fondoMetros: undefined }))
  }
  const alternarEquipo = (id) =>
    setCliente((c) => ({ ...c, equipo: c.equipo.includes(id) ? c.equipo.filter((e) => e !== id) : [...c.equipo, id] }))

  const elegido = DURACIONES.find((d) => d.horas === horas)
  const precio = precioDia ?? elegido?.laborable ?? null
  const coloresFondo = FONDOS.find((f) => f.id === cliente.fondos)?.colores || []
  const fondo = fondoCent(cliente.fondos, cliente.fondoMetros)
  const total = precio != null ? precio + fondo : null
  const puedeSeguir = Boolean(horas && fecha && hora)
  const listo = puedeSeguir && !faltaAlgo(cliente)
  const franja = hora && horas ? `${hora} – ${finDe(hora, horas)}` : null

  async function pagar() {
    if (!listo || enviando) return
    setEnviando(true)
    setAviso(null)
    try {
      const r = await pedirJson('/api/reservas/crear', { method: 'POST', body: { ...cliente, fecha, hora, horas } })
      try {
        window.fbq?.('track', 'InitiateCheckout', { value: (total || 0) / 100, currency: 'EUR' })
      } catch {}
      // A Analytics, el paso antes de pagar (la reserva hecha se cuenta al volver, en /reservar/hecha).
      // Se espera a que salga, medio segundo como mucho, para no retrasar el pago.
      let ido = false
      const alTpv = () => {
        if (ido) return
        ido = true
        irAlTpv(r.pago)
      }
      medir('reserva_ir_a_pagar', {
        ...datosDePagina(window.location.pathname),
        donde: 'reserva-web',
        horas,
        value: (total || 0) / 100,
        currency: 'EUR',
        event_callback: alTpv,
        event_timeout: 500,
      })
      setTimeout(alTpv, 500)
    } catch (e) {
      setEnviando(false)
      if (e.datos?.errores) setErrores(e.datos.errores)
      if (e.datos?.error === 'ocupada') {
        setHora(null)
        setPaso(1)
        pedirJson(`/api/reservas/horas?fecha=${fecha}&horas=${horas}`).then((x) => setLibres(x.horas)).catch(() => {})
      }
      setAviso({ tipo: 'error', texto: e.message })
    }
  }

  const celdasMes = useMemo(() => {
    if (!mes) return []
    const lista = diasDelMes(mes)
    const huecos = (diaSemana(lista[0]) + 6) % 7 // lunes primero
    return [...Array(huecos).fill(null), ...lista]
  }, [mes])

  const [anio, numMes] = mes ? mes.split('-').map(Number) : [null, null]
  const primeraFinde = DURACIONES.find((d) => d.finde)
  const logo = <Link href="/" className="rsv-logo" aria-label="AR Studio, ir a la portada"><Logo ancho={124} /></Link>
  const alerta = aviso && <p className={`rsv-alerta${aviso.tipo === 'error' ? ' is-error' : ''}`}>{aviso.texto}</p>

  // ---------- 1. Duración, día y hora ----------
  if (paso === 1) {
    return (
      <div className="rsv-rejilla rsv-rejilla--12" ref={refArriba}>
        <section className="rsv-caja">
          {logo}
          <p className="rsv-ante">Valencia · luz natural · de {HORARIO.laborable.abre} a {HORARIO.laborable.cierra}</p>
          <h1 className="rsv-t1">Reserva el <b>estudio</b></h1>
          <p className="rsv-intro">Elige cuántas horas necesitas, el día y la hora. Pagas online y te llega la confirmación al momento.</p>
          <p className="rsv-rot">¿Cuántas horas?</p>
          <ul className="rsv-durs">
            {DURACIONES.map((d) => (
              <li key={d.horas}>
                <button type="button" className={horas === d.horas ? 'is-activo' : ''} onClick={() => elegirDuracion(d.horas)} aria-pressed={horas === d.horas}>
                  <b>{d.horas} h</b>
                  <span>{formatoEuros(d.laborable)}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="rsv-nota">IVA incluido. Sábados, domingos y festivos, desde {primeraFinde.horas} h ({primeraFinde.horas} h: {formatoEuros(primeraFinde.finde)}).</p>
        </section>

        <section className={`rsv-caja${horas ? '' : ' is-cerrado'}`} ref={refDia}>
          <div className="rsv-caja__cab">
            <h2 className="rsv-t2">Elige día y hora</h2>
            <span className="rsv-peq rsv-muted">{mes ? `${mayus(nombreMes(numMes))} · hora de Madrid` : ''}</span>
          </div>
          {!horas && <p className="rsv-nota">Primero, elige cuántas horas.</p>}
          {horas && mes && (
            <div className="rsv-dia-hora">
              <div className="rsv-cal">
                <div className="rsv-mes">
                  <button type="button" aria-label="Mes anterior" disabled={!hoy || mes <= hoy.slice(0, 7)} onClick={() => setMes(moverMes(mes, -1))}>‹</button>
                  <p>{nombreMes(numMes)} {anio}</p>
                  <button type="button" aria-label="Mes siguiente" disabled={!ultimoDia || mes >= ultimoDia.slice(0, 7)} onClick={() => setMes(moverMes(mes, 1))}>›</button>
                </div>
                <div className="rsv-semana">{SEMANA.map((x) => <span key={x}>{x}</span>)}</div>
                <div className="rsv-dias">
                  {celdasMes.map((f, i) => {
                    if (!f) return <span key={`v${i}`} />
                    const n = dias[f] || 0
                    const finde = [0, 6].includes(diaSemana(f)) || festivos.includes(f)
                    const clases = ['rsv-d', n ? 'is-libre' : 'is-lleno', finde ? 'is-finde' : '', fecha === f ? 'is-elegido' : ''].join(' ')
                    return n ? (
                      <button key={f} type="button" className={clases} onClick={() => { setFecha(f); setHora(null); setPrecioDia(null) }} aria-label={textoFecha(f)}>
                        {Number(f.slice(8))}
                      </button>
                    ) : (
                      <span key={f} className={clases}>{Number(f.slice(8))}</span>
                    )
                  })}
                </div>
                <p className="rsv-cargando">{cargandoDias ? 'Buscando huecos…' : !Object.values(dias).some(Boolean) ? 'No quedan huecos este mes.' : horas >= 4 ? 'Los días con punto son fin de semana o festivo: tienen precio de fin de semana.' : ''}</p>
              </div>

              <div className="rsv-horas-col">
                {!fecha ? (
                  <p className="rsv-nota">Elige un día con hueco en el calendario.</p>
                ) : (
                  <>
                    <p className="rsv-peq rsv-fuerte">{textoDia(fecha)} · {horas} horas</p>
                    {libres === null ? (
                      <p className="rsv-cargando">Cargando horas…</p>
                    ) : libres.length === 0 ? (
                      <p className="rsv-cargando">Ese día ya no queda hueco de {horas} horas.</p>
                    ) : (
                      <div className="rsv-horas">
                        {libres.map((h) => (
                          <button key={h} type="button" className={hora === h ? 'is-activo' : ''} onClick={() => elegirHora(h)} aria-pressed={hora === h}>{h}</button>
                        ))}
                      </div>
                    )}
                    {hora && <p className="rsv-peq rsv-franja">De <b>{hora} a {finDe(hora, horas)}</b>{precio != null ? ` · ${formatoEuros(precio)}` : ''}</p>}
                  </>
                )}
                {alerta}
                <button type="button" className="rsv-btn rsv-btn--p rsv-btn--ancho" disabled={!puedeSeguir} onClick={() => irAPaso(2)}>Siguiente: tus datos</button>
                <p className="rsv-nota">Luego, las preguntas de siempre y pagas con tarjeta o Bizum. La hora se te guarda {REGLAS.minutosRetencionPago} minutos mientras pagas.</p>
              </div>
            </div>
          )}
          <p className="rsv-nota rsv-nota--pie">Entre una reserva y otra dejamos {REGLAS.margenEntreReservasMin} minutos para preparar el estudio. Se reserva con al menos {REGLAS.antelacionMinimaHoras} horas de antelación; para antes, escríbenos por <a href={`https://wa.me/${ESTUDIO.whatsapp}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>.</p>
        </section>
      </div>
    )
  }

  // ---------- 2. Tus datos y el pago ----------
  return (
    <div className="rsv-rejilla rsv-rejilla--21" ref={refArriba}>
      <section className="rsv-caja">
        {logo}
        <p className="rsv-ante">Paso 2 de 2 · {horas} horas · {fecha ? textoDia(fecha) : ''}{franja ? `, de ${hora} a ${finDe(hora, horas)}` : ''}</p>
        <h1 className="rsv-t1">Tus <b>datos</b></h1>
        <div className="rsv-form">
          <Campo etiqueta="Nombre" error={errores.nombre}>
            <input value={cliente.nombre} onChange={(e) => cambiar('nombre', e.target.value)} autoComplete="given-name" />
          </Campo>
          <Campo etiqueta="Apellidos" error={errores.apellidos}>
            <input value={cliente.apellidos} onChange={(e) => cambiar('apellidos', e.target.value)} autoComplete="family-name" />
          </Campo>
          <Campo etiqueta="Correo electrónico" error={errores.email}>
            <input type="email" value={cliente.email} onChange={(e) => cambiar('email', e.target.value)} autoComplete="email" inputMode="email" />
          </Campo>
          <Campo etiqueta="WhatsApp" error={errores.telefono}>
            <input type="tel" value={cliente.telefono} onChange={(e) => cambiar('telefono', e.target.value)} autoComplete="tel" placeholder="+34" />
          </Campo>

          <Pregunta etiqueta="¿Qué vas a hacer en el estudio?" error={errores.actividad}>
            <div className="rsv-chips" role="radiogroup">
              {ACTIVIDADES.map((a) => (
                <label key={a} className={`rsv-chip${cliente.actividad === a ? ' is-activo' : ''}`}>
                  <input type="radio" name="actividad" checked={cliente.actividad === a} onChange={() => cambiar('actividad', a)} /> {a}
                </label>
              ))}
            </div>
          </Pregunta>

          <Pregunta etiqueta="¿Vas a usar alguno de nuestros fondos?" nota={cliente.fondos !== 'no' ? TEXTO_FONDOS : null} error={errores.fondos || errores.fondoMetros}>
            <div className="rsv-chips" role="radiogroup">
              {FONDOS.map((f) => (
                <label key={f.id} className={`rsv-chip${cliente.fondos === f.id ? ' is-activo' : ''}`}>
                  <input type="radio" name="fondos" checked={cliente.fondos === f.id} onChange={() => elegirFondo(f.id)} /> {f.texto}
                </label>
              ))}
            </div>
            {coloresFondo.map((color) => (
              <div key={color} className="rsv-metros">
                <p>¿Cuántos metros del fondo {color}?</p>
                <div className="rsv-chips" role="radiogroup">
                  {FONDO_METROS.map((n) => (
                    <label key={n} className={`rsv-chip${cliente.fondoMetros?.[color] === n ? ' is-activo' : ''}`}>
                      <input type="radio" name={`metros-${color}`} checked={cliente.fondoMetros?.[color] === n} onChange={() => elegirMetros(color, n)} /> {n} m · {formatoEuros(n * FONDO_METRO_CENT)}
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </Pregunta>

          <Pregunta etiqueta="¿Vas a usar algo de nuestro equipo?" nota={TEXTO_EQUIPO} error={errores.equipo}>
            <div className="rsv-chips">
              {EQUIPO_DISPONIBLE.map((q) => (
                <label key={q.id} className={`rsv-chip${cliente.equipo.includes(q.id) ? ' is-activo' : ''}`}>
                  <input type="checkbox" checked={cliente.equipo.includes(q.id)} onChange={() => alternarEquipo(q.id)} /> {q.texto}
                </label>
              ))}
            </div>
          </Pregunta>

          <Campo etiqueta="¿Algo que debamos saber? (opcional)" ancho>
            <textarea value={cliente.comentarios} onChange={(e) => cambiar('comentarios', e.target.value)} maxLength={1000} rows={3} />
          </Campo>

          <div className="rsv-ancho">
            <label className={`rsv-check${cliente.quiereFactura ? ' is-activo' : ''}`}>
              <input type="checkbox" checked={cliente.quiereFactura} onChange={(e) => cambiar('quiereFactura', e.target.checked)} />
              <i aria-hidden="true" />
              <span>Quiero factura con mis datos (nombre, NIF y dirección)</span>
            </label>
            {!cliente.quiereFactura && <small className="rsv-nota">Si no, te enviamos la factura simplificada (el ticket). Puedes pedir la completa después desde tu reserva.</small>}
          </div>
          {cliente.quiereFactura && (
            <>
              <Campo etiqueta="Nombre o razón social" error={errores.facturaNombre}>
                <input value={cliente.factura.nombre} onChange={(e) => cambiarFactura('nombre', e.target.value)} autoComplete="organization" />
              </Campo>
              <Campo etiqueta="NIF o CIF" error={errores.facturaNif}>
                <input value={cliente.factura.nif} onChange={(e) => cambiarFactura('nif', e.target.value)} />
              </Campo>
              <Campo etiqueta="Dirección de facturación" error={errores.facturaDireccion} ancho>
                <input value={cliente.factura.direccion} onChange={(e) => cambiarFactura('direccion', e.target.value)} autoComplete="street-address" />
              </Campo>
            </>
          )}

          <div className="rsv-ancho">
            <label className={`rsv-check${cliente.aceptaCondiciones ? ' is-activo' : ''}`}>
              <input type="checkbox" checked={cliente.aceptaCondiciones} onChange={(e) => cambiar('aceptaCondiciones', e.target.checked)} />
              <i aria-hidden="true" />
              <span>He leído y acepto las <Link href="/condiciones" target="_blank">condiciones del estudio</Link> (normas, horas extra y cancelaciones) y la <Link href="/privacidad" target="_blank">política de privacidad</Link>.</span>
            </label>
            {errores.aceptaCondiciones && <span className="rsv-error">{errores.aceptaCondiciones}</span>}
          </div>
        </div>
      </section>

      <aside className="rsv-caja rsv-resumen">
        <div className="rsv-caja__cab">
          <h2 className="rsv-t2">Tu reserva</h2>
          <button type="button" className="rsv-enl" onClick={() => irAPaso(1)}>Cambiar ↗</button>
        </div>
        <ul className="rsv-filas">
          <li><span>Duración</span><strong>{horas} horas</strong></li>
          <li><span>Día</span><strong>{fecha ? textoDia(fecha) : '—'}</strong></li>
          <li><span>Hora</span><strong>{franja || '—'}</strong></li>
        </ul>
        <ul className="rsv-carrito">
          <li><span>Estudio · {horas} horas</span><b>{formatoEuros(precio)}</b></li>
          {fondo > 0 && <li><span>{textoFondo(cliente.fondos, cliente.fondoMetros)}</span><b>{formatoEuros(fondo)}</b></li>}
          {cliente.equipo.map((id) => <li key={id}><span>{textoEquipo(id)}</span><b className="is-incl">Incluido</b></li>)}
        </ul>
        <div className="rsv-total"><span>Total con IVA</span><b>{total != null ? formatoEuros(total) : '—'}</b></div>
        {alerta}
        <button type="button" className="rsv-btn rsv-btn--p rsv-btn--ancho rsv-btn--alto" disabled={!listo || enviando} onClick={pagar}>
          {enviando ? 'Abriendo el pago…' : `Pagar ${formatoEuros(total)}`}
        </button>
        <p className="rsv-nota">
          {listo ? 'Pagarás en la pasarela segura del banco, con tarjeta o Bizum. ' : 'Rellena tus datos y acepta las condiciones para pagar. '}
          Guardamos tu hora {REGLAS.minutosRetencionPago} minutos mientras pagas.
        </p>
      </aside>
    </div>
  )
}
