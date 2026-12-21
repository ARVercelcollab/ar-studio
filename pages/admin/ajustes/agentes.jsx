// Ajustes › Agentes IA: claves para que un agente (Claude, Grok u otra IA con MCP) use el
// panel por ti (conector de /api/mcp).
// Cada persona crea y quita las suyas (quien puede dar acceso ve y puede quitar las de todos). La
// clave se ve una sola vez, al crearla. Debajo, lo último que han apuntado los agentes.
import { useRouter } from 'next/router'
import { useState } from 'react'
import Panel from '../../../components/admin/Panel'
import SubmenuAjustes from '../../../components/admin/ajustes/SubmenuAjustes'
import { Tarjeta, Boton, Aviso, Etiqueta, Vacio, confirmar as preguntar, GrupoCampos, CampoForm } from '../../../components/admin/ui'
import { redirigirSiNoAdmin, personaDeLaPeticion } from '../../../lib/admin/auth'
import { listarClaves, listarAcciones } from '../../../lib/agentes/claves'
import { pedirJson } from '../../../lib/reservas/navegador'
import { fechaMadrid, horaMadrid, textoFechaCorta } from '../../../lib/reservas/tiempo'
import { urlBase } from '../../../lib/http'

export default function Agentes({ compartida, gestor, conector, claves, acciones }) {
  const router = useRouter()
  const [nombre, setNombre] = useState('')
  const [nueva, setNueva] = useState(null)
  const [copiada, setCopiada] = useState(false)
  const [mensaje, setMensaje] = useState(null)
  const [error, setError] = useState(null)
  const [enviando, setEnviando] = useState(false)

  async function accion(datos, { confirmar = null } = {}) {
    if (confirmar && !(await preguntar(confirmar, { boton: 'Quitar clave', peligro: true }))) return
    setError(null)
    setMensaje(null)
    setEnviando(true)
    try {
      const r = await pedirJson('/api/admin/agentes', { method: 'POST', body: datos })
      if (r.clave) {
        setNueva({ clave: r.clave, nombre: r.nombre })
        setCopiada(false)
        setNombre('')
      } else {
        setMensaje(r.mensaje)
      }
      router.replace(router.asPath, undefined, { scroll: false })
    } catch (e) {
      setError(e.message)
    } finally {
      setEnviando(false)
    }
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(nueva.clave)
      setCopiada(true)
    } catch {
      setCopiada(false)
    }
  }

  return (
    <Panel titulo="Agentes IA" sub="Conecta Claude, Grok u otra IA al panel. Cada agente con su clave." clase="adm-ajustes">
      <SubmenuAjustes />
      <div className="adm-ajustes__pila">
        {mensaje && <Aviso tono="bien" icono="ok">{mensaje}</Aviso>}
        {error && <Aviso tono="mal">{error}</Aviso>}

        <Tarjeta titulo="Qué pueden hacer" nota="Actúan como tú, con las mismas comprobaciones que los formularios del panel.">
          <ul className="adm-ajustes__texto adm-agentes__lista">
            <li><b>Ver:</b> cómo van las cuentas, los movimientos, la agenda, los huecos libres, lo pendiente de cobrar y los miembros (su ficha, horas, cuotas y sesiones).</li>
            <li><b>Apuntar:</b> gastos, gastos fijos, otros ingresos y facturas AR-M, horas bloqueadas y cuotas pagadas.</li>
            <li><b>Miembros:</b> reservar, mover y cancelar sus sesiones con horas del plan, con el correo al miembro como desde su ficha.</li>
            <li><b>Deshacer</b> lo que hayan apuntado ellos, si nadie lo ha cambiado después.</li>
            <li><b>No pueden</b> cobrar ni devolver dinero, dar de baja, cambiar cuotas o precios, hacer sesiones con horas aparte, cambiar las reservas de la web, borrar lo que no han apuntado ellos ni dar accesos. Como mucho hacen 60 cambios por hora.</li>
          </ul>
        </Tarjeta>

        {compartida ? (
          <Aviso tono="info">Para crear claves, entra en el panel con tu correo y tu contraseña.</Aviso>
        ) : (
          <Tarjeta titulo="Crear una clave" nota="Una para cada agente (Claude, Grok…): así puedes quitar una sin tocar las otras.">
            {nueva ? (
              <div className="adm-agentes__nueva">
                <Aviso tono="aviso" titulo={`Clave «${nueva.nombre}»: cópiala ahora.`}>
                  Solo se ve esta vez. Si la pierdes, quítala y crea otra. No la mandes por correo ni la pegues en ningún otro sitio.
                </Aviso>
                <code className="adm-agentes__clave">{nueva.clave}</code>
                <div className="adm-ajustes__botones">
                  <Boton icono={copiada ? 'ok' : undefined} onClick={copiar}>{copiada ? 'Copiada' : 'Copiar la clave'}</Boton>
                  <Boton variante="secundario" onClick={() => setNueva(null)}>Ya la he pegado</Boton>
                </div>
                <ol className="adm-ajustes__texto adm-agentes__lista">
                  <li><b>Claude</b> (web u ordenador; luego también sale en el móvil): Ajustes → Conectores → Añadir conector personalizado. Dirección: <code>{conector}</code>. Para entrar, elige clave (API key) y pega esta.</li>
                  <li><b>Grok</b>: en sus conectores, añade un servidor MCP propio con la dirección <code>{conector}</code> y, en la cabecera <code>Authorization</code>, <code>Bearer</code> seguido de esta clave.</li>
                  <li><b>Otra IA</b> (ChatGPT, Gemini…): si admite conectores MCP, la misma dirección y esta clave.</li>
                  <li>Pídele «¿Cómo va el mes?» para comprobar que funciona.</li>
                </ol>
              </div>
            ) : (
              <form onSubmit={(e) => { e.preventDefault(); accion({ accion: 'crear', nombre }) }}>
                <GrupoCampos>
                  <CampoForm etiqueta="Para qué agente"><input value={nombre} onChange={(e) => setNombre(e.target.value)} required maxLength={40} autoComplete="off" placeholder="Claude, Grok…" /></CampoForm>
                </GrupoCampos>
                <div className="adm-ajustes__botones">
                  <Boton type="submit" icono="mas" disabled={enviando || !nombre.trim()}>Crear clave</Boton>
                </div>
              </form>
            )}
          </Tarjeta>
        )}

        <Tarjeta titulo={gestor ? 'Claves de todas las personas' : 'Tus claves'} tabla={claves.length > 0}>
          {claves.length === 0 ? <Vacio compacto texto="Aún no hay ninguna clave." /> : (
            <div className="ui-tabla-caja">
              <table className="ui-tabla adm-ajustes__tabla">
                <thead>
                  <tr>
                    <th scope="col">Clave</th>
                    <th scope="col">Estado</th>
                    <th scope="col">Último uso</th>
                    <th scope="col"><span className="ui-solo-lector">Acciones</span></th>
                  </tr>
                </thead>
                <tbody>
                  {claves.map((k) => (
                    <tr key={k.id}>
                      <td>
                        <b>{k.nombre}</b> <span className="ui-t3">…{k.pista}</span>
                        <br /><span className="ui-t3">{gestor ? `De ${k.persona} · ` : ''}creada el {k.creada}{k.acciones ? ` · ${k.acciones} ${k.acciones === 1 ? 'cambio' : 'cambios'}` : ''}</span>
                      </td>
                      <td>
                        {k.quitada ? <Etiqueta tono="gris" punto>Quitada</Etiqueta> : <Etiqueta tono="bien" punto>Activa</Etiqueta>}
                        {k.quitada && <><br /><span className="ui-t3">{k.quitada}</span></>}
                      </td>
                      <td>{k.ultimoUso || '—'}</td>
                      <td className="der">
                        {!k.quitada && (
                          <Boton
                            variante="peligro" tam="peq" disabled={enviando}
                            onClick={() => accion({ accion: 'quitar', id: k.id }, { confirmar: `¿Quitar la clave «${k.nombre}»${k.mia ? '' : ` de ${k.persona}`}? El agente que la use dejará de entrar al momento.` })}
                          >
                            Quitar
                          </Boton>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Tarjeta>

        <Tarjeta titulo="Lo que han apuntado" nota="Lo último hecho con las claves. Para deshacer algo, pídeselo al agente o bórralo en el panel como siempre." tabla={acciones.length > 0}>
          {acciones.length === 0 ? <Vacio compacto texto="Todavía no han apuntado nada." /> : (
            <div className="ui-tabla-caja">
              <table className="ui-tabla adm-ajustes__tabla">
                <thead>
                  <tr>
                    <th scope="col">Cuándo</th>
                    <th scope="col">Qué</th>
                    <th scope="col">Con</th>
                  </tr>
                </thead>
                <tbody>
                  {acciones.map((a) => (
                    <tr key={a.id}>
                      <td>{a.cuando}</td>
                      <td>
                        {a.resumen}
                        {a.deshecha && <> <Etiqueta tono="gris">Deshecho</Etiqueta></>}
                      </td>
                      <td>{a.clave}{gestor ? <><br /><span className="ui-t3">{a.persona}</span></> : null}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Tarjeta>
      </div>
    </Panel>
  )
}

const cuando = (iso) => {
  if (!iso) return null
  const d = new Date(iso)
  return `${textoFechaCorta(fechaMadrid(d))}, ${horaMadrid(d)}`
}

export async function getServerSideProps(ctx) {
  const redir = await redirigirSiNoAdmin(ctx)
  if (redir) return redir
  ctx.res.setHeader('Cache-Control', 'no-store')
  const yo = await personaDeLaPeticion(ctx.req)
  const [claves, acciones] = await Promise.all([listarClaves(yo), listarAcciones(yo, { limite: 40 })])
  return {
    props: {
      compartida: Boolean(yo?.compartida),
      gestor: Boolean(yo?.puedeDarAcceso && !yo?.compartida),
      conector: `${urlBase(ctx.req)}/api/mcp`,
      claves: claves.map((k) => ({
        id: k.id, nombre: k.nombre, pista: k.pista, persona: k.persona, mia: k.mia, acciones: k.acciones,
        creada: cuando(k.creadaEn), ultimoUso: cuando(k.ultimoUsoEn),
        quitada: k.revocadaEn ? `El ${cuando(k.revocadaEn)}${k.revocadaPor ? `, por ${k.revocadaPor}` : ''}` : null,
      })),
      acciones: acciones.map((a) => ({ id: a.id, cuando: cuando(a.creadaEn), resumen: a.resumen, clave: a.clave, persona: a.persona, deshecha: Boolean(a.deshechaEn) })),
    },
  }
}
