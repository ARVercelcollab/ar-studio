// Buscador global · lo que no toca la base de datos: cómo se interpreta lo escrito, los grupos y los límites.
// Lo usan el servidor (lib/admin/buscar.js) y la pantalla (pages/admin/buscar.jsx) en el navegador.

export const LIMITE_POR_GRUPO = 8
export const MINIMO_LETRAS = 2
export const GRUPOS = ['clientes', 'reservas', 'miembros', 'facturas', 'movimientos']

// ---------- Interpretar lo que se escribe (sin base de datos) ----------

// Minúsculas y sin tildes: «Ángela» y «angela» son lo mismo
export function normalizar(texto) {
  return String(texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

// '96,80' -> 9680 · '1.499,00' -> 149900 · '96 €' -> 9600 · '96.5' -> 9650 · '1.499' -> 149900 · otra cosa -> null
export function importeDeTexto(texto) {
  const t = String(texto ?? '').trim().replace(/\s*(€|eur|euros)\s*$/i, '').replace(/\s+/g, '')
  if (!/^\d[\d.,]*$/.test(t)) return null
  let n
  if (t.includes(',') && t.includes('.')) {
    // El último separador es el decimal
    const coma = t.lastIndexOf(',') > t.lastIndexOf('.')
    n = coma ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '')
  } else if (t.includes(',')) {
    n = /^\d{1,3}(,\d{3})+$/.test(t) && !/^\d{1,3},\d{3}$/.test(t) ? t.replace(/,/g, '') : t.replace(',', '.')
  } else if (t.includes('.')) {
    n = /^\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '') : t
  } else {
    n = t
  }
  if (!/^\d+(\.\d{1,2})?$/.test(n)) return null
  const cent = Math.round(Number(n) * 100)
  return cent > 0 && cent <= 100000000 ? cent : null
}

// Lo que se entiende de lo escrito: { texto, palabras, cifras, importeCent }
export function interpretarBusqueda(q) {
  const texto = String(q ?? '').replace(/\s+/g, ' ').trim().slice(0, 80)
  const palabras = normalizar(texto).split(' ').filter(Boolean).slice(0, 6)
  // Teléfono: solo cifras y signos de teléfono, y al menos 3 cifras
  const cifrasTexto = texto.replace(/[^0-9]/g, '')
  const parecePhone = /^[+\d\s().-]+$/.test(texto) && cifrasTexto.length >= 3
  // Importe: solo si lo escrito parece un importe (con coma o punto de decimales, o con €, o un entero corto)
  const importeCent = /^[\d\s.,]+(€|eur|euros)?$/i.test(texto) && !/^\+/.test(texto) ? importeDeTexto(texto) : null
  // Con prefijo (+34…) vale con las 9 últimas cifras, como las claves de cliente
  return { texto, palabras, cifras: parecePhone ? cifrasTexto.slice(-9) : null, importeCent }
}

// ¿Hay algo que buscar? (la pantalla no busca con menos de dos caracteres)
export function buscable(q) {
  return String(q ?? '').trim().length >= MINIMO_LETRAS
}
