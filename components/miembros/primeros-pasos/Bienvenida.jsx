// La bienvenida del área (/miembros mientras no está «dentro»), como la de la app de las alumnas:
// «Te damos la bienvenida, Nombre», la foto del estudio con lo importante de su plan y la caja «Tus primeros
// pasos» con lo que lleva hecho y el botón para seguir.
// pp: { pasos: [{ clave, titulo, detalle, minutos, hecho }], siguienteClave, boton }: de
// leerPrimerosPasos() (lib/miembros/primeros-pasos.js) o, en la muestra, de pasosMuestra().
import Link from 'next/link'
import MarcoPasos from './MarcoPasos'
import { useRutas } from '../Marco'
import { Icono } from '../Iconos'
import { FOTOS_EN_COLOR, SALUDO_BIENVENIDA } from '../decisiones'

export const FOTO_BIENVENIDA = '/media/portada/arco-y-planta.jpg'

// «unos 10 minutos»: lo que suman los pasos, redondeado a 5
export const minutosTotales = (pasos) => Math.max(5, Math.ceil(pasos.reduce((n, p) => n + (Number(p.minutos) || 0), 0) / 5) * 5)

export function ListaPasos({ pasos, siguienteClave }) {
  return (
    <ol className="mb-pp__lista">
      {pasos.map((p, i) => {
        const ahora = !p.hecho && p.clave === siguienteClave
        return (
          <li key={p.clave} className={p.hecho ? 'is-hecho' : ahora ? 'is-on' : undefined} aria-current={ahora ? 'step' : undefined}>
            <span className="mb-pp__bola" aria-hidden="true">{p.hecho ? <Icono n="ok" /> : i + 1}</span>
            <span className="mb-pp__paso">
              <strong>{p.titulo}</strong>
              <small>{p.detalle}</small>
            </span>
            <em>{p.hecho ? 'Hecho' : `${p.minutos} min`}</em>
          </li>
        )
      })}
    </ol>
  )
}

export default function Bienvenida({ nombre, planNombre, horasTexto, claves = [], pp }) {
  const rutas = useRutas()
  const destino = (pp.siguienteClave && rutas[pp.siguienteClave]) || pp.siguiente
  return (
    <MarcoPasos paso={0}>
      <p className="mb-pp__ante">{[planNombre && `Plan ${planNombre}`, horasTexto && `${horasTexto} al mes`].filter(Boolean).join(' · ')}</p>
      <h1 className="mb-pp__titulo">{SALUDO_BIENVENIDA}, <b>{nombre || 'miembro'}</b></h1>
      <div className="mb-pp__dos">
        <section className={`mb-pp__foto${FOTOS_EN_COLOR ? '' : ' mb-gris'}`} style={{ backgroundImage: `url(${FOTO_BIENVENIDA})` }} aria-labelledby="mb-pp-foto">
          <p className="mb-pp__ante">Tu plan · lo importante</p>
          <h2 id="mb-pp-foto" className="mb-pp__foto-t">Así funciona <b>tu plan</b></h2>
          {claves.length > 0 && (
            <ul className="mb-pp__claves">
              {claves.map((c) => <li key={c}>{c}</li>)}
            </ul>
          )}
        </section>
        <section className="mb-pp__caja" aria-labelledby="mb-pp-pasos">
          <h2 id="mb-pp-pasos" className="mb-pp__cajat">Tus primeros pasos <span>unos {minutosTotales(pp.pasos)} minutos</span></h2>
          <ListaPasos pasos={pp.pasos} siguienteClave={pp.siguienteClave} />
          {pp.boton && (
            <Link className="ed-btn ed-btn--p ed-btn--grande ed-btn--ancho mb-pp__seguir" href={destino}>{pp.boton}</Link>
          )}
          <p className="ed-nota mb-pp__nota">Lo que vayas haciendo se guarda: si lo dejas a medias, sigues luego desde aquí.</p>
        </section>
      </div>
    </MarcoPasos>
  )
}
