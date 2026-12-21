// Buscar (/admin/buscar): una caja que busca a la vez en clientes, reservas, miembros, facturas y
// movimientos, con resultados mientras se escribe. Acepta ?q=… (el ⌘K del menú y la lupa del móvil
// llevan aquí). Lógica en lib/admin/buscar.js; la ruta que contesta mientras se escribe, en
// pages/api/admin/buscar.js. Estilos en styles/admin/_buscar.scss.
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useEffect, useRef, useState } from 'react'
import Panel from '../../components/admin/Panel'
import { Tarjeta, Etiqueta, Icono, Vacio, Buscador, Chips, ocultoEnCookie, useImportesOcultos } from '../../components/admin/ui'
import { fechaCorta, euros, plural } from '../../components/admin/reservas/comun'
import { redirigirSiNoAdmin } from '../../lib/admin/auth'
import { buscar, sugerencias } from '../../lib/admin/buscar'
import { buscable, GRUPOS, LIMITE_POR_GRUPO } from '../../lib/admin/buscar-vista'

const DEBOUNCE_MS = 250
const limpiar = (t) => t.replace(/\s+/g, ' ').trim().slice(0, 80)

// título y, si la pantalla de ese apartado ya busca por ?q=, adónde ir a verlos todos
const TEXTOS = {
  clientes: { titulo: 'Clientes', todos: (q) => `/admin/reservas/clientes?q=${encodeURIComponent(q)}` },
  reservas: { titulo: 'Reservas', todos: (q) => `/admin/reservas/lista?q=${encodeURIComponent(q)}&estado=todas` },
  miembros: { titulo: 'Miembros' },
  facturas: { titulo: 'Facturas' },
  movimientos: { titulo: 'Movimientos' },
}

const VACIOS = Object.fromEntries(GRUPOS.map((g) => [g, { items: [], hayMas: false }]))
const sinResultados = (q) => ({ q, total: 0, grupos: VACIOS })

function Fila({ it }) {
  const contenido = (
    <>
      <span className="bus-fila__texto">
        <span className="bus-fila__titulo">{it.titulo}</span>
        {it.sub && <span className="bus-fila__sub">{it.sub}</span>}
      </span>
      <span className="bus-fila__lado">
        {it.importeCent != null && <span className="bus-fila__importe ui-imp">{euros(it.importeCent)}</span>}
        <span className="bus-fila__meta">
          {it.fecha && <time dateTime={it.fecha}>{fechaCorta(it.fecha, { anio: true })}</time>}
          {it.etiqueta && <Etiqueta tono={it.etiqueta[1]}>{it.etiqueta[0]}</Etiqueta>}
        </span>
      </span>
      <Icono nombre="der" />
    </>
  )
  // Una factura sin ficha se abre en su PDF (otra pestaña); el resto, dentro del panel
  return it.externo
    ? <a className="bus-fila" href={it.href} target="_blank" rel="noopener noreferrer">{contenido}</a>
    : <Link className="bus-fila" href={it.href}>{contenido}</Link>
}

function Grupo({ clave, grupo, q }) {
  const t = TEXTOS[clave]
  const n = grupo.items.length
  return (
    <Tarjeta
      className="bus-grupo"
      aria-labelledby={`bus-${clave}`}
      titulo={<span id={`bus-${clave}`}>{t.titulo}</span>}
      nota={grupo.hayMas ? `Los ${LIMITE_POR_GRUPO} más recientes` : plural(n, 'resultado', 'resultados')}
      pie={grupo.hayMas && t.todos ? <Link href={t.todos(q)} className="bus-grupo__todos">Ver todos en {t.titulo} <Icono nombre="der" /></Link> : null}
    >
      <ul className="bus-lista">
        {grupo.items.map((it) => <li key={it.id}><Fila it={it} /></li>)}
      </ul>
      {grupo.hayMas && !t.todos && <p className="bus-grupo__mas">Hay más: escribe algo más para afinar.</p>}
    </Tarjeta>
  )
}

function Ayuda({ sugeridas: todas, alElegir, sinNada }) {
  // Con «Ocultar importes» no se enseña ningún importe, tampoco como ejemplo
  const ocultos = useImportesOcultos()
  const sugeridas = ocultos ? todas.filter((s) => s.tipo !== 'un importe') : todas
  return (
    <Tarjeta className="bus-ayuda">
      <Vacio icono="buscar" texto={sinNada ? 'No hay nada con eso.' : 'Escribe para buscar en todo el panel.'}>
        <p className="bus-ayuda__texto">
          {sinNada ? 'Prueba con otra parte del nombre, el teléfono sin espacios, el código de la reserva o factura, o el importe con coma.' : 'Busca por nombre, correo, teléfono, código de reserva (AR-…), número de factura (AR-S-…, AR-W-…, AR-M-…), concepto o importe.'}
        </p>
        {sugeridas.length > 0 && (
          <>
            <p className="bus-ayuda__titulo">Prueba con</p>
            <Chips>
              {sugeridas.map((s) => (
                <button key={s.tipo} type="button" className="ui-chip bus-sugerencia" onClick={() => alElegir(s.texto)}>
                  <span className="bus-sugerencia__tipo">{s.tipo}</span> {s.texto}
                </button>
              ))}
            </Chips>
          </>
        )}
      </Vacio>
    </Tarjeta>
  )
}

export default function PaginaBuscar({ q: qInicial, resultado: inicial, sugeridas, oculto }) {
  const router = useRouter()
  const [q, setQ] = useState(qInicial)
  const [res, setRes] = useState(inicial)
  const [cargando, setCargando] = useState(false)
  const [fallo, setFallo] = useState(false)
  const puestaEnUrl = useRef(qInicial)
  const peticion = useRef(0)

  // Si llegan con otro ?q= (⌘K, la lupa del móvil) estando ya en esta pantalla, se pone en la caja
  const qUrl = typeof router.query.q === 'string' ? router.query.q : ''
  useEffect(() => {
    if (!router.isReady || qUrl === puestaEnUrl.current) return
    puestaEnUrl.current = qUrl
    setQ(qUrl)
  }, [qUrl, router.isReady])

  // Busca al dejar de escribir (con espera) y deja la búsqueda en la dirección, sin recargar
  useEffect(() => {
    const limpio = limpiar(q)
    const n = ++peticion.current
    if (!buscable(limpio)) {
      setRes(sinResultados(limpio))
      setCargando(false)
      setFallo(false)
      if (puestaEnUrl.current !== limpio) {
        puestaEnUrl.current = limpio
        router.replace(limpio ? { pathname: '/admin/buscar', query: { q: limpio } } : '/admin/buscar', undefined, { shallow: true })
      }
      return undefined
    }
    if (res.q === limpio && !fallo) return undefined
    const ctl = new AbortController()
    setCargando(true)
    const espera = setTimeout(async () => {
      try {
        const r = await fetch(`/api/admin/buscar?q=${encodeURIComponent(limpio)}`, { credentials: 'same-origin', signal: ctl.signal })
        if (r.status === 401) { window.location.href = '/admin/login'; return }
        if (!r.ok) throw new Error('fallo')
        const d = await r.json()
        if (n !== peticion.current) return
        setRes(d)
        setFallo(false)
        setCargando(false)
        if (puestaEnUrl.current !== limpio) {
          puestaEnUrl.current = limpio
          router.replace({ pathname: '/admin/buscar', query: { q: limpio } }, undefined, { shallow: true })
        }
      } catch (e) {
        if (e.name === 'AbortError' || n !== peticion.current) return
        setFallo(true)
        setCargando(false)
      }
    }, DEBOUNCE_MS)
    return () => { clearTimeout(espera); ctl.abort() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q])

  const limpio = limpiar(q)
  const hayBusqueda = buscable(limpio)
  const hayResultados = res.total > 0
  const enviar = (e) => {
    e.preventDefault()
    // Intro abre el primer resultado
    const primero = GRUPOS.map((g) => res.grupos[g].items[0]).find(Boolean)
    if (primero && res.q === limpio) {
      if (primero.externo) window.open(primero.href, '_blank', 'noopener')
      else router.push(primero.href)
    }
  }

  return (
    <Panel
      titulo="Buscar"
      sub={hayBusqueda && res.q === limpio && !cargando ? `«${limpio}» · ${plural(res.total, 'resultado', 'resultados')}` : 'Clientes, reservas, miembros, facturas y movimientos.'}
      ocultoInicial={oculto}
    >
      <form role="search" className="bus-caja" onSubmit={enviar}>
        <Buscador
          valor={q}
          onCambio={setQ}
          placeholder="Nombre, teléfono, AR-… o importe (96,80)"
          etiqueta="Buscar en todo el panel"
          autoFocus
          autoComplete="off"
          enterKeyHint="search"
          maxLength={80}
        />
      </form>
      <div className="ui-solo-lector" role="status" aria-live="polite">
        {cargando ? 'Buscando…' : hayBusqueda && res.q === limpio ? plural(res.total, 'resultado', 'resultados') : ''}
      </div>

      {fallo && (
        <p className="bus-error" role="alert">
          No se ha podido buscar ahora. <button type="button" className="bus-error__boton" onClick={() => { setFallo(false); setRes(sinResultados('')) }}>Reintentar</button>
        </p>
      )}

      {!hayBusqueda ? (
        <Ayuda sugeridas={sugeridas} alElegir={setQ} />
      ) : !hayResultados && res.q === limpio && !cargando && !fallo ? (
        <Ayuda sugeridas={sugeridas} alElegir={setQ} sinNada />
      ) : (
        <div className={`bus-resultados${cargando ? ' bus-resultados--cargando' : ''}`} aria-busy={cargando}>
          {GRUPOS.filter((g) => res.grupos[g].items.length > 0).map((g) => <Grupo key={g} clave={g} grupo={res.grupos[g]} q={res.q} />)}
        </div>
      )}
    </Panel>
  )
}

export async function getServerSideProps(ctx) {
  const redir = await redirigirSiNoAdmin(ctx)
  if (redir) return redir
  ctx.res.setHeader('Cache-Control', 'no-store')
  const q = (typeof ctx.query.q === 'string' ? ctx.query.q : '').replace(/\s+/g, ' ').trim().slice(0, 80)
  const resultado = buscable(q) ? await buscar(q) : sinResultados(q)
  return { props: { q, resultado, sugeridas: await sugerencias(), oculto: ocultoEnCookie(ctx.req) } }
}
