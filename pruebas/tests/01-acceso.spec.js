// PS-01 (humo) y PS-03 (seguridad multitenant)
import { test, expect } from "@playwright/test"
import { loginUI, evidencia, evidenciaTabla, esperarCarga } from "../lib/ui.js"
import { sesion, ok } from "../lib/supa.js"
import { PREFIJO, estado } from "../lib/entorno.js"

test.describe("PS-01 Login único y carga por rol", () => {
  test("usuario de lechería entra solo a lechería", async ({ page }) => {
    await loginUI(page, "lecheria")
    await expect(page).toHaveURL(/\/lecheria\/dashboard/)
    await esperarCarga(page)
    await evidencia(page, "PS-01_lecheria")
    // Si intenta entrar a maquinaria, vuelve a su zona
    await page.goto("/maquinaria/dashboard")
    await expect(page).toHaveURL(/\/lecheria\/dashboard/)
  })

  test("usuario de maquinaria entra solo a maquinaria", async ({ page }) => {
    await loginUI(page, "maquinaria")
    await expect(page).toHaveURL(/\/maquinaria\/dashboard/)
    await esperarCarga(page)
    await evidencia(page, "PS-01_maquinaria")
    await page.goto("/lecheria/dashboard")
    await expect(page).toHaveURL(/\/maquinaria\/dashboard/)
  })

  test("admin elige área y cambia entre lechería y maquinaria", async ({ page }) => {
    await loginUI(page, "admin")
    await expect(page).toHaveURL(/\/portal/)
    await evidencia(page, "PS-01_admin_portal")
    await page.getByRole("heading", { name: "Lechería" }).click()
    await expect(page).toHaveURL(/\/lecheria\/dashboard/)
    await page.getByRole("button", { name: "Ir a Maquinaria" }).click()
    await expect(page).toHaveURL(/\/maquinaria\/dashboard/)
    await esperarCarga(page)
    await evidencia(page, "PS-01_admin_maquinaria")
  })
})

test("PS-03 Aislamiento entre empresas", async ({ page }) => {
  const { run } = estado()
  const A = await sesion("admin")
  const B = await sesion("otra")
  const nombre = `${PREFIJO} Aislamiento ${run}`

  // A crea un producto; B no debe verlo ni poder modificarlo
  const insumo = ok(
    await A.sb.from("insumos").insert({ nombre, stock: 5, minimo: 1, unidad: "kg", precio: 0 }).select().single(),
    "empresa A crea insumo"
  )
  const porId = ok(await B.sb.from("insumos").select("id").eq("id", insumo.id), "B busca por id")
  const porNombre = ok(await B.sb.from("insumos").select("id").like("nombre", `${PREFIJO}%`), "B busca por nombre")
  const editado = ok(await B.sb.from("insumos").update({ stock: 999 }).eq("id", insumo.id).select(), "B intenta editar")
  const despues = ok(await A.sb.from("insumos").select("stock").eq("id", insumo.id).single(), "A relee su insumo")

  // Ninguna fila de A aparece en las consultas de B (tablas principales)
  const tablas = ["insumos", "clientes_maquinaria", "arriendos", "gastos", "mediciones", "animales"]
  const cruces = []
  for (const t of tablas) {
    const deA = new Set(((await A.sb.from(t).select("id").limit(1000)).data ?? []).map((r) => r.id))
    const deB = ((await B.sb.from(t).select("id").limit(1000)).data ?? []).map((r) => r.id)
    cruces.push([t, deB.filter((id) => deA.has(id)).length])
  }

  await evidenciaTabla(page, "PS-03", "Aislamiento entre empresas", [
    ["Empresa A / Empresa B", `${A.ctx.empresa_nombre ?? A.empresaId} / ${B.ctx.empresa_nombre ?? B.empresaId}`],
    ["Insumo creado por A", nombre],
    ["B lo busca por id", `${porId.length} resultado(s)`],
    ["B busca productos de prueba", `${porNombre.length} resultado(s)`],
    ["B intenta cambiar el stock a 999", `${editado.length} fila(s) modificada(s); stock en A = ${despues.stock}`],
    ...cruces.map(([t, n]) => [`Filas de A visibles para B en ${t}`, n]),
  ])

  expect(porId).toHaveLength(0)
  expect(porNombre).toHaveLength(0)
  expect(editado).toHaveLength(0)
  expect(despues.stock).toBe(5)
  for (const [t, n] of cruces) expect(n, `filas de A visibles para B en ${t}`).toBe(0)
  await Promise.all([A.sb.auth.signOut(), B.sb.auth.signOut()])
})
