# Pruebas automáticas

Pruebas del plan de pruebas que corren solas con [Playwright](https://playwright.dev). Abren la app en un navegador, llenan los formularios, revisan el resultado y guardan una captura por prueba en `pruebas/evidencias/`. Esas capturas van en la columna **Evidencia** del Excel.

Las pruebas del bot (PB-01 a PB-04, PS-05), de los sensores (PD-01 a PD-04) y la beta con el cliente (PS-08) se hacen a mano.

## 1. Preparar (una sola vez)

Desde la raíz del proyecto:

```bash
pnpm add -D @playwright/test
pnpm pkg set scripts.test:auto="playwright test -c pruebas" scripts.test:auto:reporte="playwright show-report pruebas/reporte"
pnpm exec playwright install chromium
```

`@playwright/test` es el paquete oficial de Microsoft. `@supabase/supabase-js` ya está en el proyecto.

Después:

1. Copia `pruebas/.env.test.example` como `pruebas/.env.test` y complétalo. **No lo subas a GitHub** (ya está en `pruebas/.gitignore`).
2. En Supabase debe existir una **empresa de prueba** con los módulos lechería y maquinaria, y estos usuarios:
   - un admin, un usuario de lechería y uno de maquinaria, los tres en esa empresa;
   - un usuario de **otra empresa** para la prueba de aislamiento (PS-03).
3. Tu `.env` normal de la app sigue igual. Si `BASE_URL` es `localhost`, las pruebas levantan la app solas con `pnpm dev`.

> Usa una empresa de prueba, nunca la del cliente: las pruebas crean datos y al final los borran.

## 2. Correr

```bash
pnpm test:auto            # todas
pnpm test:auto -g PS-04   # solo una prueba
pnpm test:auto:reporte    # abre el reporte HTML
```

Al terminar se borra todo lo que empieza con `PRUEBA-AUTO`. Si quieres conservarlo (por ejemplo, para repetir capturas), pon `MANTENER_DATOS=1` en `.env.test`.

## 3. Qué prueba cada archivo

| Archivo | Pruebas | Evidencias |
| --- | --- | --- |
| `01-acceso.spec.js` | PS-01 login y roles · PS-03 aislamiento entre empresas | `PS-01_*.png`, `PS-03.png` |
| `02-maquinaria.spec.js` | PS-02 arriendo · PS-10 sin sobreposición · PS-09 dashboard · PS-11 clientes | `PS-02*.png`, `PS-10*.png`, `PS-09.png`, `PS-11_clientes.png` |
| `03-lecheria.spec.js` | PS-04 stock bajo · PS-11 proveedores · PS-12 reportes | `PS-04*.png`, `PS-11_proveedores.png`, `PS-12_*.png` |
| `04-mediciones.spec.js` | PS-06 50 mediciones · PD-06 alerta de camas (datos simulados) · PD-05 token inválido | `PS-06*.png`, `PD-06*.png`, `PD-05.png` |
| `05-ia.spec.js` | PS-14 respuesta de la IA en menos de 3 s | `PS-14.png` |
| `06-responsivo.spec.js` | PS-07 vistas en escritorio y en celular (Pixel 7) | `PS-07_<escritorio/movil>_<vista>.png` |
| `07-pendientes.spec.js` | PS-13 (marcada como pendiente, ver abajo) | — |

Las pruebas que no tienen pantalla (PS-03, PS-06, PS-14, PD-05) generan una tabla con los valores medidos y la capturan, así también quedan con imagen.

## 4. A tener en cuenta

- **Rama:** se escribieron sobre el código de `main`. Si en `dev` cambian textos de botones, etiquetas o rutas, hay que ajustar el selector en la prueba que falle.
- **PS-02:** la app registra el pago como *Pagado / Pendiente* (no hay pagos parciales). La prueba revisa que el arriendo quede con el monto que puso el admin y en estado Pendiente.
- **PS-06 y PD-06:** insertan las lecturas directo en la tabla `mediciones` con la sesión del admin, no por `registrar_medicion`. PD-06 necesita que **Realtime** esté activo en `mediciones`, porque la alerta debe aparecer sin recargar.
- **PD-05:** completa `pruebas/datos/medicion-dispositivo.json` con los parámetros que el ESP32 envía a `registrar_medicion`. Mientras diga `COMPLETAR`, la prueba se omite.
- **PS-13:** en `main` la web no tiene retiros con origen y destino ni una bandeja de validación. Queda pendiente hasta que exista esa pantalla.
- **PS-14:** usa la clave de Groq (`GROQ_API_KEY`) y gasta una llamada por ejecución.
