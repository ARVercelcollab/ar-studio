// Reservas · Calendario: la semana con las reservas por horas, las sesiones de los miembros,
// lo que está sin pagar y los bloqueos; al lado, lo de hoy y el resumen de la semana (como en la
// plataforma). En el móvil, la tira de días y la lista del día elegido.
// Los datos los prepara cargarCalendario (components/admin/reservas/datos.js).
import Link from 'next/link'
import { useState } from 'react'
import Panel from '../Panel'
import { Boton, SelectorFlechas, Aviso, Vacio, Tarjeta } from '../ui'
import { AccionesReservas } from './comun'
import VistaMes from './VistaMes'
import {
  corta, may, horasTexto, plural, nombreDia, resumirTipos, minutosReservados,
  FilasDia, Leyenda, FilasResumen, ConmutadorPeriodo,
} from './calendario-comun'

export const ALTO_HORA = 44 // px por hora en la rejilla

function Evento({ e, estilo }) {
  const contenido = (
    <>
      <strong>{e.titulo}</strong>
      <span>{[e.duracion, e.sub].filter(Boolean).join(' · ')}</span>
    </>
  )
  const cl = `rsv-evento rsv-evento--${e.tipo}`
  const etiqueta = `${e.ini}–${e.fin} · ${e.titulo} · ${e.sub}`
  if (!e.href) return <div className={cl} style={estilo} title={etiqueta}>{contenido}</div>
  return <Link href={e.href} className={cl} style={estilo} title={etiqueta} aria-label={etiqueta}>{contenido}</Link>
}

// Semana (con ?semana=) o mes (con ?mes=): cada una con su dirección
export default function VistaCalendario(props) {
  return props.vista === 'mes' ? <VistaMes {...props} /> : <VistaSemana key={`${props.semana}${props.diaPedido || ''}`} {...props} />
}

function VistaSemana({ semana, diaPedido, dias, hoy, anterior, siguiente, hrefMes, horas, avisos, hayEventos }) {
  const enSemana = dias.some((d) => d.fecha === hoy)
  const [elegido, setElegido] = useState(diaPedido && dias.some((d) => d.fecha === diaPedido) ? diaPedido : enSemana ? hoy : dias[0].fecha)
  const diaElegido = dias.find((d) => d.fecha === elegido) || dias[0]
  const diaHoy = dias.find((d) => d.fecha === hoy)

  // Cuántas hay de cada tipo esta semana, y sus horas (solo para enseñar; no cambia nada)
  const resumen = resumirTipos(dias.flatMap((d) => d.eventos))
  const minReservadas = minutosReservados(resumen)

  return (
    <Panel
      titulo="Reservas"
      grupo="reservas"
      sub={`Semana del ${corta(dias[0].fecha)} al ${corta(dias[6].fecha)} · ${horasTexto(minReservadas)} reservadas`}
      acciones={(
        <AccionesReservas
          antes={(
            <>
              <SelectorFlechas texto={`${corta(dias[0].fecha)} – ${corta(dias[6].fecha)}`} anterior={anterior} siguiente={siguiente} etiqueta="Semana" />
              <Boton variante="secundario" href="/admin/reservas" aria-current={enSemana ? 'page' : undefined} className="rsv-boton-hoy">Hoy</Boton>
              <ConmutadorPeriodo valor="semana" hrefSemana={`/admin/reservas?semana=${semana}`} hrefMes={hrefMes} />
            </>
          )}
        />
      )}
      clase="adm-reservas"
    >
      {avisos.length > 0 && (
        <Aviso tono="aviso" titulo="Falta por configurar:" className="rsv-aviso-config">{avisos.join(' · ')}</Aviso>
      )}

      <Leyenda resumen={resumen} etiqueta="Lo que hay esta semana" />

      <div className="rsv-cal">
        <div className="rsv-cal__principal">
          {/* Ordenador: la semana entera */}
          <div className="rsv-semana" aria-label={`Reservas de la semana del ${corta(semana)}`} role="region">
            <div className="rsv-semana__cab" aria-hidden="true">
              <span className="rsv-semana__esquina" />
              {dias.map((d) => (
                <span key={d.fecha} className={`rsv-semana__dia${d.fecha === hoy ? ' es-hoy' : ''}${d.festivo ? ' es-festivo' : ''}`}>
                  {may(d.nombre)}<b>{d.numero}</b>{d.festivo && <small>Festivo</small>}
                </span>
              ))}
            </div>
            <div className="rsv-semana__cuerpo" style={{ '--alto-hora': `${ALTO_HORA}px`, '--horas': horas.length - 1 }}>
              <div className="rsv-semana__horas" aria-hidden="true">
                {horas.slice(0, -1).map((h) => <span key={h}>{h.replace(/^0/, '')}</span>)}
              </div>
              {dias.map((d) => (
                <div key={d.fecha} className={`rsv-semana__col${d.fecha === hoy ? ' es-hoy' : ''}`} role="group" aria-label={`${d.nombre} ${d.numero}${d.festivo ? ' (festivo)' : ''}: ${d.eventos.length ? plural(d.eventos.length) : 'nada reservado'}`}>
                  {d.eventos.map((e) => (
                    <Evento key={e.clave} e={e} estilo={{ top: `${(e.desdeMin / 60) * ALTO_HORA + 1}px`, height: `${Math.max(22, (e.duracionMin / 60) * ALTO_HORA - 2)}px` }} />
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* Móvil: tira de días y la lista del día elegido */}
          <Tarjeta className="rsv-movil">
            <div className="rsv-dias" role="group" aria-label="Día">
              {dias.map((d) => (
                <button key={d.fecha} type="button" aria-pressed={d.fecha === elegido} onClick={() => setElegido(d.fecha)}>
                  <span>{may(d.nombre)}</span>
                  <b>{d.numero}</b>
                  {d.eventos.length > 0 ? <i className="rsv-dias__punto" aria-label={plural(d.eventos.length)} /> : <i className="rsv-dias__vacio" aria-hidden="true" />}
                </button>
              ))}
            </div>
            <div className="ui-tarjeta__cab rsv-movil__cab">
              <div><h2>{diaElegido.fecha === hoy ? `Hoy, ${nombreDia(diaElegido)}` : may(nombreDia(diaElegido))}</h2></div>
              {diaElegido.eventos.length > 0 && <span className="ui-t3">{plural(diaElegido.eventos.length)}</span>}
            </div>
            {diaElegido.eventos.length === 0 ? (
              <Vacio compacto icono="cal" texto={diaElegido.festivo ? 'Festivo: no hay nada reservado.' : 'No hay nada reservado este día.'} />
            ) : (
              <FilasDia eventos={diaElegido.eventos} />
            )}
          </Tarjeta>
        </div>

        <aside className="rsv-cal__lado">
          {diaHoy && (
            <Tarjeta titulo={`Hoy, ${nombreDia(diaHoy)}`} acciones={diaHoy.eventos.length > 0 ? <span className="ui-t3">{plural(diaHoy.eventos.length)}</span> : null} className="rsv-hoy">
              {diaHoy.eventos.length === 0
                ? <Vacio compacto icono="cal" texto={diaHoy.festivo ? 'Festivo: no hay nada reservado.' : 'Hoy no hay nada reservado.'} />
                : <FilasDia eventos={diaHoy.eventos} />}
            </Tarjeta>
          )}
          <Tarjeta titulo={enSemana ? 'Esta semana' : 'La semana'}>
            <FilasResumen resumen={resumen} />
          </Tarjeta>
        </aside>
      </div>

      {!hayEventos && (
        <p className="rsv-nota">No hay reservas ni bloqueos esta semana. <Link href="/admin/reservas/lista">Ver la lista</Link></p>
      )}
    </Panel>
  )
}
