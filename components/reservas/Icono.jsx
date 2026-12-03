// Iconos de línea de las páginas de reserva (los mismos que las maquetas aprobadas del 03-12-2026)
const TRAZOS = {
  ok: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  wifi: (
    <>
      <path d="M2.5 9a14 14 0 0 1 19 0" />
      <path d="M5.5 12.5a9.5 9.5 0 0 1 13 0" />
      <path d="M8.8 16a4.8 4.8 0 0 1 6.4 0" />
      <circle cx="12" cy="19.3" r=".9" />
    </>
  ),
  copiar: (
    <>
      <rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2" />
      <path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5" />
    </>
  ),
  whatsapp: (
    <>
      <path d="M3.5 20.5 5 16.2a8.5 8.5 0 1 1 3.1 3z" />
      <path d="M9.3 8.7c-.6 2.7 2.4 5.9 5.4 5.7" />
    </>
  ),
  flecha: <path d="M7 17 17 7M8.5 7H17v8.5" />,
  agenda: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>
  ),
  abajo: <path d="m5.5 9.5 6.5 6.5 6.5-6.5" />,
}

export default function Icono({ n, className = '' }) {
  return (
    <svg className={`rsv-ic${className ? ` ${className}` : ''}`} viewBox="0 0 24 24" aria-hidden="true">
      {TRAZOS[n]}
    </svg>
  )
}
