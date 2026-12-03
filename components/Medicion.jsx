import { useEffect } from 'react'
import { datosDePagina, medir } from '../lib/medicion'

// Cuenta los clics en los botones que importan, en cualquier página, sin tener que tocar cada botón:
// escucha los clics de toda la página y mira adónde iban.
//   clic_reservar  -> cualquier botón o enlace de Reservar (abre Calendly o lleva a /reservar)
//   clic_whatsapp  -> enlaces a WhatsApp (botones del plan mensual)
//   clic_correo    -> enlaces de correo
//   clic_llamar    -> enlaces de teléfono (hoy no hay ninguno; queda preparado)
// Y lo que pasa dentro de Calendly (el calendario de la portada o la ventana que abre «Reservar»):
//   reserva_hora_elegida -> la persona ha elegido día y hora
//   reserva_completada   -> la reserva se ha hecho de verdad
// Parámetros: pagina, tipo_pagina, boton (parte de la página), texto (lo que pone el botón), plan y donde (Calendly).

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
    if (/calendly\.com/i.test(href)) return ['clic_reservar', enlace]
    if (/^\/reservar(\/|\?|#|$)/.test(href)) return ['clic_reservar', enlace]
    if (/^mailto:/i.test(href)) return ['clic_correo', enlace]
    if (/^tel:/i.test(href)) return ['clic_llamar', enlace]
    return [null, null]
  }
  // Los «RESERVAR» de la portada son botones que abren la ventana de Calendly.
  const boton = elemento.closest('button')
  if (boton && /^reservar$/i.test(textoDe(boton))) return ['clic_reservar', boton]
  return [null, null]
}

// ¿El mensaje viene del calendario de la portada o de la ventana que abre «Reservar»?
function dondeEnCalendly(origen) {
  const enLaPagina = document.querySelectorAll('.calendly-inline-widget iframe')
  for (const marco of enLaPagina) {
    if (marco.contentWindow === origen) return 'calendario-portada'
  }
  return 'ventana-reservar'
}

const EVENTOS_CALENDLY = {
  'calendly.date_and_time_selected': 'reserva_hora_elegida',
  'calendly.event_scheduled': 'reserva_completada',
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

    function alRecibirMensaje(evento) {
      if (evento.origin !== 'https://calendly.com') return
      const nombre = EVENTOS_CALENDLY[evento.data && evento.data.event]
      if (!nombre) return
      // De Calendly solo se usa qué ha pasado: nunca los enlaces de la reserva ni datos de la persona.
      medir(nombre, {
        ...datosDePagina(window.location.pathname),
        donde: dondeEnCalendly(evento.source),
      })
    }

    document.addEventListener('click', alHacerClic, true)
    window.addEventListener('message', alRecibirMensaje)
    return () => {
      document.removeEventListener('click', alHacerClic, true)
      window.removeEventListener('message', alRecibirMensaje)
    }
  }, [])

  return null
}
