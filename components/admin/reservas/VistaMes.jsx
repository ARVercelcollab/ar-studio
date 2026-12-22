// Reservas · Calendario · Mes: cada día con sus reservas (hora y quién, de su color), los festivos y
// los bloqueos. En el ordenador, tocar un día abre su semana. En el móvil, cada día es un recuadro
// pequeño con puntos y su número de cosas; al tocarlo, debajo salen las de ese día.
// Los datos los prepara cargarCalendario (components/admin/reservas/datos.js).
import Link from 'next/link'
import { useState } from 'react'
import Panel from '../Panel'
import { Boton, SelectorFlechas, Aviso, Vacio, Tarjeta } from '../ui'
import { AccionesReservas } from './comun'
import {
  may, horasTexto, plural, nombreDia, textoMes, resumirTipos, minutosReservados,
  FilasDia, Leyenda, FilasResumen, ConmutadorPeriodo,
} from './calendario-comun'

const NOMBRES_DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
const MAX_PILDORAS = 3 // si hay más, se enseñan MAX - 1 y «+N más»
const MAX_PUNTOS = 3

// Cuántas cosas tiene un día, dicho para quien no ve la pantalla
const resumenDia = (d) => {
  const reservas = d.eventos.filter((e) => e.tipo !== 'bloqueo').length
  const bloqueos = d.eventos.length - reservas
  const partes = []
  if (reservas) partes.push(`${reservas} ${reservas === 1 ? 'reserva' : 'reservas'}`)
  if (bloqueos) partes.push(bloqueos === 1 ? 'un bloqueo' : `${bloqueos} bloqueos`)
  if (d.festivo) partes.unshift(`festivo${d.festivoNombre ? ` (${d.festivoNombre})` : ''}`)
  return partes.length ? partes.join(', ') : 'nada reservado'
}

function Pildora({ e }) {
  const etiqueta = `${e.ini}–${e.fin} · ${e.titulo} · ${e.sub}`
  const contenido = <><time>{e.ini}</time><span>{e.titulo}</span></>
  const cl = `rsv-mes__pildora rsv-mes__pildora--${e.tipo}`
  if (!e.href) return <div className={cl} title={etiqueta}>{contenido}</div>
  return <Link href={e.href} className={cl} title={etiqueta} aria-label={etiqueta}>{contenido}</Link>
}

function Celda({ d, hoy, elegido, onElegir }) {
  const tipos = [...new Set(d.eventos.map((e) => e.tipo))]
  const hay = d.eventos.length
  const vistas = hay > MAX_PILDORAS ? d.eventos.slice(0, MAX_PILDORAS - 1) : d.eventos
  const clases = ['rsv-mes__dia']
  if (!d.enMes) clases.push('es-fuera')
  if (d.festivo) clases.push('es-festivo')
  if (d.fecha === hoy) clases.push('es-hoy')
  if (d.fecha === elegido) clases.push('es-elegido')
  return (
    <div role="gridcell" className={clases.join(' ')}>
      <div className="rsv-mes__cab">
        <Link href={d.semanaHref} scroll={false} className="rsv-mes__num" aria-label={`Abrir la semana del ${nombreDia(d)}: ${resumenDia(d)}`}>
          {d.numero}
        </Link>
        {d.festivo && <small className="rsv-mes__festivo" title={d.festivoNombre || 'Festivo'}>{d.festivoNombre || 'Festivo'}</small>}
      </div>
      {/* Ordenador: las reservas del día */}
      <div className="rsv-mes__pildoras">
        {vistas.map((e) => <Pildora key={e.clave} e={e} />)}
        {hay > vistas.length && <Link href={d.semanaHref} scroll={false} className="rsv-mes__mas">+{hay - vistas.length} más</Link>}
      </div>
      {/* Móvil: puntos por tipo y cuántas hay */}
      {hay > 0 && (
        <div className="rsv-mes__puntos" aria-hidden="true">
          {tipos.slice(0, MAX_PUNTOS).map((t) => <i key={t} className={`rsv-muestra rsv-muestra--${t}`} />)}
          <b>{hay}</b>
        </div>
      )}
      {/* Móvil: este botón cubre el recuadro y elige el día */}
      <button type="button" className="rsv-mes__elegir" aria-pressed={d.fecha === elegido} onClick={() => onElegir(d.fecha)} aria-label={`${nombreDia(d)}: ${resumenDia(d)}`} />
    </div>
  )
}

export default function VistaMes({ mes, semanas, hoy, anterior, siguiente, hrefHoy, hrefSemana, avisos, hayEventos }) {
  const dias = semanas.flat()
  const delMes = dias.filter((d) => d.enMes)
  const hoyEnMes = delMes.find((d) => d.fecha === hoy)
  // El día elegido es de este mes: al pasar a otro mes vuelve a hoy (o al día 1)
  const inicial = (hoyEnMes || delMes[0]).fecha
  const [eleccion, setEleccion] = useState({ mes, fecha: inicial })
  const elegido = eleccion.mes === mes ? eleccion.fecha : inicial
  const setElegido = (fecha) => setEleccion({ mes, fecha })
  const diaElegido = dias.find((d) => d.fecha === elegido) || delMes[0]

  const resumen = resumirTipos(delMes.flatMap((d) => d.eventos))
  const titulo = may(textoMes(mes))

  return (
    <Panel
      titulo="Reservas"
      grupo="reservas"
      sub={`${titulo} · ${horasTexto(minutosReservados(resumen))} reservadas`}
      acciones={(
        <AccionesReservas
          antes={(
            <>
              <SelectorFlechas texto={titulo} anterior={anterior} siguiente={siguiente} etiqueta="Mes" />
              <Boton variante="secundario" href={hrefHoy} aria-current={hoyEnMes ? 'page' : undefined} className="rsv-boton-hoy">Hoy</Boton>
              <ConmutadorPeriodo valor="mes" hrefSemana={hrefSemana} hrefMes={`/admin/reservas?mes=${mes}`} />
            </>
          )}
        />
      )}
      clase="adm-reservas"
    >
      {avisos.length > 0 && (
        <Aviso tono="aviso" titulo="Falta por configurar:" className="rsv-aviso-config">{avisos.join(' · ')}</Aviso>
      )}

      <Leyenda resumen={resumen} etiqueta="Lo que hay este mes" />

      <div className="rsv-cal rsv-cal--mes">
        <div className="rsv-cal__principal">
          <div className="rsv-mes" role="grid" aria-label={`Reservas de ${textoMes(mes)}`}>
            <div className="rsv-mes__nombres" role="row">
              {NOMBRES_DIAS.map((n) => <span key={n} role="columnheader">{n}</span>)}
            </div>
            {semanas.map((fila) => (
              <div key={fila[0].fecha} className="rsv-mes__fila" role="row">
                {fila.map((d) => <Celda key={d.fecha} d={d} hoy={hoy} elegido={elegido} onElegir={setElegido} />)}
              </div>
            ))}
          </div>

          {/* Móvil: lo que hay el día elegido, y el enlace a su semana */}
          <Tarjeta className="rsv-movil rsv-movil--mes">
            <div className="ui-tarjeta__cab rsv-movil__cab">
              <div><h2>{diaElegido.fecha === hoy ? `Hoy, ${nombreDia(diaElegido)}` : may(nombreDia(diaElegido))}</h2></div>
              {diaElegido.eventos.length > 0 && <span className="ui-t3">{plural(diaElegido.eventos.length)}</span>}
            </div>
            {diaElegido.festivo && <p className="rsv-nota rsv-movil__festivo">Festivo{diaElegido.festivoNombre ? `: ${diaElegido.festivoNombre}` : ''}</p>}
            {diaElegido.eventos.length === 0 ? (
              <Vacio compacto icono="cal" texto={diaElegido.festivo ? 'Festivo: no hay nada reservado.' : 'No hay nada reservado este día.'} />
            ) : (
              <FilasDia eventos={diaElegido.eventos} />
            )}
            <div className="rsv-movil__pie">
              <Boton variante="secundario" href={diaElegido.semanaHref}>Ver su semana</Boton>
            </div>
          </Tarjeta>
        </div>

        <aside className="rsv-cal__lado">
          <Tarjeta titulo={hoyEnMes ? 'Este mes' : 'El mes'}>
            <FilasResumen resumen={resumen} />
          </Tarjeta>
        </aside>
      </div>

      {!hayEventos && (
        <p className="rsv-nota">No hay reservas ni bloqueos este mes. <Link href="/admin/reservas/lista">Ver la lista</Link></p>
      )}
    </Panel>
  )
}
