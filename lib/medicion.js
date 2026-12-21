// Medición de la web con Google Analytics propio (cuenta «AR Studio» de carloscorreapro.contacto@gmail.com,
// propiedad studioar.es, creada el 29/11/2026) y el píxel de Meta que ya tenía la web.
// Igual que en Gartalia: la etiqueta de Google se carga siempre en la web real con el modo de consentimiento.
// Sin «Aceptar» en el aviso no se guarda ninguna cookie y Google solo recibe avisos sin cookies que no identifican a nadie.
// El píxel de Meta no envía nada hasta «Aceptar».

export const ID_ANALYTICS = 'G-7SGRYB4K71'
export const ID_PIXEL_META = '2192299064919513'

// Lo que eligió la visita en el aviso: 'true' (acepta), 'false' (rechaza) o null (aún no ha elegido).
// Es la misma clave que usaba el aviso antiguo, para no volver a preguntar a quien ya eligió.
export const CLAVE_COOKIES = 'cookieAccepted'

// Solo se carga el script de Google en el dominio real: en local y en las previsualizaciones de Vercel no se mide nada.
const DOMINIOS_REALES = ['www.studioar.es', 'studioar.es']

// Código que va en el <head> de todas las páginas (pages/_document.js), antes que nada.
export function codigoCabecera() {
  return `(function(){
var e=null;try{e=localStorage.getItem('${CLAVE_COOKIES}');}catch(x){}
var acepta=e==='true';
var real=${JSON.stringify(DOMINIOS_REALES)}.indexOf(location.hostname)!==-1;
window.dataLayer=window.dataLayer||[];
function gtag(){dataLayer.push(arguments);}
window.gtag=gtag;
gtag('consent','default',{analytics_storage:acepta?'granted':'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',wait_for_update:500});
gtag('set','ads_data_redaction',true);
gtag('js',new Date());
gtag('config','${ID_ANALYTICS}');
if(real){var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id=${ID_ANALYTICS}';document.head.appendChild(s);}
!function(f,b,e2,v,n,t,s2){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e2);t.async=!0;t.src=v;s2=b.getElementsByTagName(e2)[0];s2.parentNode.insertBefore(t,s2)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('consent',acepta?'grant':'revoke');
fbq('init','${ID_PIXEL_META}');
fbq('track','PageView');
fbq('track','InitiateCheckout');
})();`
}

export function leerEleccionCookies() {
  try {
    const valor = window.localStorage.getItem(CLAVE_COOKIES)
    return valor === 'true' || valor === 'false' ? valor : null
  } catch (e) {
    return null
  }
}

// Guarda la elección y se la pasa a Google y a Meta. Al rechazar, borra las cookies de Analytics y de Meta que hubiera.
export function elegirCookies(acepta) {
  try {
    window.localStorage.setItem(CLAVE_COOKIES, acepta ? 'true' : 'false')
  } catch (e) {
    // Sin almacenamiento (modo privado): vale solo para esta visita.
  }
  try {
    if (typeof window.gtag === 'function') {
      window.gtag('consent', 'update', { analytics_storage: acepta ? 'granted' : 'denied' })
    }
    if (typeof window.fbq === 'function') {
      window.fbq('consent', acepta ? 'grant' : 'revoke')
    }
    if (!acepta) {
      const dominios = ['', '; domain=.studioar.es', '; domain=studioar.es', '; domain=www.studioar.es']
      document.cookie
        .split(';')
        .map((c) => c.split('=')[0].trim())
        .filter((n) => n === '_ga' || n.startsWith('_ga_') || n === '_fbp')
        .forEach((n) => {
          dominios.forEach((d) => {
            document.cookie = `${n}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${d}`
          })
        })
    }
  } catch (e) {
    // La web funciona igual aunque falle la medición.
  }
}

// Abre otra vez el aviso de cookies (botón «Cambiar mi elección» de la política de cookies).
export function abrirAvisoCookies() {
  try {
    window.dispatchEvent(new CustomEvent('arstudio-cookies-abrir'))
  } catch (e) { /* nada */ }
}

// Qué página es.
export function datosDePagina(ruta) {
  const limpia = (ruta || '/').split(/[?#]/)[0].replace(/\/+$/, '') || '/'
  const tipos = {
    '/': 'portada',
    '/planmensual': 'plan-mensual',
    '/reservar': 'reservar',
    '/reservar/hecha': 'reserva-hecha',
    '/condiciones': 'condiciones',
    '/cookies': 'legal',
    '/legal': 'legal',
    '/privacidad': 'legal',
  }
  return { pagina: limpia, tipo_pagina: tipos[limpia] || 'otra' }
}

// Manda un evento a Analytics. Nunca se mandan datos de la persona (nombre, correo, teléfono ni nada de la reserva que la identifique).
export function medir(evento, datos = {}) {
  try {
    if (typeof window.gtag !== 'function') return
    const limpio = {}
    for (const [k, v] of Object.entries(datos)) {
      if (v === undefined || v === null || v === '') continue
      limpio[k] = typeof v === 'string' ? v.slice(0, 100) : v
    }
    window.gtag('event', evento, limpio)
  } catch (e) {
    // La web funciona igual aunque falle la medición.
  }
}
