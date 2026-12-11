// PS-04 (inventario y alerta de stock), PS-11 (proveedores) y PS-12 (reportes)
import { test, expect } from "@playwright/test"
import { loginUI, campo, botonGuardar, guardarYEsperar, evidencia, esperarCarga } from "../lib/ui.js"
import { sesion, ok } from "../lib/supa.js"
import { PREFIJO, estado, fecha, rutAleatorio, soloNumero } from "../lib/entorno.js"

test.beforeEach(async ({ page }) => {
  await loginUI(page, "admin")
})

test("PS-04 Inventario de alimento y alerta de stock", async ({ page }) => {
  const { run } = estado()
  const nombre = `${PREFIJO} Concentrado ${run}`
  await page.goto("/lecheria/registrar?tipo=insumo")
  await esperarCarga(page)

  // Producto nuevo con stock sobre el mínimo
  await campo(page, "Nombre").fill(nombre)
  await campo(page, "Categoría").fill("Concentrado")
  await campo(page, "Unidad").selectOption("kg")
  await campo(page, "Stock actual").fill("100")
  await campo(page, "Stock mínimo (alerta)").fill("20")
  await botonGuardar(page).click()
  await page.getByPlaceholder("Buscar...").fill(nombre)
  const fila = page.locator("tr", { hasText: nombre })
  await expect(fila).toContainText("OK")

  // Se consume: el stock queda bajo el mínimo
  await fila.getByTitle("Editar").click()
  await expect(page.getByRole("heading", { name: "Editar producto" })).toBeVisible()
  await campo(page, "Stock actual").fill("10")
  await botonGuardar(page).click()
  await page.getByPlaceholder("Buscar...").fill(nombre)
  await expect(page.locator("tr", { hasText: nombre })).toContainText("Stock bajo")
  await evidencia(page, "PS-04_registro")

  // Aparece en la tabla de alertas del dashboard
  await page.goto("/lecheria/dashboard")
  await esperarCarga(page)
  await expect(page.getByRole("heading", { name: "Alertas de stock bajo" })).toBeVisible()
  await expect(page.locator("tr", { hasText: nombre })).toBeVisible()
  await evidencia(page, "PS-04")

  // Y marcado en amarillo en Comidas
  await page.goto("/lecheria/comidas")
  await esperarCarga(page)
  await page.getByPlaceholder("Buscar producto...").fill(run)
  await expect(page.locator("tr", { hasText: nombre })).toContainText("Stock bajo")
  await evidencia(page, "PS-04_comidas")
})

test("PS-11 Agenda de proveedores (lechería)", async ({ page }) => {
  const { run } = estado()
  const nombre = `${PREFIJO} Proveedor ${run}`
  await page.goto("/lecheria/registrar?tipo=proveedor")
  await esperarCarga(page)
  await campo(page, "Nombre empresa").fill(nombre)
  await campo(page, "RUT").fill(rutAleatorio())
  await campo(page, "Rubro").fill(`Alimentos ${run}`)
  await campo(page, "Contacto").fill("Contacto de prueba")
  await campo(page, "Teléfono").fill("+56 9 1234 5678")
  await campo(page, "Email").fill("proveedor.auto@example.com")
  await campo(page, "Comuna").fill("Osorno")
  await guardarYEsperar(page)
  await expect(page.getByRole("heading", { name: "Nuevo proveedor" })).toBeVisible()

  await page.goto("/lecheria/proveedores")
  await esperarCarga(page)
  const buscador = page.getByPlaceholder("Buscar empresa, RUT o rubro...")
  await buscador.fill(nombre)
  await expect(page.getByText(nombre).first()).toBeVisible()
  await buscador.fill(`Alimentos ${run}`) // también por rubro
  await expect(page.getByText(nombre).first()).toBeVisible()
  await evidencia(page, "PS-11_proveedores")
})

test("PS-12 Reportes de ingresos y gastos", async ({ page }) => {
  const { run } = estado()
  const { sb } = await sesion("admin")
  const mesPasado = (() => {
    const d = new Date()
    d.setDate(1)
    d.setMonth(d.getMonth() - 1)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-15`
  })()
  ok(
    await sb.from("gastos").insert([
      { fecha: fecha(0), categoria: "Alimentación", descripcion: `${PREFIJO} gasto alimento ${run}`, monto: 120000 },
      { fecha: fecha(0), categoria: "Veterinario", descripcion: `${PREFIJO} gasto veterinario ${run}`, monto: 30000 },
      { fecha: mesPasado, categoria: "Alimentación", descripcion: `${PREFIJO} gasto mes pasado ${run}`, monto: 50000 },
    ]),
    "crear gastos de prueba"
  )
  // Total del mes según la base (todos los gastos del mes de la empresa)
  const hoy = new Date()
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`
  const desde = iso(hoy)
  const hasta = iso(new Date(hoy.getFullYear(), hoy.getMonth() + 1, 1))
  const delMes = ok(await sb.from("gastos").select("monto").gte("fecha", desde).lt("fecha", hasta), "gastos del mes")
  const totalBD = delMes.reduce((s, g) => s + Number(g.monto), 0)

  await page.goto("/lecheria/historicos")
  await esperarCarga(page)
  await expect(page.getByRole("heading", { name: "Distribución por categoría" })).toBeVisible()
  await expect(page.getByText(`${PREFIJO} gasto alimento ${run}`)).toBeVisible()
  const valorMes = await page.getByText("Gastos este mes").locator("xpath=preceding-sibling::p[1]").innerText()
  await evidencia(page, "PS-12_gastos")
  expect(soloNumero(valorMes), "la tarjeta 'Gastos este mes' coincide con la base").toBe(totalBD)

  // Reportes de maquinaria: cargan sus gráficos sin error
  await page.goto("/maquinaria/historicos")
  await esperarCarga(page)
  await expect(page.getByRole("main").getByRole("heading", { name: "Datos Históricos" })).toBeVisible()
  await expect(page.getByText(/^Error/)).toHaveCount(0)
  await evidencia(page, "PS-12_ingresos")
  await page.goto("/maquinaria/facturacion")
  await esperarCarga(page)
  await expect(page.getByRole("main").getByRole("heading", { name: /Facturas emitidas por mes/ })).toBeVisible()
  await evidencia(page, "PS-12_facturacion")
  await sb.auth.signOut()
})