import { useState } from "react"
import { arriendos as api } from "@/services/maquinaria"
import { leerCSV, descargarCSV } from "@/lib/exportar"
import { validarArriendos } from "@/lib/importarArriendos"
import { clp, fechaCL } from "@/lib/formato"
import s, { AZUL } from "@/pages/EstilosMaquinaria"
import tw from "@/lib/ui"

const COLUMNAS = [
  "Máquina",
  "Servicio",
  "Inicio",
  "Término",
  "Cantidad",
  "Unidad",
  "Monto",
  "Pagado",
  "Estado",
  "Predio",
  "Comuna"
]

const OBLIGATORIAS = [
  "Máquina",
  "Servicio",
  "Inicio",
  "Cantidad",
  "Monto"
]

export default function ImportarArriendos({
  catalogo,
  onImportado
}) {
  const [archivo, setArchivo] = useState("")
  const [revision, setRevision] = useState([])
  const [soloErrores, setSoloErrores] = useState(false)
  const [error, setError] = useState(null)
  const [aviso, setAviso] = useState(null)
  const [importando, setImportando] = useState(false)
  const [inputKey, setInputKey] = useState(0)

  const validas = revision.filter(r => r.datos)
  const conError = revision.filter(r => !r.datos)

  const visibles = soloErrores ? conError : revision

  const descargarPlantilla = () => {
    const m = catalogo?.maquinas?.[0]
    const sv = catalogo?.servicios?.[0]

    const ejemplo = {
      Máquina: m
        ? `${m.nombre} ${m.modelo ?? ""}`.trim()
        : "Nombre y modelo",

      Servicio: sv?.nombre ?? "Nombre del servicio",
      Inicio: "15-03-2025",
      Término: "16-03-2025",
      Cantidad: "12,5",
      Unidad: "hectáreas",
      Monto: "450000",
      Pagado: "Sí",
      Estado: "Finalizado",
      Predio: "",
      Comuna: ""
    }

    descargarCSV(
      "plantilla-arriendos",

      COLUMNAS.map(t => ({
        titulo: t,
        valor: f => f[t]
      })),

      [ejemplo]
    )
  }

  const leerArchivo = async e => {
    const f = e.target.files[0]

    setError(null)
    setAviso(null)
    setRevision([])

    if (!f) return

    setArchivo(f.name)

    try {
      const filas = leerCSV(await f.text())

      if (!filas.length) {
        return setError("El archivo no tiene filas con datos.")
      }

      const faltan = OBLIGATORIAS.filter(
        c => !(c in filas[0])
      )

      if (faltan.length) {
        return setError(
          `Faltan columnas: ${faltan.join(", ")}. Descarga la plantilla para ver el formato.`
        )
      }

      setRevision(
        validarArriendos(filas, catalogo ?? {})
      )

    } catch (err) {
      setError(`No se pudo leer el archivo: ${err.message}`)
    }
  }

  const importar = async () => {
    if (!validas.length) return

    if (!window.confirm(
      `¿Importar ${validas.length} arriendos? Las ${conError.length} filas con error se omitirán.`
    )) {
      return
    }

    try {
      setImportando(true)
      setError(null)

      await api.crearVarios(
        validas.map(r => r.datos)
      )

      setAviso(`Se importaron ${validas.length} arriendos.`)

      setRevision([])
      setArchivo("")
      setInputKey(k => k + 1)

    } catch (err) {
      setError(`No se pudo completar la importación: ${err.message}`)
      return

    } finally {
      setImportando(false)
    }

    try {
      await onImportado?.()
    } catch (err) {
      setError(`Los arriendos se guardaron, pero no se pudo actualizar la vista: ${err.message}`)
    }
  }

  return (
    <div
      className={tw.tableCard}
      style={{
        padding: 20,
        display: "flex",
        flexDirection: "column",
        gap: 14
      }}
    >

      <div>
        <h3 style={{ ...s.modalTitle, color: AZUL }}>
          Importar historial de arriendos
        </h3>

        <p style={s.sub}>
          Sube un CSV con el formato de la plantilla
          (o un archivo exportado desde Arriendos).
          Primero verás una revisión; nada se guarda
          hasta que confirmes.
        </p>
      </div>

      <div className={tw.filtros}>

        <button
          style={s.btnCancel}
          onClick={descargarPlantilla}
        >
          Descargar plantilla
        </button>

        <input
          key={inputKey}
          type="file"
          accept=".csv,text/csv"
          onChange={leerArchivo}
        />

      </div>

      {error && (
        <div style={s.errorBox}>{error}</div>
      )}

      {aviso && (
        <div style={{
          ...s.errorBox,
          backgroundColor: "#D1FAE5",
          color: "#065F46",
          borderColor: "#A7F3D0"
        }}>
          {aviso}
        </div>
      )}

      {revision.length > 0 && (
        <>
          <div
            className={tw.filtros}
            style={{ justifyContent: "space-between" }}
          >
            <p style={{ ...s.sub, margin: 0 }}>
              <b>{archivo}</b>:
              {" "}{validas.length} listas para importar
              {" · "}{conError.length} con errores
            </p>

            <div className={tw.filtros}>

              <label style={{
                fontSize: 13,
                display: "flex",
                gap: 6,
                alignItems: "center"
              }}>
                <input
                  type="checkbox"
                  checked={soloErrores}
                  onChange={e => setSoloErrores(e.target.checked)}
                />

                Ver solo errores
              </label>

              <button
                style={s.btnCancel}
                onClick={importar}
                disabled={!validas.length || importando}
              >
                {importando
                  ? "Importando…"
                  : `Importar ${validas.length}`}
              </button>

            </div>
          </div>

          <div style={{ overflowX: "auto" }}>

            <table className={tw.table}>

              <thead>
                <tr>
                  {[
                    "Línea",
                    "Predio",
                    "Máquina",
                    "Inicio",
                    "Monto",
                    "Revisión"
                  ].map(h => (
                    <th key={h} className={tw.th}>{h}</th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {visibles.map(r => (
                  <tr
                    key={r.linea}
                    style={{
                      backgroundColor: r.datos
                        ? "#F0FDF4"
                        : "#FEF2F2"
                    }}
                  >
                    <td className={tw.td}>{r.linea}</td>

                    <td className={tw.td}>
                      {r.original["Predio"]}
                    </td>

                    <td className={tw.td}>
                      {r.original["Máquina"]}
                    </td>

                    <td className={tw.td}>
                      {r.datos
                        ? fechaCL(r.datos.inicio)
                        : r.original["Inicio"]}
                    </td>

                    <td className={tw.td}>
                      {r.datos
                        ? clp(r.datos.monto)
                        : r.original["Monto"]}
                    </td>

                    <td
                      className={tw.td}
                      style={{
                        color: r.datos ? "#065F46" : "#991B1B",
                        fontSize: 12
                      }}
                    >
                      {r.datos
                        ? "✓ Lista"
                        : r.errores.join(" · ")}
                    </td>

                  </tr>
                ))}
              </tbody>

            </table>

          </div>
        </>
      )}

    </div>
  )
}