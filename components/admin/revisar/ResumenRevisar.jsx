// Las cuatro cifras de arriba de «Por revisar»: por mirar, urgente, dinero pendiente y fuera de plazo.
import { Cifra, Rejilla } from '../ui'
import { useEuros } from '../graficas'

const cosas = (n) => `${n} ${n === 1 ? 'cosa' : 'cosas'}`

export default function ResumenRevisar({ d }) {
  const e = useEuros()
  return (
    <Rejilla columnas="cifras" className="rev-cifras">
      <Cifra nombre="Por mirar" valor={String(d.total)} delta={{ texto: d.nGrupos === 1 ? 'en 1 grupo' : `en ${d.nGrupos} grupos`, tono: 'neutro' }} />
      <Cifra
        nombre="Urgente" valor={<span className={d.urgentes > 0 ? 'ui-mal' : ''}>{d.urgentes}</span>}
        delta={{ texto: d.urgentes > 0 ? `${cosas(d.urgentes)} que no pueden esperar` : 'nada que no pueda esperar', tono: 'neutro' }}
      />
      <Cifra
        nombre="Dinero pendiente" valor={e(d.dineroCent)} importe
        delta={{ texto: d.dineroN > 0 ? `en ${d.dineroN === 1 ? '1 cobro' : `${d.dineroN} cobros`} sin pagar` : 'ningún cobro sin pagar', tono: 'neutro' }}
      />
      <Cifra
        nombre="Fuera de plazo" valor={<span className={d.fueraDePlazo > 0 ? 'ui-mal' : ''}>{d.fueraDePlazo}</span>}
        delta={{ texto: d.fueraDePlazo > 0 ? 'cuotas y fianzas que ya debían estar' : 'nada con fecha pasada', tono: 'neutro' }}
      />
    </Rejilla>
  )
}
