// Antes de todas las pruebas: revisa los usuarios y crea los datos base de maquinaria
// (máquina, cliente, servicio y una mantención próxima) en la EMPRESA DE PRUEBA.
import fs from "node:fs"
import { sesion, ok } from "./lib/supa.js"
import { ARCHIVO_ESTADO, DIR_EVIDENCIAS, PREFIJO, fecha } from "./lib/entorno.js"

export default async function globalSetup() {
  fs.mkdirSync(DIR_EVIDENCIAS, { recursive: true })
  fs.rmSync(ARCHIVO_ESTADO, { force: true })

  // 1) Los cuatro usuarios inician sesión (si falla uno, se avisa antes de partir)
  const admin = await sesion("admin")
  for (const rol of ["lecheria", "maquinaria"]) {
    const s = await sesion(rol)
    if (s.empresaId !== admin.empresaId)
      throw new Error(`El usuario de ${rol} debe estar en la misma empresa de prueba que el admin`)
  }
  const otra = await sesion("otra")
  if (otra.empresaId === admin.empresaId)
    throw new Error("USUARIO_OTRA_EMPRESA debe pertenecer a OTRA empresa (empresa B)")

  // 2) Datos base con un código único por ejecución
  const run = Date.now().toString(36).slice(-5).toUpperCase()
  const { sb } = admin

  const maquina = ok(
    await sb.from("maquinas").insert({
      nombre: `${PREFIJO} Tractor ${run}`, modelo: "T-100", tipo: "Tractor",
      estado: "Disponible", precio: 0, unidad_cobro: "hora", notas: "",
    }).select().single(),
    "crear máquina de prueba"
  )
  const cliente = ok(
    await sb.from("clientes_maquinaria").insert({
      nombre: `${PREFIJO} Cliente ${run}`, tipo: "Agrícola", activo: true, codigo_pais: 56,
    }).select().single(),
    "crear cliente de prueba"
  )
  const servicio = ok(
    await sb.from("servicios").insert({
      nombre: `${PREFIJO} Siembra ${run}`, descripcion: "", unidad: "hectáreas", nota: "",
    }).select().single(),
    "crear servicio de prueba"
  )
  ok(await sb.from("maquina_servicio").insert({ maquina_id: maquina.id, servicio_id: servicio.id }), "unir máquina y servicio")
  ok(
    await sb.from("mantenciones_maquinas").insert({
      maquina_id: maquina.id, tipo: "Preventiva", estado: "Programada",
      inicio: fecha(7), fin: null, taller: `${PREFIJO} Taller`, notas: `${PREFIJO} mantención programada`,
    }),
    "crear mantención de prueba"
  )

  fs.writeFileSync(
    ARCHIVO_ESTADO,
    JSON.stringify({ run, empresaId: admin.empresaId, maquina, cliente, servicio }, null, 2)
  )
  await Promise.all([admin.sb.auth.signOut(), otra.sb.auth.signOut()])
}
