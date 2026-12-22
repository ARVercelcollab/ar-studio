// Recuadro muy visible con los datos para transferir la fianza (la caja beige del diseño
// Editorial: .ed-fianza, con el importe en grande y cada dato con su botón de copiar)
import { useState } from 'react'
import { formatoEuros, FIANZA_PLAZO_DIAS } from '../../lib/reservas/config'
import { textoFechaCorta } from '../../lib/reservas/tiempo'
import { Icono } from '../miembros/Iconos'

// limite: último día para hacerla ('AAAA-MM-DD'); sin él, se dice el plazo desde la firma
// soloDatos: solo la caja con los datos para copiarlos (el paso «Tu fianza» del área ya lo explica)
export default function FianzaTransferencia({ importeCent, iban, titular, codigo, limite = null, soloDatos = false }) {
  const [copiado, setCopiado] = useState(null)
  const copiar = async (que, valor) => {
    try {
      await navigator.clipboard.writeText(valor)
      setCopiado(que)
      setTimeout(() => setCopiado(null), 2000)
    } catch {
      setCopiado(null)
    }
  }
  const concepto = `Fianza ${codigo}`
  // (una función, no un componente: así el botón no se vuelve a montar y no pierde el foco)
  const botonCopiar = (que, valor, texto) => (
    <button type="button" className="ed-fianza__copiar" onClick={() => copiar(que, valor)} aria-live="polite">
      <Icono n={copiado === que ? 'ok' : 'copiar'} />
      {copiado === que ? 'Copiado' : texto}
    </button>
  )
  if (soloDatos && iban) {
    return (
      <div className="ed-fianza mb-fianza mb-fianza--datos">
        <dl className="ed-fianza__datos">
          <div>
            <dt>IBAN</dt>
            <dd><span className="mb-fianza__iban">{iban}</span>{botonCopiar('iban', iban.replace(/\s/g, ''), 'Copiar IBAN')}</dd>
          </div>
          {titular && <div><dt>Titular</dt><dd>{titular}</dd></div>}
          <div><dt>Importe</dt><dd>{formatoEuros(importeCent)}</dd></div>
          <div>
            <dt>Concepto</dt>
            <dd><span>{concepto}</span>{botonCopiar('concepto', concepto, 'Copiar')}</dd>
          </div>
        </dl>
      </div>
    )
  }
  return (
    <section className="ed-fianza mb-fianza" aria-labelledby="mb-fianza-tit">
      <h2 id="mb-fianza-tit" className="ed-rot">Haz ahora la transferencia de la fianza de {formatoEuros(importeCent)}</h2>
      <p className="ed-cifra-xl" aria-hidden="true">{formatoEuros(importeCent)}</p>
      <p className="mb-fianza__texto">
        {limite ? <>Tienes hasta el <strong>{textoFechaCorta(limite)}</strong> ({FIANZA_PLAZO_DIAS} días desde la firma del contrato). </> : <>Tienes {FIANZA_PLAZO_DIAS} días desde que firmes el contrato. </>}
        En cuanto la recibamos podrás reservar tu primera sesión. Es el depósito de garantía que pide el contrato. No lleva IVA y se devuelve al terminar la suscripción si el estudio y el equipo quedan bien.
      </p>
      {iban ? (
        <dl className="ed-fianza__datos">
          <div>
            <dt>IBAN</dt>
            <dd><span className="mb-fianza__iban">{iban}</span>{botonCopiar('iban', iban.replace(/\s/g, ''), 'Copiar IBAN')}</dd>
          </div>
          {titular && <div><dt>Titular</dt><dd>{titular}</dd></div>}
          <div><dt>Importe</dt><dd>{formatoEuros(importeCent)}</dd></div>
          <div>
            <dt>Concepto</dt>
            <dd><span>{concepto}</span>{botonCopiar('concepto', concepto, 'Copiar')}</dd>
          </div>
        </dl>
      ) : (
        <p className="mb-fianza__texto">Escríbenos por WhatsApp o contesta al correo de bienvenida y te pasamos el número de cuenta. Pon como concepto <strong>{concepto}</strong>.</p>
      )}
    </section>
  )
}
