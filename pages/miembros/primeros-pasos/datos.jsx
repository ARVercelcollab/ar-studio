// Primeros pasos · 1. Sus datos para el contrato (se guardan sin firmar; se pueden cambiar hasta firmar)
import Head from 'next/head'
import { PasoDatos } from '../../../components/miembros/primeros-pasos/Pasos'
import { API_PASOS } from '../../../components/miembros/primeros-pasos/api'

export default function Datos({ inicial }) {
  return (
    <>
      <Head>
        <title>Tus datos | AR Studio</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <PasoDatos inicial={inicial} api={API_PASOS} />
    </>
  )
}

export async function getServerSideProps(ctx) {
  ctx.res.setHeader('Cache-Control', 'private, no-store')
  const { prepararPaso } = await import('../../../lib/miembros/primeros-pasos')
  const r = await prepararPaso(ctx, 'datos')
  if (r.redirect) return r
  const { sus } = r.sesion
  const b = r.pp.borrador || {}
  return {
    props: {
      inicial: {
        nombre: b.nombre || sus.nombre || '', apellidos: b.apellidos || sus.apellidos || '', telefono: b.telefono || sus.telefono || '',
        documento: b.documento || '', direccion: b.direccion || '', factura: b.factura || null,
      },
    },
  }
}
