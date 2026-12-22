// Submenú de Ajustes (chips como en el prototipo): vuelve al resumen y salta entre los apartados.
// Los gastos fijos ya no van aquí: son una pestaña de Finanzas (components/admin/ui/Pestanas.jsx).
import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { Icono } from '../ui'
import { usePersonaPanel } from '../Panel'

export const APARTADOS = [
  { href: '/admin/ajustes/reglas', texto: 'Precios y reglas' },
  { href: '/admin/ajustes/google', texto: 'Google Calendar' },
  { href: '/admin/ajustes/festivos', texto: 'Festivos' },
  { href: '/admin/ajustes/bloqueos', texto: 'Bloqueos' },
  { href: '/admin/ajustes/personas', texto: 'Personas con acceso', soloGestor: true },
  { href: '/admin/ajustes/agentes', texto: 'Agentes IA' },
  { href: '/admin/ajustes/historial', texto: 'Historial' },
]

export default function SubmenuAjustes() {
  const { pathname } = useRouter()
  const persona = usePersonaPanel()
  const apartados = APARTADOS.filter((a) => !a.soloGestor || persona?.puedeDarAcceso)
  // En el móvil es una fila que se desliza: el apartado en el que estás, siempre a la vista
  const nav = useRef(null)
  useEffect(() => {
    const n = nav.current
    const elegido = n?.querySelector('[aria-current]')
    if (elegido) n.scrollLeft = elegido.offsetLeft - n.offsetLeft - (n.clientWidth - elegido.offsetWidth) / 2
  }, [pathname, persona])
  return (
    <nav ref={nav} className="adm-ajustes__submenu" aria-label="Apartados de Ajustes">
      <Link href="/admin/ajustes" className="adm-ajustes__volver"><Icono nombre="izq" />Ajustes</Link>
      {apartados.map((a) => (
        <Link key={a.href} href={a.href} className="adm-ajustes__chip" aria-current={pathname === a.href ? 'page' : undefined}>{a.texto}</Link>
      ))}
    </nav>
  )
}
