// Armazón del panel del estudio, como la plataforma de AR Academy (tema Precisión) con los marrones
// del estudio: menú lateral por grupos (ordenador), barra marrón arriba y pestañas abajo (móvil),
// «Ocultar importes» para todo el panel y la cabecera de cada pantalla (antetítulo, título y acciones).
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
    ['/admin/movimientos', 'Finanzas', 'euro'],
  ]],
  ['Estudio', [
    ['/admin/reservas', 'Reservas', 'cal', 'reservasHoy'],
    ['/admin/miembros', 'Miembros', 'gente', 'miembros'],
  ]],
]
const AJUSTES = ['/admin/ajustes', 'Ajustes', 'ajustes']
export const MENU = [...MENU_GRUPOS.flatMap(([, items]) => items), AJUSTES]

// Las pantallas de Finanzas (cada una es su propia página y su pestaña)
const FINANZAS = GRUPOS.finanzas.pestanas.map((p) => p.href)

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

function Contador({ clave, valor }) {
  const t = textoContador(clave, valor)
  if (!t) return null
  const etiqueta = clave === 'reservasHoy' ? `${valor} ${valor === 1 ? 'reserva' : 'reservas'} hoy` : `${valor} por resolver`
  return <span className="adm-menu__contador" title={etiqueta}>{t}</span>
}

function leerCookieOculto() {
  if (typeof document === 'undefined') return false
  return new RegExp(`(?:^|;\\s*)${COOKIE_OCULTAR}=1(?:;|$)`).test(document.cookie)
}

// Orden de la barra del móvil (como la maqueta): Inicio, Reservas, Miembros, Finanzas y «Más»
const ORDEN_BARRA = ['/admin', '/admin/reservas', '/admin/miembros', '/admin/movimientos']

// Lo que va en la hoja «Más» del móvil (lo que no cabe en la barra de abajo)
const EN_HOJA = [AJUSTES, ['/admin/anadir', 'Añadir', 'mas']]

function HojaMas({ pathname, oculto, alternar, onCerrar, persona }) {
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
      <div ref={caja} className="adm-hoja" role="dialog" aria-modal="true" aria-label="Más secciones">
        <div className="adm-hoja__asa" aria-hidden="true" />
        {persona && (
          <div className="adm-hoja__yo">
            <span className="adm-avatar" aria-hidden="true">{persona.iniciales || 'AR'}</span>
            <span><b>{persona.nombre}</b><small>{persona.compartida ? 'Contraseña compartida' : persona.email}</small></span>
          </div>
        )}
        {EN_HOJA.map(([href, texto, icono]) => (
          <Link key={href} href={href} onClick={onCerrar} aria-current={href === '/admin/anadir' ? (pathname === href ? 'page' : undefined) : rutaActiva(href, pathname) ? 'page' : undefined}>
            <Icono nombre={icono} />{texto}
          </Link>
        ))}
        <button type="button" onClick={() => { alternar(); onCerrar() }}>
          <Icono nombre={oculto ? 'ojoNo' : 'ojo'} />{oculto ? 'Enseñar importes' : 'Ocultar importes'}
        </button>
        <form method="POST" action="/api/admin/logout">
          <button type="submit"><Icono nombre="salir" />Salir del panel</button>
        </form>
      </div>
    </>
  )
}

// clase: una clase más en la raíz, para que una página ajuste solo su propio diseño
// sinCabecera: la pantalla pinta su propia cabecera (título y acciones)
export default function Panel({ titulo, sub, children, acciones, clase, ocultoInicial, sinCabecera = false, grupo }) {
  const { pathname } = useRouter()
  const contadores = useContadores()
  const persona = contadores.persona || null
  const [oculto, setOculto] = useState(Boolean(ocultoInicial))
  const [mas, setMas] = useState(false)
  const g = grupo ? GRUPOS[grupo] : null

  useEffect(() => {
    if (ocultoInicial === undefined) setOculto(leerCookieOculto())
  }, [ocultoInicial])

  const alternar = useCallback(() => {
    setOculto((antes) => {
      const nuevo = !antes
      document.cookie = `${COOKIE_OCULTAR}=${nuevo ? '1' : '0'}; path=/admin; max-age=31536000; samesite=lax`
      return nuevo
    })
  }, [])
  const control = useMemo(() => ({ oculto, alternar }), [oculto, alternar])
  const cerrarMas = useCallback(() => setMas(false), [])
  const masActivo = rutaActiva('/admin/ajustes', pathname) || pathname === '/admin/anadir'

  const ojo = (cl) => (
    <button type="button" className={cl} onClick={alternar} aria-pressed={oculto} aria-label={oculto ? 'Enseñar importes' : 'Ocultar importes'} title={oculto ? 'Enseñar importes' : 'Ocultar importes'}>
      <Icono nombre={oculto ? 'ojoNo' : 'ojo'} />
    </button>
  )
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
        <meta name="theme-color" content="#4b3828" />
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
              <Link href="/admin/anadir" className="adm-lateral__anadir" aria-current={pathname === '/admin/anadir' ? 'page' : undefined}>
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
                <div className="adm-perfil">
                  <span className="adm-avatar" aria-hidden="true">{persona?.iniciales || 'AR'}</span>
                  <span className="adm-perfil__texto">
                    <b>{persona ? persona.nombre : ' '}</b>
                    <span title={persona?.email || undefined}>{persona ? (persona.compartida ? 'Contraseña compartida' : persona.email) : ' '}</span>
                  </span>
                  {ojo('adm-boton-ojo')}
                  <form method="POST" action="/api/admin/logout">
                    <button type="submit" className="adm-boton-ojo" aria-label="Salir del panel" title="Salir del panel"><Icono nombre="salir" /></button>
                  </form>
                </div>
              </div>
            </aside>

            <div className="adm-columna">
              {/* Móvil: barra de arriba (marrón, logo e iconos en beige) */}
              <header className="adm-cab-movil">
                <Link href="/admin" className="adm-cab-movil__marca" aria-label="AR Studio · Inicio"><Logo ancho={93} /></Link>
                <div className="adm-cab-movil__iconos">
                  <Link href="/admin/anadir" className="adm-boton-ojo" aria-label="Añadir" title="Añadir"><Icono nombre="mas" /></Link>
                  {ojo('adm-boton-ojo')}
                  <button type="button" className="adm-cab-movil__yo" onClick={() => setMas(true)} aria-haspopup="dialog" aria-label="Más: ajustes, importes y salir">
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
                  {clave === 'miembros' && contadores.miembros > 0 && <span className="adm-barra-inf__punto" aria-label={`${contadores.miembros} por resolver`} />}
                </Link>
              ))}
              <button type="button" onClick={() => setMas(true)} aria-haspopup="dialog" aria-expanded={mas} aria-current={masActivo ? 'page' : undefined}>
                <Icono nombre="menu" /><span>Más</span>
              </button>
            </nav>
            {mas && <HojaMas pathname={pathname} oculto={oculto} alternar={alternar} onCerrar={cerrarMas} persona={persona} />}
          </div>
        </ImportesOcultos.Provider>
      </ControlImportes.Provider>
      </PersonaPanel.Provider>
    </>
  )
}
