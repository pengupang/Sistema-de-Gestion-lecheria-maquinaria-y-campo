/* global process */
// PS-14: la IA (Groq) entrega una recomendación válida en menos de 3 s.
// Usa la misma llamada que src/lib/groq.js, con una medición de ejemplo.
import { test, expect } from "@playwright/test"
import { evidenciaTabla } from "../lib/ui.js"

test("PS-14 Recomendación de la IA", async ({ page }) => {
  const clave = process.env.GROQ_API_KEY
  test.skip(!clave, "Falta GROQ_API_KEY en pruebas/.env.test")

  const prompt = `Sos un asistente agronómico. Analizá SOLO estos 6 parámetros medidos en terreno (no inventes otros nutrientes):
- Nitrógeno: 18
- Fósforo: 9
- Potasio: 120
- pH: 5.4
- Humedad del suelo: 32%
- Conductividad eléctrica: 210

Respondé ÚNICAMENTE con un JSON válido, sin texto adicional, con esta forma exacta:
{
  "estado_general": "una frase corta resumiendo el estado del terreno",
  "alertas": ["alerta 1", "alerta 2"],
  "recomendaciones": [
    { "accion": "qué hacer", "prioridad": "alta|media|baja", "motivo": "por qué" }
  ]
}
Si no hay alertas, "alertas" debe ser un array vacío.`

  const t0 = Date.now()
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${clave}` },
    body: JSON.stringify({
      model: "openai/gpt-oss-120b", // el mismo modelo que la app
      messages: [{ role: "user", content: prompt }],
      temperature: 0.3,
      response_format: { type: "json_object" },
    }),
  })
  const ms = Date.now() - t0
  const cuerpo = await res.json()
  let rec = null
  try {
    rec = JSON.parse(cuerpo.choices[0].message.content)
  } catch {
    /* se informa abajo */
  }

  await evidenciaTabla(page, "PS-14", "Recomendación de la IA", [
    ["Respuesta HTTP", res.status],
    ["Tiempo de respuesta", `${ms} ms (meta: menos de 3000 ms)`],
    ["Estado general", rec?.estado_general ?? "—"],
    ["Alertas", rec?.alertas?.join(" · ") || "—"],
    ["Recomendaciones", rec?.recomendaciones?.map((r) => `[${r.prioridad}] ${r.accion}`).join(" · ") || "—"],
    ["Error", res.ok ? "—" : cuerpo?.error?.message ?? "desconocido"],
  ])

  expect(res.ok).toBeTruthy()
  expect(rec, "la respuesta es un JSON válido").not.toBeNull()
  expect(typeof rec.estado_general).toBe("string")
  expect(Array.isArray(rec.alertas)).toBeTruthy()
  expect(rec.recomendaciones.length).toBeGreaterThan(0)
  expect(ms).toBeLessThan(3000)
})
