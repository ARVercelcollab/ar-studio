import Head from 'next/head'

// Letras de la plataforma (las de AR Academy): Geist y Geist Mono en el panel (tema Precisión),
// Inter e Inter Tight en lo que ve el cliente (tema Editorial). Solo se cargan en esas páginas.
export const URL_LETRAS =
  'https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@500;600' +
  '&family=Inter:wght@400;500;600;700&family=Inter+Tight:wght@200;300;400;500;600;700&display=swap'

export default function LetrasPlataforma() {
  return (
    <Head>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      <link rel="stylesheet" href={URL_LETRAS} key="letras-plataforma" />
    </Head>
  )
}
