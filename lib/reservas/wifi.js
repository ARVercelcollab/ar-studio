// El WiFi del estudio. Solo para el servidor: la clave va en la variable WIFI_CLAVE de Vercel,
// nunca escrita en el código. Sin ella, la web y los correos no enseñan la clave.

import QRCode from 'qrcode'
import { WIFI_RED } from './config.js'

export function datosWifi() {
  const clave = (process.env.WIFI_CLAVE || '').trim()
  return { red: WIFI_RED, clave: clave || null }
}

// Texto del QR estándar de WiFi (el que entiende la cámara del móvil). Escapa \ ; , : y "
const escapar = (s) => String(s).replace(/([\;,:"])/g, '\\$1')
export const textoQrWifi = ({ red, clave }) => `WIFI:T:WPA;S:${escapar(red)};P:${escapar(clave)};;`

// El QR en SVG (marrón del estudio sobre blanco). null si no hay clave.
export async function qrWifiSvg(wifi = datosWifi()) {
  if (!wifi?.clave) return null
  return QRCode.toString(textoQrWifi(wifi), { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#4b3828', light: '#ffffff' } })
}
