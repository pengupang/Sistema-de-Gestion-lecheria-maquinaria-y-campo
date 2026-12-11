/* global process */
// Después de todas las pruebas: borra todo lo que empieza con "PRUEBA-AUTO" en la empresa de prueba.
// Con MANTENER_DATOS=1 en .env.test no se borra nada.
import fs from "node:fs"
import { sesion } from "./lib/supa.js"
import { PREFIJO, ARCHIVO_ESTADO } from "./lib/entorno.js"

export default async function globalTeardown() {
  if (process.env.MANTENER_DATOS === "1") {
    console.log(`MANTENER_DATOS=1: los datos "${PREFIJO}" quedan en la base`)
    return
  }
  if (!fs.existsSync(ARCHIVO_ESTADO)) return // la preparación no alcanzó a crear datos
  fs.rmSync(ARCHIVO_ESTADO)
  const { sb } = await sesion("admin")
  const like = `${PREFIJO}%`
  const errores = []
  const borrar = async (que, consulta) => {
    const { error } = await consulta
    if (error) errores.push(`${que}: ${error.message}`)
  }
  const ids = async (tabla, col = "nombre") =>
    ((await sb.from(tabla).select("id").like(col, like)).data ?? []).map((r) => r.id)

  const clientes = await ids("clientes_maquinaria")
  const maquinas = await ids("maquinas")
  const servicios = await ids("servicios")

  if (clientes.length) await borrar("arriendos (cliente)", sb.from("arriendos").delete().in("cliente_id", clientes))
  if (maquinas.length) {
    await borrar("arriendos (máquina)", sb.from("arriendos").delete().in("maquina_id", maquinas))
    await borrar("mantenciones", sb.from("mantenciones_maquinas").delete().in("maquina_id", maquinas))
    await borrar("fallas", sb.from("fallas_maquinas").delete().in("maquina_id", maquinas))
    await borrar("máquina-servicio", sb.from("maquina_servicio").delete().in("maquina_id", maquinas))
  }
  if (servicios.length) await borrar("servicios", sb.from("servicios").delete().in("id", servicios))
  if (maquinas.length) await borrar("máquinas", sb.from("maquinas").delete().in("id", maquinas))
  if (clientes.length) await borrar("clientes", sb.from("clientes_maquinaria").delete().in("id", clientes))
  await borrar("insumos", sb.from("insumos").delete().like("nombre", like))
  await borrar("proveedores", sb.from("proveedores").delete().like("nombre", like))
  await borrar("gastos", sb.from("gastos").delete().like("descripcion", like))
  await borrar("mediciones", sb.from("mediciones").delete().like("etiqueta", like))

  if (errores.length) console.warn("⚠️  No se pudo borrar todo:\n  " + errores.join("\n  "))
  else console.log(`Datos "${PREFIJO}" borrados`)
  await sb.auth.signOut()
}
