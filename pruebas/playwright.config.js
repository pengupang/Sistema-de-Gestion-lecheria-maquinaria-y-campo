/* global process */
// Configuración de las pruebas automáticas (Playwright).
// Correr desde la raíz del proyecto:  pnpm test:auto
import { defineConfig, devices } from "@playwright/test"
import path from "node:path"

const aqui = import.meta.dirname

// Lee pruebas/.env.test (usuarios de prueba, claves). No se sube a GitHub.
try {
  process.loadEnvFile(path.join(aqui, ".env.test"))
} catch {
  console.warn("⚠️  No se encontró pruebas/.env.test (copia .env.test.example y complétalo)")
}

const BASE_URL = process.env.BASE_URL || "http://localhost:5173"
const local = /localhost|127\.0\.0\.1/.test(BASE_URL)

export default defineConfig({
  testDir: "./tests",
  outputDir: "./resultados",
  // Las pruebas comparten datos (cliente, máquina...) y van en orden: un solo worker
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  globalSetup: "./global-setup.js",
  globalTeardown: "./global-teardown.js",
  reporter: [
    ["list"],
    ["html", { outputFolder: path.join(aqui, "reporte"), open: "never" }],
  ],
  use: {
    baseURL: BASE_URL,
    locale: "es-CL",
    timezoneId: "America/Santiago",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "escritorio", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 800 } } },
    // PS-07: las mismas vistas en tamaño celular
    { name: "movil", use: { ...devices["Pixel 7"] }, testMatch: /responsivo\.spec\.js/ },
  ],
  // Si BASE_URL es local, levanta la app con "pnpm dev" (usa tu .env de siempre)
  webServer: local
    ? {
        command: "pnpm dev --port 5173 --strictPort",
        cwd: path.join(aqui, ".."),
        url: BASE_URL,
        reuseExistingServer: true,
        timeout: 120_000,
      }
    : undefined,
})
