// Armazón del panel del estudio, como el marco de la gestión de AR Academy (components/marco/MarcoEquipo)
// con los marrones del estudio. Ordenador: menú lateral con «Buscar» (⌘K), «Añadir», los apartados por
// grupos y, al pie, la persona, que abre su menú (ocultar importes, su cuenta y salir). Móvil: barra
// marrón arriba con lupa, campana (punto rojo si hay algo por revisar) y la inicial, que abre la hoja
// de la cuenta; pestañas abajo, con «Más» para el resto de apartados. También lleva «Ocultar importes»
// para todo el panel y la cabecera de cada pantalla (antetítulo, título y acciones).
//   <Panel titulo="Movimientos" sub="Todo lo que entra y sale, apunte a apunte." acciones={<Boton …/>}>…</Panel>
// grupo: 'finanzas' | 'reservas' pone el título del grupo y sus pestañas (Movimientos | Mes a mes…);
//   titulo sigue siendo el de la pestaña del navegador («Movimientos · AR Studio»).
// ocultoInicial: lo que diga la cookie adm_ocultar en getServerSideProps (ocultoEnCookie), para que no
// parpadeen las cifras al cargar. Sin él, se lee la cookie en el navegador.
import Head from 'next/head'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'

import LetrasPlataforma from '../LetrasPlataforma'
import Icono from './ui/Icono'
import Logo from './ui/Logo'
import Pestanas, { GRUPOS } from './ui/Pestanas'
import { ImportesOcultos, ControlImportes, COOKIE_OCULTAR } from './ui/Importes'

// El menú, por grupos: [ruta, texto, icono, clave del contador]
export const MENU_GRUPOS = [
  ['Negocio', [
    ['/admin', 'Inicio', 'casa'],
    ['/admin/movimientos', 'Finanzas', 'euro', 'finanzas'],
  ]],
  ['Estudio', [
    ['/admin/reservas', 'Reservas', 'cal', 'reservasHoy'],
    ['/admin/miembros', 'Miembros', 'gente', 'miembros'],
  ]],
]
const AJUSTES = ['/admin/ajustes', 'Ajustes', 'ajustes']
export const MENU = [...MENU_GRUPOS.flatMap(([, items]) => items), AJUSTES]

// Lo que está a mano desde cualquier pantalla, fuera de los apartados
const BUSCAR = '/admin/buscar'
const POR_REVISAR = '/admin/por-revisar'
const ANADIR = '/admin/anadir'
const PERSONAS = '/admin/ajustes/personas'

// Las pantallas de Finanzas (cada una es su propia página y su pestaña)
// (con lo de Calendly de cada mes, que se abre desde Movimientos)
const FINANZAS = [...GRUPOS.finanzas.pestanas.map((p) => p.href), '/admin/ajustes/calendly']

export function rutaActiva(href, pathname) {
  if (href === '/admin') return pathname === '/admin'
  if (href === '/admin/reservas') return pathname.startsWith('/admin/reservas') || pathname.startsWith('/admin/reserva/') || pathname === '/admin/nueva'
  if (href === '/admin/movimientos') return FINANZAS.some((r) => pathname === r || pathname.startsWith(`${r}/`))
  if (href === '/admin/ajustes') return (pathname === href || pathname.startsWith(`${href}/`)) && !rutaActiva('/admin/movimientos', pathname)
  return pathname === href || pathname.startsWith(`${href}/`)
}

// Contadores del menú: se guardan entre pantallas para que no parpadeen al navegar
let contadoresGuardados = null

// Quién ha entrado (llega con los contadores): { nombre, email, iniciales, puedeDarAcceso, compartida } | null
const PersonaPanel = createContext(null)
export function usePersonaPanel() {
  return useContext(PersonaPanel)
}

function useContadores() {
  const [c, setC] = useState(contadoresGuardados)
  useEffect(() => {
    let vivo = true
    fetch('/api/admin/contadores', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!vivo || !d) return
        contadoresGuardados = d
        setC(d)
      })
      .catch(() => {})
    return () => { vivo = false }
  }, [])
  return c || {}
}

function textoContador(clave, n) {
  if (!n) return null
  if (clave === 'reservasHoy') return `${n} hoy`
  return String(n)
}

const cosas = (n) => `${n} ${n === 1 ? 'cosa' : 'cosas'} por revisar`

function Contador({ clave, valor }) {
  const t = textoContador(clave, valor)
  if (!t) return null
  const etiqueta = clave === 'reservasHoy' ? `${valor} ${valor === 1 ? 'reserva' : 'reservas'} hoy`
    : clave === 'finanzas' ? `${valor} ${valor === 1 ? 'aviso' : 'avisos'} por revisar`
      : `${valor} por resolver`
  return <span className="adm-menu__contador" title={etiqueta}>{t}</span>
}

function leerCookieOculto() {
  if (typeof document === 'undefined') return false
  return new RegExp(`(?:^|;\\s*)${COOKIE_OCULTAR}=1(?:;|$)`).test(document.cookie)
}

// Orden de la barra del móvil (como la maqueta): Inicio, Reservas, Miembros, Finanzas y «Más»
const ORDEN_BARRA = ['/admin', '/admin/reservas', '/admin/miembros', '/admin/movimientos']
// Los apartados de la barra que llevan punto rojo si tienen algo pendiente
const CON_PUNTO = ['miembros', 'finanzas']

// Lo que va en la hoja «Más» del móvil (lo que no cabe en la barra de abajo): [ruta, texto, icono, contador]
const EN_HOJA = [AJUSTES, [ANADIR, 'Añadir', 'mas'], [BUSCAR, 'Buscar', 'buscar'], [POR_REVISAR, 'Por revisar', 'campana', 'porRevisar']]

const segundaLinea = (persona) => (persona.compartida ? 'Contraseña compartida' : persona.email)

// El menú de la persona del ordenador: se cierra al pulsar fuera, con Escape y al cambiar de pantalla
function usePlegable(pathname) {
  const [abierto, setAbierto] = useState(false)
  const caja = useRef(null)
  useEffect(() => setAbierto(false), [pathname])
  useEffect(() => {
    if (!abierto) return undefined
    const fuera = (e) => {
      if (caja.current && !caja.current.contains(e.target)) setAbierto(false)
    }
    const tecla = (e) => {
      if (e.key !== 'Escape') return
      setAbierto(false)
      caja.current?.querySelector('[aria-haspopup="menu"]')?.focus()
    }
    document.addEventListener('mousedown', fuera)
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('mousedown', fuera)
      document.removeEventListener('keydown', tecla)
    }
  }, [abierto])
  return { abierto, setAbierto, caja }
}

// Hoja inferior del móvil (la de «Más» y la de la cuenta): foco atrapado, Escape y toque fuera
function Hoja({ etiqueta, onCerrar, children }) {
  const caja = useRef(null)
  useEffect(() => {
    const antes = document.activeElement
    document.documentElement.classList.add('adm-con-capa')
    caja.current?.querySelector('a, button')?.focus()
    const tecla = (e) => {
      if (e.key === 'Escape') onCerrar()
      if (e.key !== 'Tab' || !caja.current) return
      const f = [...caja.current.querySelectorAll('a, button')]
      if (!f.length) return
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus() }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus() }
    }
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('keydown', tecla)
      document.documentElement.classList.remove('adm-con-capa')
      if (antes && antes.isConnected && antes.focus) antes.focus()
    }
  }, [onCerrar])
  return (
    <>
      <div className="ui-capa-fondo" onClick={onCerrar} aria-hidden="true" />
      <div ref={caja} className="adm-hoja" role="dialog" aria-modal="true" aria-label={etiqueta}>
        <div className="adm-hoja__asa" aria-hidden="true" />
        {children}
      </div>
    </>
  )
}

// «Más»: los apartados que no caben en la barra de abajo
function HojaMas({ pathname, contadores, onCerrar }) {
  return (
    <Hoja etiqueta="Más secciones" onCerrar={onCerrar}>
      {EN_HOJA.map(([href, texto, icono, clave]) => (
        <Link key={href} href={href} onClick={onCerrar} aria-current={rutaActiva(href, pathname) ? 'page' : undefined}>
          <Icono nombre={icono} />{texto}
          {clave && contadores[clave] > 0 && <span className="adm-hoja__n" title={cosas(contadores[clave])}>{contadores[clave]}</span>}
        </Link>
      ))}
    </Hoja>
  )
}

// La cuenta (la inicial de arriba): quién eres, «Añadir», «Ocultar importes», tu cuenta y salir
function HojaCuenta({ pathname, persona, oculto, alternar, onCerrar }) {
  return (
    <Hoja etiqueta="Tu cuenta" onCerrar={onCerrar}>
      {persona && (
        <div className="adm-hoja__yo">
          <span className="adm-avatar" aria-hidden="true">{persona.iniciales || 'AR'}</span>
          <span><b>{persona.nombre}</b><small>{segundaLinea(persona)}</small></span>
        </div>
      )}
      <Link href={ANADIR} onClick={onCerrar} aria-current={pathname === ANADIR ? 'page' : undefined}>
        <Icono nombre="mas" />Añadir
      </Link>
      <button type="button" aria-pressed={oculto} onClick={() => { alternar(); onCerrar() }}>
        <Icono nombre={oculto ? 'ojoNo' : 'ojo'} />{oculto ? 'Enseñar importes' : 'Ocultar importes'}
      </button>
      {persona?.puedeDarAcceso && (
        <Link href={PERSONAS} onClick={onCerrar} aria-current={pathname === PERSONAS ? 'page' : undefined}>
          <Icono nombre="candado" />Personas con acceso
        </Link>
      )}
      <form method="POST" action="/api/admin/logout" className="adm-hoja__salir">
        <button type="submit"><Icono nombre="salir" />Salir del panel</button>
      </form>
    </Hoja>
  )
}

// clase: una clase más en la raíz, para que una página ajuste solo su propio diseño
// sinCabecera: la pantalla pinta su propia cabecera (título y acciones)
export default function Panel({ titulo, sub, children, acciones, clase, ocultoInicial, sinCabecera = false, grupo }) {
  const router = useRouter()
  const { pathname } = router
  const contadores = useContadores()
  const persona = contadores.persona || null
  const [oculto, setOculto] = useState(Boolean(ocultoInicial))
  const [hoja, setHoja] = useState(null) // 'mas' | 'cuenta' | null
  const [atajo, setAtajo] = useState('⌘K')
  const yo = usePlegable(pathname)
  const g = grupo ? GRUPOS[grupo] : null
  const porRevisar = contadores.porRevisar || 0

  useEffect(() => {
    if (ocultoInicial === undefined) setOculto(leerCookieOculto())
  }, [ocultoInicial])

  // ⌘K (o Ctrl+K) abre el buscador desde cualquier pantalla
  useEffect(() => {
    if (!/mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent || '')) setAtajo('Ctrl K')
    const tecla = (e) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || String(e.key).toLowerCase() !== 'k') return
      e.preventDefault()
      router.push(BUSCAR)
    }
    document.addEventListener('keydown', tecla)
    return () => document.removeEventListener('keydown', tecla)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const alternar = useCallback(() => {
    setOculto((antes) => {
      const nuevo = !antes
      document.cookie = `${COOKIE_OCULTAR}=${nuevo ? '1' : '0'}; path=/admin; max-age=31536000; samesite=lax`
      return nuevo
    })
  }, [])
  const control = useMemo(() => ({ oculto, alternar }), [oculto, alternar])
  const cerrarHoja = useCallback(() => setHoja(null), [])
  const masActivo = EN_HOJA.some(([href]) => rutaActiva(href, pathname))
  const cerrarYo = () => yo.setAbierto(false)

  const item = ([href, texto, icono, clave]) => (
    <Link key={href} href={href} className="adm-menu__item" aria-current={rutaActiva(href, pathname) ? 'page' : undefined}>
      <Icono nombre={icono} /><span>{texto}</span>
      {clave && <Contador clave={clave} valor={contadores[clave]} />}
    </Link>
  )

  return (
    <>
      <Head>
        <title>{`${titulo} · AR Studio`}</title>
        <meta name="robots" content="noindex, nofollow" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#594538" />
      </Head>
      <LetrasPlataforma />
      <PersonaPanel.Provider value={persona}>
      <ControlImportes.Provider value={control}>
        <ImportesOcultos.Provider value={oculto}>
          <div className={['adm', 'adm-app', oculto ? 'is-ocultos' : '', clase].filter(Boolean).join(' ')}>
            <a href="#contenido" className="adm-saltar">Saltar al contenido</a>

            {/* Ordenador: menú lateral */}
            <aside className="adm-lateral" aria-label="Menú del panel">
              <Link href="/admin" className="adm-lateral__marca" aria-label="AR Studio · Inicio">
                <Logo ancho={108} />
              </Link>
              <Link href={BUSCAR} className="adm-lateral__buscar" aria-current={rutaActiva(BUSCAR, pathname) ? 'page' : undefined} aria-keyshortcuts="Meta+K Control+K">
                <Icono nombre="buscar" /><span>Buscar</span><kbd>{atajo}</kbd>
              </Link>
              <Link href={ANADIR} className="adm-lateral__anadir" aria-current={pathname === ANADIR ? 'page' : undefined}>
                <Icono nombre="mas" /><span>Añadir</span>
              </Link>
              <nav className="adm-menu" aria-label="Secciones">
                {MENU_GRUPOS.map(([nombre, items]) => (
                  <div key={nombre} className="adm-menu__grupo">
                    <p className="adm-menu__titulo">{nombre}</p>
                    {items.map(item)}
                  </div>
                ))}
              </nav>
              <div className="adm-lateral__pie">
                <nav className="adm-menu" aria-label="Ajustes">{item(AJUSTES)}</nav>
                <div className="adm-yo" ref={yo.caja}>
                  {yo.abierto && (
                    <div className="adm-yo__menu" role="menu" aria-label="Tu cuenta">
                      <span className="adm-yo__titulo">{persona ? persona.nombre : 'Tu cuenta'}</span>
                      <button type="button" className="adm-yo__opcion" role="menuitemcheckbox" aria-checked={oculto} onClick={() => { alternar(); cerrarYo() }}>
                        <Icono nombre={oculto ? 'ojoNo' : 'ojo'} /><span>{oculto ? 'Enseñar importes' : 'Ocultar importes'}</span>
                      </button>
                      {persona?.puedeDarAcceso && (
                        <Link href={PERSONAS} className="adm-yo__opcion" role="menuitem" onClick={cerrarYo}>
                          <Icono nombre="candado" /><span>Personas con acceso</span>
                        </Link>
                      )}
                      <form method="POST" action="/api/admin/logout">
                        <button type="submit" className="adm-yo__opcion" role="menuitem"><Icono nombre="salir" /><span>Salir</span></button>
                      </form>
                    </div>
                  )}
                  <button type="button" className="adm-yo__boton" aria-haspopup="menu" aria-expanded={yo.abierto} title="Tu cuenta" onClick={() => yo.setAbierto((x) => !x)}>
                    <span className="adm-avatar" aria-hidden="true">{persona?.iniciales || 'AR'}</span>
                    <span className="adm-yo__texto">
                      <b>{persona ? persona.nombre : ' '}</b>
                      <small>{persona ? segundaLinea(persona) : ' '}</small>
                    </span>
                    <Icono nombre="abajo" />
                  </button>
                </div>
              </div>
            </aside>

            <div className="adm-columna">
              {/* Móvil: barra de arriba (marrón, logo e iconos en beige): lupa, campana y la inicial */}
              <header className="adm-cab-movil">
                <Link href="/admin" className="adm-cab-movil__marca" aria-label="AR Studio · Inicio"><Logo ancho={93} /></Link>
                <div className="adm-cab-movil__iconos">
                  <Link href={BUSCAR} className="adm-boton-ojo" aria-label="Buscar" title="Buscar" aria-current={rutaActiva(BUSCAR, pathname) ? 'page' : undefined}>
                    <Icono nombre="buscar" />
                  </Link>
                  <Link href={POR_REVISAR} className="adm-boton-ojo adm-cab-movil__campana" aria-label={porRevisar ? `Por revisar: ${porRevisar} ${porRevisar === 1 ? 'cosa' : 'cosas'}` : 'Por revisar'} title="Por revisar" aria-current={rutaActiva(POR_REVISAR, pathname) ? 'page' : undefined}>
                    <Icono nombre="campana" />
                    {porRevisar > 0 && <span className="adm-cab-movil__punto" aria-hidden="true" />}
                  </Link>
                  <button type="button" className="adm-cab-movil__yo" onClick={() => setHoja('cuenta')} aria-haspopup="dialog" aria-expanded={hoja === 'cuenta'} aria-label="Tu cuenta: añadir, importes y salir">
                    <span aria-hidden="true">{persona?.iniciales ? persona.iniciales.slice(0, 2) : 'AR'}</span>
                  </button>
                </div>
              </header>

              <main id="contenido" className="adm__cuerpo adm-contenido">
                {!sinCabecera && (
                  <div className="adm__cabecera">
                    <div className="adm__titulos">
                      {sub && <p className="adm__ante">{sub}</p>}
                      <h1>{g ? g.titulo : titulo}</h1>
                    </div>
                    {acciones && <div className="adm__acciones">{acciones}</div>}
                  </div>
                )}
                {g && <Pestanas grupo={grupo} />}
                {children}
              </main>
            </div>

            {/* Móvil: pestañas de abajo */}
            <nav className="adm-barra-inf" aria-label="Menú del móvil">
              {MENU_GRUPOS.flatMap(([, items]) => items).sort((a, b) => ORDEN_BARRA.indexOf(a[0]) - ORDEN_BARRA.indexOf(b[0])).map(([href, texto, icono, clave]) => (
                <Link key={href} href={href} aria-current={rutaActiva(href, pathname) ? 'page' : undefined}>
                  <Icono nombre={icono} /><span>{texto}</span>
                  {CON_PUNTO.includes(clave) && contadores[clave] > 0 && <span className="adm-barra-inf__punto" aria-label={`${contadores[clave]} por resolver`} />}
                </Link>
              ))}
              <button type="button" onClick={() => setHoja('mas')} aria-haspopup="dialog" aria-expanded={hoja === 'mas'} aria-current={masActivo ? 'page' : undefined}>
                <Icono nombre="menu" /><span>Más</span>
              </button>
            </nav>
            {hoja === 'mas' && <HojaMas pathname={pathname} contadores={contadores} onCerrar={cerrarHoja} />}
            {hoja === 'cuenta' && <HojaCuenta pathname={pathname} persona={persona} oculto={oculto} alternar={alternar} onCerrar={cerrarHoja} />}
          </div>
        </ImportesOcultos.Provider>
      </ControlImportes.Provider>
      </PersonaPanel.Provider>
    </>
  )
}
