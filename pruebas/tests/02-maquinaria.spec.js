// PS-02, PS-10, PS-09 y PS-11 (clientes). Van en orden: PS-10 y PS-09 usan el arriendo de PS-02.
import { test, expect } from "@playwright/test"
import { loginUI, campo, botonGuardar, guardarYEsperar, evidencia, esperarCarga } from "../lib/ui.js"
import { sesion, ok } from "../lib/supa.js"
import { PREFIJO, estado, fecha, rutAleatorio } from "../lib/entorno.js"

test.describe.configure({ mode: "serial" })

test.beforeEach(async ({ page }) => {
  await loginUI(page, "admin")
})

async function llenarArriendo(page, { cliente, servicio, maquina, inicio, fin, monto }) {
  await campo(page, "Cliente").selectOption({ label: cliente })
  await campo(page, "Servicio").selectOption({ label: servicio })
  await campo(page, "Máquina").selectOption({ label: `${maquina.nombre} ${maquina.modelo}` })
  await campo(page, "Inicio").fill(inicio)
  await campo(page, "Término").fill(fin)
  await campo(page, "Cantidad", { inicio: true }).fill("5")
  await campo(page, "Estado").selectOption("Activo")
  await campo(page, "Predio / fundo donde se trabaja").fill(`${PREFIJO} Predio`)
  await campo(page, "Monto neto acordado (CLP)").fill(String(monto))
  await campo(page, "Pago").selectOption({ label: "Pendiente" })
}

test("PS-02 Registro de arriendo", async ({ page }) => {
  const { cliente, servicio, maquina } = estado()
  await page.goto("/maquinaria/registrar?tipo=arriendo")
  await expect(page.getByRole("heading", { name: "Nuevo arriendo" })).toBeVisible()
  await esperarCarga(page)

  // Vacío: muestra error y no guarda
  await botonGuardar(page).click()
  await expect(page.getByText("Selecciona un cliente")).toBeVisible()
  await evidencia(page, "PS-02_vacio", { completa: false })

  // Completo, con el monto que define el admin y pago pendiente
  await llenarArriendo(page, {
    cliente: cliente.nombre, servicio: servicio.nombre, maquina,
    inicio: fecha(0), fin: fecha(1), monto: 150000,
  })
  await botonGuardar(page).click()
  await page.getByPlaceholder("Buscar...").fill(cliente.nombre)
  const fila = page.locator("tr", { hasText: cliente.nombre })
  await expect(fila).toHaveCount(1)
  await expect(fila).toContainText("$150.000")
  await expect(fila).toContainText("Pendiente")
  await evidencia(page, "PS-02")

  // En la base quedó con ese precio y sin pagar
  const { sb } = await sesion("admin")
  const filas = ok(await sb.from("arriendos").select("monto, pagado").eq("cliente_id", cliente.id), "leer arriendo")
  expect(filas.map((a) => ({ monto: Number(a.monto), pagado: a.pagado }))).toEqual([{ monto: 150000, pagado: false }])
  await sb.auth.signOut()
})

test("PS-10 Calendario sin sobreposición", async ({ page }) => {
  const { cliente, servicio, maquina } = estado()
  await page.goto("/maquinaria/registrar?tipo=arriendo")
  await esperarCarga(page)

  // Misma máquina, fechas que se cruzan con el arriendo de PS-02
  await llenarArriendo(page, {
    cliente: cliente.nombre, servicio: servicio.nombre, maquina,
    inicio: fecha(1), fin: fecha(2), monto: 90000,
  })
  await expect(page.getByText(/Esta máquina ya está arrendada a/)).toBeVisible()
  await botonGuardar(page).click()
  await expect(page.getByText("La máquina ya tiene un arriendo en esas fechas", { exact: false })).toBeVisible()
  await evidencia(page, "PS-10_bloqueo", { completa: false })

  const { sb } = await sesion("admin")
  const n = ok(await sb.from("arriendos").select("id").eq("maquina_id", maquina.id), "contar arriendos")
  expect(n).toHaveLength(1)
  await sb.auth.signOut()

  // El arriendo aparece en el calendario con la máquina
  await page.goto("/maquinaria/calendario")
  await esperarCarga(page)
  await expect(page.getByText(maquina.nombre, { exact: false }).first()).toBeVisible()
  await evidencia(page, "PS-10")
})

test("PS-09 Dashboard de maquinaria", async ({ page }) => {
  const { cliente, maquina } = estado()
  await page.goto("/maquinaria/dashboard")
  await esperarCarga(page)
  await expect(page.getByRole("heading", { name: "Arriendos recientes" })).toBeVisible()
  await expect(page.getByText(cliente.nombre).first()).toBeVisible()
  await expect(page.getByRole("heading", { name: "Próximas mantenciones" })).toBeVisible()
  await expect(page.getByText(maquina.nombre, { exact: false }).first()).toBeVisible()
  await evidencia(page, "PS-09")
})

test("PS-11 Agenda de clientes (maquinaria)", async ({ page }) => {
  const { run } = estado()
  const nombre = `${PREFIJO} Cliente UI ${run}`
  await page.goto("/maquinaria/registrar?tipo=cliente")
  await esperarCarga(page)
  await campo(page, "Nombre / Empresa").fill(nombre)
  await campo(page, "RUT").fill(rutAleatorio())
  await campo(page, "Teléfono").fill("+56 9 1234 5678")
  await campo(page, "Email").fill("prueba.auto@example.com")
  await campo(page, "Comuna").fill("Río Bueno")
  await campo(page, "Tipo").selectOption("Lechería")
  await campo(page, "Estado").selectOption({ label: "Activo" })
  await guardarYEsperar(page)
  await expect(page.getByRole("heading", { name: "Nuevo cliente" })).toBeVisible()

  await page.goto("/maquinaria/clientes")
  await esperarCarga(page)
  await page.getByPlaceholder("Buscar nombre, RUT, comuna o email...").fill(run)
  await expect(page.getByText(nombre).first()).toBeVisible()
  const filtroEstado = page.locator("select").filter({ has: page.locator('option[value="inactivos"]') })
  await filtroEstado.selectOption("inactivos")
  await expect(page.getByText(nombre)).toHaveCount(0)
  await filtroEstado.selectOption("activos")
  await expect(page.getByText(nombre).first()).toBeVisible()
  await evidencia(page, "PS-11_clientes")
})