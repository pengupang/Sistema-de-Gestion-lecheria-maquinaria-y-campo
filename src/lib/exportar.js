export function descargarCSV(nombreArchivo, columnas, filas) {
  const celda = v =>
    `"${String(v ?? "").replace(/"/g, '""')}"`

  const lineas = [
    columnas.map(c => celda(c.titulo)).join(";"),

    ...filas.map(f =>
      columnas.map(c => celda(c.valor(f))).join(";")
    )
  ]

  const blob = new Blob(
    ["\uFEFF" + lineas.join("\r\n")],
    { type: "text/csv;charset=utf-8" }
  )

  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")

  a.href = url
  a.download = `${nombreArchivo}.csv`
  a.click()

  URL.revokeObjectURL(url)
}

export function leerCSV(texto) {
  const t = texto.replace(/^\uFEFF/, "")
  const primera = t.split("\n")[0]

  const cuenta = c => primera.split(c).length - 1

  const sep = [";", ",", "\t"].reduce(
    (mejor, c) => cuenta(c) > cuenta(mejor) ? c : mejor,
    ";"
  )

  const filas = []

  let fila = []
  let celda = ""
  let enComillas = false

  for (let i = 0; i < t.length; i++) {
    const c = t[i]

    if (enComillas) {

      if (c === '"' && t[i + 1] === '"') {
        celda += '"'
        i++
      } else if (c === '"') {
        enComillas = false
      } else {
        celda += c
      }

    } else if (c === '"') {
      enComillas = true

    } else if (c === sep) {
      fila.push(celda)
      celda = ""

    } else if (c === "\n" || c === "\r") {

      if (c === "\r" && t[i + 1] === "\n") {
        i++
      }

      fila.push(celda)
      filas.push(fila)

      fila = []
      celda = ""

    } else {
      celda += c
    }
  }

  if (celda || fila.length) {
    fila.push(celda)
    filas.push(fila)
  }

  const [titulos, ...datos] = filas.filter(
    f => f.some(c => c.trim())
  )

  if (!titulos) {
    return []
  }

  const claves = titulos.map(h => h.trim())

  return datos.map(f =>
    Object.fromEntries(
      claves.map((k, j) => [k, (f[j] ?? "").trim()])
    )
  )
}

export function fechaDesdeCL(txt = "") {
  const t = txt.trim()

  let a, m, d

  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(t)) {
    [a, m, d] = t.split("-").map(Number)

  } else if (/^\d{1,2}[-/]\d{1,2}[-/]\d{4}$/.test(t)) {
    [d, m, a] = t.split(/[-/]/).map(Number)

  } else {
    return null
  }

  const f = new Date(a, m - 1, d)

  if (
    f.getFullYear() !== a ||
    f.getMonth() !== m - 1 ||
    f.getDate() !== d
  ) {
    return null
  }

  return `${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`
}

export function numeroCL(txt = "") {
  const limpio = txt
    .replace(/[$\s]/g, "")
    .replace(/\./g, "")
    .replace(",", ".")

  if (!limpio) {
    return null
  }

  const n = Number(limpio)

  return Number.isFinite(n) ? n : null
}