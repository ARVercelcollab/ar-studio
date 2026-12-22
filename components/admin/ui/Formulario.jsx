// Formularios del panel, como los de la gestión de AR Academy: siempre en el mismo orden
// (título del grupo, etiqueta, campo, ayuda o error) y a dos columnas en ordenador, una en el móvil.
// Estilos en styles/admin/_piezas.scss.
//   <Formulario onSubmit={guardar}>
//     <GrupoCampos titulo="Quién">
//       <CampoForm etiqueta="Nombre"><input required value={…} onChange={…} /></CampoForm>
//       <CampoForm etiqueta="Correo" ayuda="Para mandarle la confirmación" error={errores.email}><input type="email" … /></CampoForm>
//       <CampoForm ancho etiqueta="Notas"><textarea … /></CampoForm>
//       <Casilla ancho checked={…} onChange={…}>Mandarle el correo de confirmación</Casilla>
//     </GrupoCampos>
//     <MensajeForm error>{estado.error}</MensajeForm>
//     <AccionesForm><Boton type="submit">Guardar</Boton></AccionesForm>
//   </Formulario>

const unir = (...c) => c.filter(Boolean).join(' ')

// El formulario entero: sus grupos en columna. tarjeta: lo pinta como una tarjeta blanca.
// como="div" cuando no se envía con «submit» (los botones llevan su onClick).
export default function Formulario({ como: Etiqueta = 'form', tarjeta = false, className = '', children, ...resto }) {
  return <Etiqueta className={unir('ui-form', tarjeta && 'ui-tarjeta', className)} {...resto}>{children}</Etiqueta>
}

// Un grupo de campos con su título («Quién», «Cuándo y cómo paga») y, si hace falta, una nota debajo.
// Los hijos van en una rejilla de dos columnas; lo que lleve `ancho` ocupa las dos.
export function GrupoCampos({ titulo, nota, className = '', children }) {
  return (
    <div className={unir('ui-form__grupo', className)}>
      {titulo && <h3 className="ui-form__titulo">{titulo}</h3>}
      {nota && <p className="ui-form__nota">{nota}</p>}
      <div className="ui-form__campos">{children}</div>
    </div>
  )
}

// Un campo: etiqueta, el control (input, select, textarea), y debajo la ayuda o el error.
// obligatorio: pone el asterisco (si no se dice, lo pone cuando el control lleva `required`).
// grupo: para varios controles juntos (un conmutador, unos radios): no es un <label>.
export function CampoForm({ etiqueta, ayuda, error, obligatorio, ancho = false, grupo = false, className = '', children }) {
  const pide = obligatorio ?? Boolean(children && children.props && children.props.required)
  const cl = unir('ui-form__campo', ancho && 'ui-form__ancho', error && 'is-error', className)
  const cabecera = (
    <span className="ui-form__etiqueta">
      {etiqueta}
      {pide && <span className="ui-form__obligatorio" aria-hidden="true"> *</span>}
    </span>
  )
  const pie = error
    ? <span className="ui-form__error" role="alert">{error}</span>
    : ayuda ? <span className="ui-form__ayuda">{ayuda}</span> : null
  if (grupo) {
    return <div className={cl} role="group" aria-label={typeof etiqueta === 'string' ? etiqueta : undefined}>{cabecera}{children}{pie}</div>
  }
  return <label className={cl}>{cabecera}{children}{pie}</label>
}

// Casilla (o radio, con type="radio") con su texto al lado
export function Casilla({ children, ancho = false, className = '', type = 'checkbox', ...resto }) {
  return (
    <label className={unir('ui-form__casilla', ancho && 'ui-form__ancho', className)}>
      <input type={type} {...resto} />
      <span>{children}</span>
    </label>
  )
}

// Opciones de un toque en botones grandes («¿Qué es?»: Luz, Agua, Material…)
//   <OpcionesForm etiqueta="Categoría" opciones={[{ valor: 1, texto: 'Luz' }]} valor={f.categoriaId} onCambio={elegir} />
export function OpcionesForm({ opciones, valor, onCambio, etiqueta, columnas = 4, className = '' }) {
  return (
    <div className={unir('ui-form__opciones', columnas === 3 && 'ui-form__opciones--3', className)} role="group" aria-label={etiqueta}>
      {opciones.map((o) => (
        <button key={o.valor} type="button" aria-pressed={o.valor === valor} onClick={() => onCambio(o.valor)}>{o.texto}</button>
      ))}
    </div>
  )
}

// Horas libres para elegir de un toque («Libres ese día: 10:00 · 12:00»)
export function HuecosForm({ texto, huecos, valor, onElegir, className = '' }) {
  return (
    <div className={unir('ui-form__huecos ui-form__ancho', className)}>
      <span>{texto}</span>
      {huecos.map((h) => (
        <button key={h} type="button" aria-pressed={h === valor} onClick={() => onElegir(h)}>{h}</button>
      ))}
    </div>
  )
}

// Nota gris entre campos (aviso: en ámbar). Para la ayuda de un campo concreto, mejor su `ayuda`.
export function NotaForm({ aviso = false, ancho = false, className = '', children, ...resto }) {
  return <p className={unir('ui-form__nota', aviso && 'ui-form__nota--aviso', ancho && 'ui-form__ancho', className)} {...resto}>{children}</p>
}

// Resultado al guardar: verde si ha ido bien, rojo si no
export function MensajeForm({ error = false, className = '', children, ...resto }) {
  if (!children) return null
  return <p className={unir('ui-form__mensaje', error && 'is-error', className)} role={error ? 'alert' : 'status'} {...resto}>{children}</p>
}

// Botones del pie (el principal, el primero). llenas: en el móvil ocupan todo el ancho.
export function AccionesForm({ llenas = false, className = '', children }) {
  return <div className={unir('ui-form__acciones', llenas && 'ui-form__acciones--llenas', className)}>{children}</div>
}
