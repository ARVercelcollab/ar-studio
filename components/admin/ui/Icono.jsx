// Iconos del panel: trazos de 24 × 24 (los del prototipo). <Icono nombre="cal" />
// Los lectores de pantalla se los saltan: el texto de al lado dice lo mismo.

const ICONOS = {
  casa: <><path d="M3.5 10.5 12 3.5l8.5 7" /><path d="M5.5 9.5V20h13V9.5" /><path d="M10 20v-5.5h4V20" /></>,
  cal: <><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  lista: <path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" />,
  tablero: <><rect x="3" y="4" width="5" height="16" rx="1.5" /><rect x="10" y="4" width="5" height="10" rx="1.5" /><rect x="17" y="4" width="4" height="13" rx="1.5" /></>,
  gente: <><circle cx="9" cy="8.5" r="3.5" /><path d="M2.5 20c0-3.5 2.9-6 6.5-6s6.5 2.5 6.5 6" /><path d="M16 5.2a3.5 3.5 0 0 1 0 6.6" /><path d="M18.2 14.6c2 .8 3.3 2.7 3.3 5.4" /></>,
  persona: <><circle cx="12" cy="8" r="4" /><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6" /></>,
  movs: <path d="M7 4v16M7 4 3.5 7.5M7 4l3.5 3.5M17 20V4M17 20l-3.5-3.5M17 20l3.5-3.5" />,
  meses: <><rect x="3.5" y="4" width="17" height="16" rx="2.5" /><path d="M3.5 9.5h17M9.5 9.5V20M3.5 14.5h17" /></>,
  pct: <><path d="M19 5 5 19" /><circle cx="7" cy="7" r="2.5" /><circle cx="17" cy="17" r="2.5" /></>,
  ajustes: <><path d="M4 7.5h9M19 7.5h1M4 16.5h1M11 16.5h9" /><circle cx="16" cy="7.5" r="2.5" /><circle cx="8" cy="16.5" r="2.5" /></>,
  mas: <path d="M12 5v14M5 12h14" />,
  ojo: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  ojoNo: <><path d="M3 3l18 18" /><path d="M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></>,
  buscar: <><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.3-4.3" /></>,
  correo: <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m4 7 8 6 8-6" /></>,
  euro: <><circle cx="12" cy="12" r="8.5" /><path d="M15.3 8.8a4.2 4.2 0 1 0 0 6.4M7.5 11h5M7.5 13.5h5" /></>,
  flecha: <path d="M7 17 17 7M8.5 7H17v8.5" />,
  abajo: <path d="m6 9 6 6 6-6" />,
  check: <path d="M5 12.5 10 17l9-10" />,
  ok: <><circle cx="12" cy="12" r="9" /><path d="m8 12.5 2.6 2.6L16 9.5" /></>,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  izq: <path d="m15 6-6 6 6 6" />,
  der: <path d="m9 6 6 6-6 6" />,
  sube: <path d="M12 19V5M6 11l6-6 6 6" />,
  baja: <path d="M12 5v14M6 13l6 6 6-6" />,
  tel: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />,
  wa: <><path d="M4 20l1.3-3.8A8 8 0 1 1 8 19z" /><path d="M9 9.5c.3 2 2.5 4.2 4.5 4.5l1-1.3 1.8.8c-.3 1.3-1.3 2-2.6 1.8A6.5 6.5 0 0 1 8 9.6C7.8 8.3 8.5 7.3 9.8 7l.8 1.8z" /></>,
  aviso: <><path d="M10.3 4.2 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z" /><path d="M12 9.5v4M12 17h.01" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>,
  tarjeta: <><rect x="2.5" y="5" width="19" height="14" rx="2.5" /><path d="M2.5 10h19M6 15h4" /></>,
  doc: <><path d="M7 3h7l5 5v13H7z" /><path d="M14 3v5h5M10 13h6M10 17h6" /></>,
  reloj: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  bajar: <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />,
  candado: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  salir: <><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" /><path d="M10 16l-4-4 4-4M6 12h10" /></>,
  campana: <><path d="M6 9a6 6 0 1 1 12 0c0 6.5 2.5 8.5 2.5 8.5h-17S6 15.5 6 9z" /><path d="M10.2 20.5a2 2 0 0 0 3.6 0" /></>,
}

export const NOMBRES_ICONOS = Object.keys(ICONOS)

export default function Icono({ nombre, className = '' }) {
  return (
    <svg className={`ui-icono${className ? ` ${className}` : ''}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {ICONOS[nombre] || null}
    </svg>
  )
}
