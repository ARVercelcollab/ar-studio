// Datos de SEO compartidos por todas las páginas.
// La web se sirve en www (studioar.es sin www redirige aquí), así que todas las
// direcciones que le damos a Google (canonical, og:url, sitemap) llevan www.
export const SITIO = 'https://www.studioar.es'

export const urlDe = (ruta = '/') => SITIO + (ruta === '/' ? '/' : ruta)

export const IMAGEN_SOCIAL = urlDe('/seo/meta-1200x630.jpg')
export const IMAGEN_TWITTER = urlDe('/seo/twitter-1200x600.jpg')

// Ficha de Google Maps del estudio (CID 12997471273278491064)
export const MAPA = 'https://www.google.com/maps?cid=12997471273278491064'

// Datos del negocio para el JSON-LD. Tienen que coincidir con la ficha de Google.
export const NEGOCIO = {
  '@context': 'https://schema.org',
  '@type': 'LocalBusiness',
  '@id': urlDe('/') + '#estudio',
  name: 'AR Studio',
  description:
    'Alquiler por horas de un estudio de fotografía y vídeo de 89 m² con luz natural en Valencia, para sesiones de fotos, creación de contenido, grabaciones, talleres y eventos.',
  url: urlDe('/'),
  image: [IMAGEN_SOCIAL],
  logo: urlDe('/android-chrome-512x512.png'),
  telephone: '+34613395533',
  email: 'arstudiospain@gmail.com',
  priceRange: '€€',
  address: {
    '@type': 'PostalAddress',
    streetAddress: 'Carrer de Sant Vicent Màrtir, 338',
    addressLocality: 'València',
    addressRegion: 'Valencia',
    postalCode: '46007',
    addressCountry: 'ES',
  },
  geo: {
    '@type': 'GeoCoordinates',
    latitude: 39.4486597,
    longitude: -0.3857072,
  },
  hasMap: MAPA,
}
