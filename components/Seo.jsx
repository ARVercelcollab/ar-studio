import Head from 'next/head'
import { urlDe, IMAGEN_SOCIAL, IMAGEN_TWITTER } from '../lib/seo'

// Etiquetas para Google y para compartir en redes, iguales en todas las páginas.
// `indexar={false}` deja la página fuera de Google (textos legales).
export default function Seo({
  titulo,
  descripcion,
  ruta = '/',
  indexar = true,
  tituloSocial,
  descripcionSocial,
  descripcionTwitter,
  jsonLd,
}) {
  const url = urlDe(ruta)
  const tSocial = tituloSocial || titulo
  const dSocial = descripcionSocial || descripcion

  return (
    <Head>
      <title>{titulo}</title>
      {descripcion && <meta name="description" content={descripcion} />}
      <meta name="robots" content={indexar ? 'index, follow' : 'noindex, follow'} />
      <link rel="canonical" href={url} />

      <meta property="og:title" content={tSocial} />
      {dSocial && <meta property="og:description" content={dSocial} />}
      <meta property="og:url" content={url} />
      <meta property="og:type" content="website" />
      <meta property="og:image" content={IMAGEN_SOCIAL} />
      <meta property="og:site_name" content="AR Studio" />
      <meta property="og:locale" content="es_ES" />

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={tSocial} />
      {(descripcionTwitter || dSocial) && (
        <meta name="twitter:description" content={descripcionTwitter || dSocial} />
      )}
      <meta name="twitter:image" content={IMAGEN_TWITTER} />

      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
    </Head>
  )
}
