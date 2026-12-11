// Pruebas que hoy no se pueden automatizar contra la versión del repo.
import { test } from "@playwright/test"

test.fixme("PS-13 Trazabilidad y validación de retiros", async () => {
  // En la rama main la web no tiene registro de retiros con origen/destino ni bandeja de validación
  // (movimientos_insumo solo se lee desde el bot). Cuando exista esa pantalla, se automatiza aquí.
})
