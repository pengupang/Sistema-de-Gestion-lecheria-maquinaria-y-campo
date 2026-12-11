// PS-06 (estrés), PD-06 (alerta de camas de terneros con datos simulados) y PD-05 (token inválido)
import fs from "node:fs"
import path from "node:path"
import { test, expect } from "@playwright/test"
import { loginUI, evidencia, evidenciaTabla, esperarCarga } from "../lib/ui.js"
import { sesion, ok, tipoCamas, clienteAnonimo } from "../lib/supa.js"
import { PREFIJO, AQUI, estado } from "../lib/entorno.js"

test.describe.configure({ mode: "serial" })

// Lectura simulada de una cama de terneros (columnas que muestra MedicionesEnVivo.jsx)
const lectura = (empresaId, tipoId, etiqueta, valores) => ({
  empresa_id: empresaId, tipo_objetivo_id: tipoId, etiqueta,
  temperatura_ambiente: 15, humedad_ambiente: 60, temperatura_suelo: 20, humedad_suelo: 40, ...valores,
})

test("PS-06 Carga de 50 mediciones seguidas", async ({ page }) => {
  const { run } = estado()
  const { sb, empresaId } = await sesion("admin")
  const tipo = await tipoCamas(sb)
  const etiqueta = `${PREFIJO} carga ${run}`

  // 50 envíos simultáneos, como si llegaran muchos sensores a la vez
  const t0 = Date.now()
  const resultados = await Promise.all(
    Array.from({ length: 50 }, (_, i) =>
      sb.from("mediciones").insert(lectura(empresaId, tipo.id, etiqueta, { temperatura_ambiente: 10 + (i % 10) }))
    )
  )
  const msEnvio = Date.now() - t0
  const fallidos = resultados.filter((r) => r.error)
  const guardadas = ok(await sb.from("mediciones").select("id").eq("etiqueta", etiqueta), "contar mediciones")
  const unicas = new Set(guardadas.map((m) => m.id)).size

  // Tiempo de carga de la vista con esas lecturas
  await loginUI(page, "admin")
  const t1 = Date.now()
  await page.goto("/lecheria/mediciones?vista=vivo")
  await expect(page.getByText(etiqueta).filter({ visible: true }).first()).toBeVisible({ timeout: 15_000 })
  const msVista = Date.now() - t1
  await evidencia(page, "PS-06_vista")

  await evidenciaTabla(page, "PS-06", "50 mediciones seguidas", [
    ["Envíos", 50],
    ["Envíos con error", fallidos.length ? `${fallidos.length}: ${fallidos[0].error.message}` : 0],
    ["Registros guardados", guardadas.length],
    ["Registros distintos (sin duplicados)", unicas],
    ["Tiempo total de envío", `${msEnvio} ms`],
    ["Carga de la vista Mediciones", `${msVista} ms (meta: menos de 3000 ms)`],
  ])
  expect(fallidos, "envíos con error").toHaveLength(0)
  expect(guardadas).toHaveLength(50)
  expect(unicas).toBe(50)
  expect(msVista).toBeLessThan(3000)
  await sb.auth.signOut()
})

test("PD-06 Alerta en camas de terneros (mockup)", async ({ page }) => {
  const { run } = estado()
  const { sb, empresaId } = await sesion("admin")
  const tipo = await tipoCamas(sb)
  const normal = `${PREFIJO} cama-normal ${run}`
  const alta = `${PREFIJO} cama-humeda ${run}`

  await loginUI(page, "admin")
  await page.goto("/lecheria/mediciones?vista=vivo")
  await esperarCarga(page)

  // 1) Lectura dentro del rango (humedad de cama 50 %): no debe alertar
  ok(await sb.from("mediciones").insert(lectura(empresaId, tipo.id, normal, { humedad_suelo: 50 })), "lectura normal")
  await expect(page.getByText(normal).first()).toBeVisible({ timeout: 10_000 })
  const alerta = page.getByText(/cama\(s\)\s*con valores fuera del rango/)
  if (await alerta.count()) await expect(alerta).not.toContainText(normal)
  await evidencia(page, "PD-06_normal")

  // 2) Lectura sobre el umbral (humedad de cama 85 % > 70 %): debe alertar en menos de 3 s, sin recargar
  const t0 = Date.now()
  ok(await sb.from("mediciones").insert(lectura(empresaId, tipo.id, alta, { humedad_suelo: 85 })), "lectura alta")
  await expect(alerta).toContainText(alta, { timeout: 10_000 })
  const ms = Date.now() - t0
  await evidencia(page, "PD-06")

  await evidenciaTabla(page, "PD-06_tiempo", "Alerta de cama de terneros", [
    ["Lectura normal", `${normal} · humedad de cama 50 % → sin alerta`],
    ["Lectura alta", `${alta} · humedad de cama 85 % (umbral 70 %)`],
    ["Tiempo hasta ver la alerta", `${ms} ms (meta: menos de 3000 ms)`],
  ])
  expect(ms, "la alerta aparece sin recargar en menos de 3 s (requiere Realtime activo en mediciones)").toBeLessThan(3000)
  await sb.auth.signOut()
})

test("PD-05 Token de dispositivo inválido", async ({ page }) => {
  const archivo = path.join(AQUI, "datos", "medicion-dispositivo.json")
  const conf = JSON.parse(fs.readFileSync(archivo, "utf8"))
  test.skip(
    JSON.stringify(conf).includes("COMPLETAR"),
    "Completa pruebas/datos/medicion-dispositivo.json con lo que envía el ESP32 a registrar_medicion"
  )
  const { sb } = await sesion("admin")
  const contar = async () => (await sb.from("mediciones").select("id", { count: "exact", head: true })).count
  const cAntes = await contar()
  const anon = clienteAnonimo() // el ESP32 no inicia sesión: solo manda su token
  const r = await anon.rpc(conf.funcion, { ...conf.parametros, [conf.campo_token]: "token-invalido-prueba-auto" })
  const despues = await contar()

  await evidenciaTabla(page, "PD-05", "Token de dispositivo inválido", [
    ["Función llamada", conf.funcion],
    ["Token enviado", "token-invalido-prueba-auto"],
    ["Respuesta de Supabase", r.error ? `${r.error.code ?? ""} ${r.error.message}` : `sin error: ${JSON.stringify(r.data)}`],
    ["Mediciones antes / después", `${cAntes ?? "?"} / ${despues ?? "?"}`],
  ])
  expect(r.error, "Supabase debe rechazar el token").toBeTruthy()
  // PGRST202 = la función o sus parámetros no calzan: eso no prueba el token, revisa el JSON
  expect(r.error.code, "los parámetros del JSON no coinciden con registrar_medicion").not.toBe("PGRST202")
  expect(despues).toBe(cAntes)
  await sb.auth.signOut()
})