import { useEffect } from 'react'
import { datosDePagina, medir } from '../lib/medicion'

// Cuenta los clics en los botones que importan, en cualquier página, sin tener que tocar cada botón:
// escucha los clics de toda la página y mira adónde iban.
//   clic_reservar  -> cualquier botón o enlace de Reservar (lleva a /reservar)
//   clic_whatsapp  -> enlaces a WhatsApp (botones del plan mensual)
//   clic_correo    -> enlaces de correo
//   clic_llamar    -> enlaces de teléfono (hoy no hay ninguno; queda preparado)
// La reserva hecha (reserva_completada) la cuenta pages/reservar/hecha.jsx.
// Parámetros: pagina, tipo_pagina, boton (parte de la página), texto (lo que pone el botón) y plan.

// Qué botón es, según la parte de la página donde está. El primero que encaje gana.
const ZONAS_DE_BOTON = [
  ['.planmensual__sticky', 'barra-fija'],
  ['.planmensual__card', 'tarjeta-plan'],
  ['.planmensual__extra', 'grabacion'],
  ['.planmensual__contacto', 'cierre-plan'],
  ['.planmensual__hero', 'cabecera-plan'],
  ['.header__nav', 'menu'],
  ['.header__mobile', 'menu-movil'],
  ['.footer__master', 'pie'],
  ['.hero__master', 'video-portada'],
  ['.info__master', 'presentacion'],
  ['.dudas__master', 'dudas'],
  ['.button__cierre', 'final'],
]

function botonDe(elemento) {
  for (const [selector, nombre] of ZONAS_DE_BOTON) {
    if (elemento.closest(selector)) return nombre
  }
  return 'otro'
}

function textoDe(elemento) {
  return (elemento.textContent || '').replace(/\s+/g, ' ').trim()
}

// En las tarjetas del plan mensual, el nombre del plan (Starter, Creator, Pro).
function planDe(elemento) {
  const tarjeta = elemento.closest('.planmensual__card')
  const titulo = tarjeta && tarjeta.querySelector('h3')
  if (titulo) return textoDe(titulo)
  if (elemento.closest('.planmensual__extra')) return 'Grabación'
  return ''
}

function queEs(elemento) {
  const enlace = elemento.closest('a[href]')
  if (enlace) {
    const href = enlace.getAttribute('href') || ''
    if (/^https:\/\/(wa\.me|api\.whatsapp\.com)\//i.test(href)) return ['clic_whatsapp', enlace]
    if (/^\/reservar(\/|\?|#|$)/.test(href)) return ['clic_reservar', enlace]
    if (/^mailto:/i.test(href)) return ['clic_correo', enlace]
    if (/^tel:/i.test(href)) return ['clic_llamar', enlace]
    return [null, null]
  }
  return [null, null]
}

export default function Medicion() {
  useEffect(() => {
    function alHacerClic(evento) {
      const objetivo = evento.target
      if (!objetivo || !objetivo.closest) return
      const [nombre, elemento] = queEs(objetivo)
      if (!nombre) return
      medir(nombre, {
        ...datosDePagina(window.location.pathname),
        boton: botonDe(elemento),
        texto: textoDe(elemento),
        plan: planDe(elemento),
      })
    }

    document.addEventListener('click', alHacerClic, true)
    return () => {
      document.removeEventListener('click', alHacerClic, true)
    }
  }, [])

  return null
}
