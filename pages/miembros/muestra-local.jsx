// SOLO EN ESTE ORDENADOR: el área de miembros con datos inventados, para revisar el diseño
// sin servidor ni sesión. ?caso=normal|sin-horas|impago|contrato|fianza|usada|pago-ko|pagos|
// pagos-pendiente|entrada|entrar|reservar|reservar-extra|cambiar. En producción y en Vercel no existe (404).
// El menú del área (Inicio, Reservar, Pagos) lleva a los casos de la muestra, no a las páginas de verdad.
import Head from 'next/head'
import Link from 'next/link'
import { useMemo } from 'react'
import Area, { avisoDeVuelta } from '../../components/miembros/Area'
import Entrada, { EntrarConEnlace } from '../../components/miembros/Entrada'
import Reservar from '../../components/miembros/Reservar'
import PaginaPagos from '../../components/miembros/Pagos'
import { RutasMiembro } from '../../components/miembros/Marco'
import { CASOS, apiMuestra } from '../../components/miembros/muestra'

const RUTAS_MUESTRA = {
  inicio: '/miembros/muestra-local?caso=normal',
  reservar: '/miembros/muestra-local?caso=reservar',
  pagos: '/miembros/muestra-local?caso=pagos',
}

export default function MuestraMiembros({ caso, datos }) {
  const api = useMemo(() => apiMuestra(caso), [caso])
  let pantalla
  if (caso === 'entrada') pantalla = <Entrada minutosEnlace={30} />
  else if (caso === 'entrar') pantalla = <EntrarConEnlace token="token-de-muestra-0000" />
  else if (['reservar', 'reservar-extra', 'cambiar'].includes(caso)) pantalla = <Reservar key={caso} {...datos} api={api} />
  else if (['pagos', 'pagos-pendiente'].includes(caso)) pantalla = <PaginaPagos key={caso} {...datos} />
  else pantalla = <Area key={caso} {...datos} aviso={caso === 'pago-ko' ? avisoDeVuelta({ pago: 'ko' }) : null} />
  return (
    <>
      <Head>
        <title>Muestra · Área de miembros</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <nav className="mbr-muestra" aria-label="Casos de la muestra">
        <span>Muestra (datos inventados):</span>
        {Object.entries(CASOS).map(([id, t]) => (
          <Link key={id} href={`/miembros/muestra-local?caso=${id}`} className={id === caso ? 'is-activo' : undefined}>{t}</Link>
        ))}
      </nav>
      <RutasMiembro.Provider value={RUTAS_MUESTRA}>{pantalla}</RutasMiembro.Provider>
    </>
  )
}

export async function getServerSideProps(ctx) {
  if (process.env.NODE_ENV === 'production' || process.env.VERCEL) return { notFound: true }
  const { datosMuestra, reservarMuestra } = await import('../../components/miembros/muestra')
  const { fechaMadrid } = await import('../../lib/reservas/tiempo')
  const caso = Object.keys(CASOS).includes(ctx.query.caso) ? ctx.query.caso : 'normal'
  const hoy = fechaMadrid(new Date())
  const datos = ['reservar', 'reservar-extra', 'cambiar'].includes(caso) ? reservarMuestra(caso, hoy) : datosMuestra(caso, hoy)
  return { props: { caso, datos: JSON.parse(JSON.stringify(datos)) } }
}
