// Decisiones del recorrido (lo que hace el servidor). Las de cómo se ve están en
// components/miembros/decisiones.js.

// 3. Al volver del banco tras pagar el alta, entra sola en su área: una vez y en este tiempo desde
//    que el banco confirmó el pago (si no, el contrato de siempre y «Entrar en mi área» por correo).
export const ENTRADA_TRAS_PAGO_MS = 2 * 60 * 60 * 1000

// La fianza también con Bizum (por el TPV del banco). FIANZA_BIZUM=0 en las variables de entorno
// la deja solo por transferencia (p. ej. si el TPV no tiene Bizum activado).
export const bizumFianzaActivo = () => process.env.FIANZA_BIZUM !== '0'
