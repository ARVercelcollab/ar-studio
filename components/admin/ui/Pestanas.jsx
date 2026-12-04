// Pestañas bajo el título (como «Resumen | Movimientos | Mes a mes…» de la plataforma): cada pestaña
// es su propia página; la de la página abierta va subrayada en marrón.
//   <Panel grupo="finanzas" …> las pone solas · <Pestanas grupo="reservas" /> · <Pestanas items={[…]} />
import Link from 'next/link'
import { useRouter } from 'next/router'

// Los grupos de pantallas que van juntos bajo un mismo título del menú
export const GRUPOS = {
  finanzas: {
    titulo: 'Finanzas',
    etiqueta: 'Apartados de Finanzas',
    pestanas: [
      { href: '/admin/movimientos', texto: 'Movimientos' },
      { href: '/admin/mes-a-mes', texto: 'Mes a mes' },
      { href: '/admin/impuestos', texto: 'Impuestos' },
      { href: '/admin/ajustes/fijos', texto: 'Gastos fijos' },
    ],
  },
  reservas: {
    titulo: 'Reservas',
    etiqueta: 'Vista de las reservas',
    pestanas: [
      { href: '/admin/reservas', texto: 'Calendario', exacta: true },
      { href: '/admin/reservas/lista', texto: 'Lista' },
      { href: '/admin/reservas/clientes', texto: 'Clientes' },
    ],
  },
}

const abierta = (p, pathname) => (p.exacta ? pathname === p.href : pathname === p.href || pathname.startsWith(`${p.href}/`))

export default function Pestanas({ grupo, items, etiqueta, className = '' }) {
  const { pathname } = useRouter()
  const g = grupo ? GRUPOS[grupo] : null
  const lista = items || g?.pestanas || []
  return (
    <nav className={`ui-pestanas${className ? ` ${className}` : ''}`} aria-label={etiqueta || g?.etiqueta || 'Apartados'}>
      {lista.map((p) => (
        <Link key={p.href} href={p.href} scroll={false} aria-current={abierta(p, pathname) ? 'page' : undefined}>
          {p.texto}
          {p.n != null && <span className="ui-pestanas__n">{p.n}</span>}
        </Link>
      ))}
    </nav>
  )
}
