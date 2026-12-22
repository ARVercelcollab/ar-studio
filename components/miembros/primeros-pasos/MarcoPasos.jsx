// Marco de los primeros pasos del área (como MarcoAcademia de la app de las alumnas): la barra de
// arriba con los cinco pasos y el cuerpo centrado, sin menú ni pestañas. paso: 0 Bienvenida ·
// 1 Tus datos · 2 Tu contrato · 3 Tu fianza · 4 ¡Listo!
import Cabecera from '../../suscripciones/Cabecera'
import { useRutas } from '../Marco'
import { MARCAS_REDONDAS } from '../decisiones'

export const PASOS_CABECERA = ['Bienvenida', 'Tus datos', 'Tu contrato', 'Tu fianza', '¡Listo!']

export default function MarcoPasos({ paso, estrecho = false, children }) {
  const rutas = useRutas()
  return (
    <div className={`ed mb-suelta mb-pp${MARCAS_REDONDAS ? ' mb-redondas' : ''}`}>
      <Cabecera paso={paso} pasos={PASOS_CABECERA} etiqueta="Tus primeros pasos" inicio={rutas.bienvenida} />
      <main className={`ed-cuerpo mb-pp__cuerpo${estrecho ? ' mb-pp__cuerpo--estrecho' : ''}`} id="contenido">
        {children}
      </main>
    </div>
  )
}

// «Paso 2 de 5 · unos 3 minutos» y el título grande
export function CabezaPaso({ ante, children, texto = null }) {
  return (
    <>
      <p className="mb-pp__ante">{ante}</p>
      <h1 className="mb-pp__titulo">{children}</h1>
      {texto && <p className="mb-pp__intro">{texto}</p>}
    </>
  )
}
