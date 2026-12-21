// Título grande de la academia: el texto tal cual y la última palabra en negrita
// («Reserva el estudio» → «Reserva el <b>estudio</b>»).
export default function Titular({ texto }) {
  const i = texto.lastIndexOf(' ')
  if (i < 0) return <b>{texto}</b>
  return (
    <>
      {texto.slice(0, i)} <b>{texto.slice(i + 1)}</b>
    </>
  )
}
