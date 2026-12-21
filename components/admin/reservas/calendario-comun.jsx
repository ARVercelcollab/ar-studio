// Piezas que comparten la semana y el mes del Calendario de Reservas: los tipos (con su punto y su
// etiqueta), el resumen, las filas de un día y el conmutador Semana | Mes.
import Link from 'next/link'
import { Etiqueta } from '../ui'
import Conmutador from '../ui/Conmutador'

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic']
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const DIAS_LARGOS = { lun: 'lunes', mar: 'martes', 'mié': 'miércoles', jue: 'jueves', vie: 'viernes', 'sáb': 'sábado', dom: 'domingo' }

export const corta = (f) => {
  const [, m, d] = f.split('-').map(Number)
  return `${d} ${MESES_CORTOS[m - 1]}`
}
export const may = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t)
export const horasTexto = (min) => `${String(Math.round((min / 60) * 10) / 10).replace('.', ',')} h`
export const plural = (n) => `${n} ${n === 1 ? 'cosa' : 'cosas'}`
export const nombreDia = (d) => `${DIAS_LARGOS[d.nombre] || d.nombre} ${d.numero}`
// '2026-12' -> 'diciembre 2026'
export const textoMes = (mes) => {
  const [y, m] = mes.split('-').map(Number)
  return `${MESES[m - 1]} ${y}`
}

// Los tipos de cada día, con su texto, su punto y su etiqueta
export const TIPOS = [
  { tipo: 'horas', texto: 'Reservas por horas', etiqueta: ['Pagada', 'marron'] },
  { tipo: 'plan', texto: 'Miembros', etiqueta: ['Miembro', 'arena'] },
  { tipo: 'sinpagar', texto: 'Sin pagar', etiqueta: ['Sin pagar', 'aviso'] },
  { tipo: 'revisar', texto: 'Revisar pago', etiqueta: ['Revisar', 'mal'] },
  { tipo: 'bloqueo', texto: 'Bloqueos', etiqueta: ['Bloqueo', 'gris'] },
]
export const DE_TIPO = Object.fromEntries(TIPOS.map((t) => [t.tipo, t]))

// Cuántas hay de cada tipo y sus horas (solo para enseñar; no cambia nada)
export function resumirTipos(eventos) {
  return TIPOS.map((t) => {
    const xs = eventos.filter((e) => e.tipo === t.tipo)
    return { ...t, n: xs.length, min: xs.reduce((a, e) => a + e.duracionMin, 0) }
  })
}
export const minutosReservados = (resumen) => resumen.filter((t) => t.tipo !== 'bloqueo').reduce((a, t) => a + t.min, 0)

// Las filas de un día (hora, quién, para qué y su etiqueta), para «Hoy» y para el móvil
export function FilasDia({ eventos }) {
  return (
    <ul className="ui-filas rsv-filas-dia">
      {eventos.map((e) => {
        const [texto, tono] = DE_TIPO[e.tipo]?.etiqueta || ['Reserva', 'gris']
        const cuerpo = (
          <>
            <strong>{e.titulo}{e.duracion ? ` · ${e.duracion}` : ''}</strong>
            <span className="ui-filas__sub">{e.sub} · hasta las {e.fin}</span>
          </>
        )
        return (
          <li key={e.clave} className={`rsv-filas-dia--${e.tipo}`}>
            <time>{e.ini}</time>
            {e.href ? <Link href={e.href} className="rsv-filas-dia__quien">{cuerpo}</Link> : <span className="rsv-filas-dia__quien">{cuerpo}</span>}
            <Etiqueta tono={tono}>{texto}</Etiqueta>
          </li>
        )
      })}
    </ul>
  )
}

// Chips con lo que hay (semana o mes), cada uno con su punto de color
export function Leyenda({ resumen, etiqueta }) {
  return (
    <div className="rsv-leyenda" aria-label={etiqueta}>
      {resumen.filter((t) => t.n > 0 || ['horas', 'plan', 'sinpagar', 'bloqueo'].includes(t.tipo)).map((t) => (
        <span key={t.tipo} className="ui-chip ui-chip--borde">
          {t.tipo !== 'bloqueo' && <i className={`rsv-muestra rsv-muestra--${t.tipo}`} aria-hidden="true" />}
          {t.texto} <b>{t.n}</b>
        </span>
      ))}
    </div>
  )
}

// Resumen de la semana o del mes: una fila por tipo con sus horas
export function FilasResumen({ resumen }) {
  return (
    <ul className="ui-filas rsv-resumen">
      {resumen.filter((t) => t.n > 0 || t.tipo === 'horas' || t.tipo === 'plan').map((t) => (
        <li key={t.tipo}>
          <i className={`ui-punto rsv-punto--${t.tipo}`} aria-hidden="true" />
          <span>
            <strong>{t.tipo === 'plan' ? 'Sesiones de miembros' : t.texto}</strong>
            <span className="ui-filas__sub">{t.n} {t.tipo === 'plan' ? (t.n === 1 ? 'sesión' : 'sesiones') : t.tipo === 'bloqueo' ? (t.n === 1 ? 'bloqueo' : 'bloqueos') : t.n === 1 ? 'reserva' : 'reservas'}</span>
          </span>
          <b>{horasTexto(t.min)}</b>
        </li>
      ))}
    </ul>
  )
}

// Semana | Mes (enlaces: cada vista tiene su dirección)
export function ConmutadorPeriodo({ valor, hrefSemana, hrefMes }) {
  return (
    <Conmutador
      etiqueta="Ver por"
      valor={valor}
      opciones={[
        { valor: 'semana', texto: 'Semana', href: hrefSemana },
        { valor: 'mes', texto: 'Mes', href: hrefMes },
      ]}
    />
  )
}
