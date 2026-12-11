// Ayudas para las pruebas en el navegador
import fs from "node:fs"
import path from "node:path"
import { expect } from "@playwright/test"
import { credenciales, DIR_EVIDENCIAS } from "./entorno.js"

// Inicia sesión por la pantalla de login y espera salir de "/"
export async function loginUI(page, rol) {
  const { usuario, clave } = credenciales(rol)
  await page.goto("/")
  await page.getByPlaceholder("tu usuario").fill(usuario)
  await page.locator('input[type="password"]').fill(clave)
  await page.getByRole("button", { name: "Entrar a la plataforma" }).click()
  await page.waitForURL((url) => url.pathname !== "/", { timeout: 20_000 })
}

// Campo de un formulario (<Campo label="..."> de TarjetaFormulario): el control que sigue a su etiqueta.
// inicio=true para etiquetas que cambian al final, como "Cantidad (hectáreas)".
export function campo(page, etiqueta, { inicio = false } = {}) {
  const cond = inicio ? `starts-with(normalize-space(.), "${etiqueta}")` : `normalize-space(.)="${etiqueta}"`
  return page.locator(`xpath=//label[${cond}]/following-sibling::*[1]`).first()
}

export const botonGuardar = (page) => page.getByRole("button", { name: "Guardar", exact: true })

// Pulsa "Guardar" y espera a que Supabase confirme la escritura antes de seguir.
// Evita que la prueba cambie de página mientras el guardado aún viaja (falla a ratos).
export async function guardarYEsperar(page) {
  const escritura = page.waitForResponse(
    (r) => r.url().includes("/rest/v1/") && !r.url().includes("/rest/v1/rpc/") && ["POST", "PATCH", "PUT"].includes(r.request().method()),
    { timeout: 15_000 }
  )
  await botonGuardar(page).click()
  const r = await escritura
  if (!r.ok()) throw new Error(`Guardar falló (${r.status()}): ${(await r.text()).slice(0, 300)}`)
  await page.waitForLoadState("networkidle").catch(() => {})
}

// Espera a que termine de cargar la página (sin textos "Cargando...")
export async function esperarCarga(page) {
  await page.waitForLoadState("networkidle").catch(() => {})
  await expect(page.getByText(/^Cargando/)).toHaveCount(0, { timeout: 15_000 })
}

// Captura de evidencia: evidencias/<nombre>.png
export async function evidencia(page, nombre, { completa = true } = {}) {
  fs.mkdirSync(DIR_EVIDENCIAS, { recursive: true })
  await page.screenshot({ path: path.join(DIR_EVIDENCIAS, `${nombre}.png`), fullPage: completa })
}

// Evidencia para pruebas sin pantalla (consultas a Supabase, IA): arma una tabla y la captura
export async function evidenciaTabla(page, nombre, titulo, filas) {
  const esc = (t) => String(t ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c])
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    body{font-family:Arial,sans-serif;margin:24px;color:#1e293b}
    h1{font-size:18px;margin:0 0 4px} p{color:#64748b;font-size:12px;margin:0 0 14px}
    table{border-collapse:collapse;width:100%;font-size:13px}
    td,th{border:1px solid #cbd5e1;padding:7px 10px;text-align:left;vertical-align:top}
    th{background:#b00000;color:#fff;width:34%}
  </style></head><body>
    <h1>${esc(nombre)} — ${esc(titulo)}</h1>
    <p>Ejecutada el ${new Date().toLocaleString("es-CL")}</p>
    <table>${filas.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</table>
  </body></html>`
  await page.setViewportSize({ width: 900, height: 600 })
  await page.setContent(html)
  await evidencia(page, nombre)
}