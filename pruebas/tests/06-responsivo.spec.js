// PS-07: las vistas principales en escritorio (1366 px) y en celular (Pixel 7).
// Corre en los dos proyectos de playwright.config.js. Revisa que nada se salga de la pantalla
// y deja una captura por vista para la revisión visual.
import { test, expect } from "@playwright/test"
import { loginUI, evidencia, esperarCarga } from "../lib/ui.js"

const VISTAS = [
  ["maq-dashboard", "/maquinaria/dashboard"],
  ["maq-arriendos", "/maquinaria/arriendos"],
  ["maq-calendario", "/maquinaria/calendario"],
  ["maq-registrar", "/maquinaria/registrar"],
  ["lec-dashboard", "/lecheria/dashboard"],
  ["lec-comidas", "/lecheria/comidas"],
  ["lec-mediciones", "/lecheria/mediciones"],
  ["lec-registrar", "/lecheria/registrar"],
]

test("PS-07 Uso en móvil y escritorio", async ({ page }, info) => {
  await loginUI(page, "admin")
  for (const [nombre, ruta] of VISTAS) {
    await test.step(nombre, async () => {
      await page.goto(ruta)
      await esperarCarga(page)
      // Ancho que sobra hacia el lado (scroll horizontal de la página o del contenido principal)
      const sobra = await page.evaluate(() => {
        const main = document.querySelector("main")
        const doc = document.documentElement.scrollWidth - window.innerWidth
        const cont = main ? main.scrollWidth - main.clientWidth : 0
        return Math.max(doc, cont)
      })
      await evidencia(page, `PS-07_${info.project.name}_${nombre}`)
      expect.soft(sobra, `${nombre}: contenido más ancho que la pantalla`).toBeLessThanOrEqual(1)
    })
  }
})
