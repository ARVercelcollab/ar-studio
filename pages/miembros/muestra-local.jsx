// SOLO EN ESTE ORDENADOR: el área de miembros con datos inventados, para revisar el diseño
// sin servidor ni sesión: /miembros/muestra-local?caso=<caso> (la lista, en CASOS de
// components/miembros/muestra.js; &limpia=1 quita la barra de los casos, para las capturas).
// Incluye el recorrido de alta (Hazte miembro en 3 pasos, la bienvenida, los primeros
// pasos y la fianza por Bizum o transferencia): sus botones van de un caso a otro con una API
// de mentira, sin guardar ni cobrar nada. En producción y en Vercel no existe (404).
// El menú del área (Inicio, Reservar, Pagos) lleva a los casos de la muestra, no a las páginas de verdad.
import Head from 'next/head'
import Link from 'next/link'
import { useMemo } from 'react'
import Area, { avisoDeVuelta } from '../../components/miembros/Area'
import Entrada, { EntrarConEnlace } from '../../components/miembros/Entrada'
import Reservar from '../../components/miembros/Reservar'
import PaginaPagos from '../../components/miembros/Pagos'
import Bienvenida from '../../components/miembros/primeros-pasos/Bienvenida'
import { PasoDatos, PasoContrato, PasoFianza, Listo } from '../../components/miembros/primeros-pasos/Pasos'
import HazteMiembro, { VueltaDelBanco } from '../../components/miembros/alta/HazteMiembro'
import { RutasMiembro } from '../../components/miembros/Marco'
import { CASOS, apiMuestra } from '../../components/miembros/muestra'

const M = (caso) => `/miembros/muestra-local?caso=${caso}`
const RUTAS_MUESTRA = {
  inicio: M('normal'),
  reservar: M('reservar'),
  pagos: M('pagos'),
  bienvenida: M('bienvenida-0'),
  datos: M('datos'),
  contrato: M('contrato-firmar'),
  fianza: M('fianza-paso'),
  listo: M('listo-transferencia'),
  primera: M('reservar-primera'),
  fianzaInicio: `${M('fianza')}#fianza`,
}

const RESERVAR = ['reservar', 'reservar-extra', 'cambiar', 'reservar-primera', 'primera-hecha', 'reservar-fianza']
const VUELTAS = { 'pago-ko': { pago: 'ko' }, 'fianza-bizum': { fianza: 'bizum' } }

export default function MuestraMiembros({ caso, datos, limpia }) {
  const api = useMemo(() => apiMuestra(caso), [caso])
  let pantalla
  if (caso === 'entrada') pantalla = <Entrada minutosEnlace={30} />
  else if (caso === 'entrar') pantalla = <EntrarConEnlace token="token-de-muestra-0000" />
  else if (caso === 'alta') pantalla = <HazteMiembro planInicial="creator" cobroAuto api={api} />
  else if (caso === 'alta-pagado') pantalla = <VueltaDelBanco {...datos} />
  else if (caso.startsWith('bienvenida-')) pantalla = <Bienvenida key={caso} {...datos} />
  else if (caso === 'datos') pantalla = <PasoDatos {...datos} api={api} />
  else if (caso === 'contrato-firmar') pantalla = <PasoContrato {...datos} api={api} />
  else if (caso.startsWith('fianza-paso')) pantalla = <PasoFianza key={caso} {...datos} api={api} />
  else if (caso.startsWith('listo-')) pantalla = <Listo key={caso} {...datos} />
  else if (RESERVAR.includes(caso)) pantalla = <Reservar key={caso} {...datos} api={api} />
  else if (['pagos', 'pagos-pendiente', 'pagos-fianza'].includes(caso)) pantalla = <PaginaPagos key={caso} {...datos} api={api} />
  else pantalla = <Area key={caso} {...datos} api={api} menuAbierto={caso === 'menu'} aviso={VUELTAS[caso] ? avisoDeVuelta(VUELTAS[caso]) : null} />
  return (
    <>
      <Head>
        <title>Muestra · Área de miembros</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      {!limpia && (
        <nav className="mbr-muestra" aria-label="Casos de la muestra">
          <span>Muestra (datos inventados):</span>
          {Object.entries(CASOS).map(([id, t]) => (
            <Link key={id} href={M(id)} className={id === caso ? 'is-activo' : undefined}>{t}</Link>
          ))}
        </nav>
      )}
      <RutasMiembro.Provider value={RUTAS_MUESTRA}>{pantalla}</RutasMiembro.Provider>
    </>
  )
}

export async function getServerSideProps(ctx) {
  if (process.env.NODE_ENV === 'production' || process.env.VERCEL) return { notFound: true }
  const { datosMuestra, reservarMuestra, primerosPasosMuestra } = await import('../../components/miembros/muestra')
  const { fechaMadrid } = await import('../../lib/reservas/tiempo')
  const caso = Object.keys(CASOS).includes(ctx.query.caso) ? ctx.query.caso : 'normal'
  const hoy = fechaMadrid(new Date())
  let datos
  if (RESERVAR.includes(caso)) datos = reservarMuestra(caso, hoy)
  else if (caso === 'alta-pagado') datos = { planNombre: 'Creator', importeTexto: '199 €' }
  else if (caso.startsWith('bienvenida-') || ['datos', 'contrato-firmar', 'listo-bizum', 'listo-transferencia', 'listo-luego'].includes(caso) || caso.startsWith('fianza-paso')) {
    datos = primerosPasosMuestra(caso, hoy)
    // El contrato de la muestra: el modelo del Creator, el mismo texto que se firma de verdad
    if (caso === 'contrato-firmar') {
      const { condicionesModelo } = await import('../../lib/suscripciones/contrato')
      datos.c = condicionesModelo('creator', { cobroAuto: true })
    }
  } else datos = datosMuestra(caso, hoy)
  return { props: { caso, datos: JSON.parse(JSON.stringify(datos)), limpia: ctx.query.limpia === '1' } }
}
