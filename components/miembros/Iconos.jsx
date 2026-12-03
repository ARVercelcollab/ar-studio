// Iconos de trazo de la plataforma (los de las maquetas, panel-prototipo/plataforma/_fuente/marco.py).
// <Icono n="agenda" /> · toman el color del texto (currentColor) y miden 18 px (clase .ed-ic).
const TRAZOS = {
  inicio: <><path d="M3.5 10.5 12 3.5l8.5 7" /><path d="M5.5 9.5V20h13V9.5" /><path d="M10 20v-5.5h4V20" /></>,
  agenda: <><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  pagos: <><rect x="2.5" y="5.5" width="19" height="13" rx="2.5" /><path d="M2.5 10h19M6.5 14.5h3" /></>,
  whatsapp: <><path d="M3.5 20.5 5 16.2a8.5 8.5 0 1 1 3.1 3z" /><path d="M9.3 8.7c-.6 2.7 2.4 5.9 5.4 5.7" /></>,
  campana: <><path d="M6 9a6 6 0 1 1 12 0c0 6.5 2.5 8.5 2.5 8.5h-17S6 15.5 6 9z" /><path d="M10.2 20.5a2 2 0 0 0 3.6 0" /></>,
  flecha: <path d="M7 17 17 7M8.5 7H17v8.5" />,
  der: <path d="m9.5 5.5 6.5 6.5-6.5 6.5" />,
  izq: <path d="m14.5 5.5-6.5 6.5 6.5 6.5" />,
  abajo: <path d="m5.5 9.5 6.5 6.5 6.5-6.5" />,
  ok: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  mas: <path d="M12 5v14M5 12h14" />,
  reloj: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  documento: <><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v4h4M9 12.5h6M9 16.5h6" /></>,
  copiar: <><rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2" /><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5" /></>,
  info: <><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5M12 7.8h.01" /></>,
  salir: <><path d="M14.5 4.5h3a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-3" /><path d="M10 16.5 5.5 12 10 7.5M5.5 12H15" /></>,
  usuario: <><circle cx="12" cy="8.5" r="3.8" /><path d="M4.5 20.5c0-4 3.4-6.8 7.5-6.8s7.5 2.8 7.5 6.8" /></>,
  candado: <><rect x="5" y="10.5" width="14" height="10" rx="2" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /></>,
}

export function Icono({ n, className = '' }) {
  return (
    <svg className={`ed-ic${className ? ` ${className}` : ''}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {TRAZOS[n] || null}
    </svg>
  )
}

export default Icono
