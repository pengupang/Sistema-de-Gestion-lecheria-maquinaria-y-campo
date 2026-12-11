
import { supabase } from "../lib/supabase"
import { crud, traerTodo, check, mensajeAmigable } from "./db"
import { calcularEstados, conEstadoActual } from "../lib/estadoMaquina"

export const IVA = 0.19

const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`

export const hoyISO = () => iso(new Date())

// =====================================================
// MAQUINAS
// =====================================================

export const maquinas = crud("maquinas")

// =====================================================
// SERVICIOS
// =====================================================

const COLS_SERVICIO = [
  "nombre",
  "descripcion",
  "unidad",
  "nota"
]

const pick = (obj, cols) =>
  Object.fromEntries(
    cols
      .filter((c) => c in obj)
      .map((c) => [c, obj[c]])
  )

async function fijarMaquinas(servicioId, ids = []) {

  const del = await supabase
    .from("maquina_servicio")
    .delete()
    .eq("servicio_id", servicioId)

  if (del.error) {
    throw new Error(mensajeAmigable(del.error))
  }

  if (ids.length) {

    const ins = await supabase
      .from("maquina_servicio")
      .insert(
        ids.map((maquina_id) => ({
          maquina_id,
          servicio_id: servicioId
        }))
      )

    if (ins.error) {
      throw new Error(mensajeAmigable(ins.error))
    }

  }
}

export const servicios = {

  listar: async () => {

    const filas = await traerTodo(() =>
      supabase
        .from("servicios")
        .select("*, maquina_servicio(maquina_id)")
        .order("id")
    )

    return filas.map(({ maquina_servicio, ...s }) => ({
      ...s,
      maquinas: maquina_servicio.map((m) => m.maquina_id)
    }))

  },

  crear: async (datos) => {

    const s = check(
      await supabase
        .from("servicios")
        .insert(pick(datos, COLS_SERVICIO))
        .select()
        .single()
    )

    await fijarMaquinas(s.id, datos.maquinas)

    return s

  },

  actualizar: async (id, datos) => {

    check(
      await supabase
        .from("servicios")
        .update(pick(datos, COLS_SERVICIO))
        .eq("id", id)
        .select()
        .single()
    )

    await fijarMaquinas(id, datos.maquinas)

  },

  eliminar: async (id) => {

    const { error } = await supabase
      .from("servicios")
      .delete()
      .eq("id", id)

    if (error) {
      throw new Error(mensajeAmigable(error))
    }

  }

}

// =====================================================
// ARRIENDOS
// =====================================================

const SEL_ARRIENDO =
  "*, maquina:maquinas(nombre, modelo), servicio:servicios(nombre)"

const COLS_ARRIENDO = [
  "maquina_id",
  "servicio_id",
  "inicio",
  "fin",
  "cantidad",
  "unidad",
  "monto",
  "pagado",
  "estado",
  "notas",
  "predio",
  "comuna",
  "operador"
]

const baseArriendos = crud("arriendos", {
  select: SEL_ARRIENDO,
  orden: "inicio",
  ascendente: false
})

export const arriendos = {

  listar: baseArriendos.listar,

  crear: (datos) =>
    baseArriendos.crear(
      pick(datos, COLS_ARRIENDO)
    ),

  crearVarios: async (lista) =>
    check(
      await supabase
        .from("arriendos")
        .insert(
          lista.map((d) => pick(d, COLS_ARRIENDO))
        )
        .select("id")
    ),

  actualizar: (id, datos) =>
    baseArriendos.actualizar(
      id,
      pick(datos, COLS_ARRIENDO)
    ),

  eliminar: baseArriendos.eliminar

}

// =====================================================
// FACTURAS
// =====================================================

export const facturas = {

  listar: () =>
    traerTodo(() =>
      supabase
        .from("facturas")
        .select(
          "*, arriendo:arriendos(predio, maquina:maquinas(nombre, modelo), servicio:servicios(nombre))"
        )
        .order("fecha_emision", {
          ascending: false
        })
        .order("id")
    )

}

// =====================================================
// DOCUMENTOS
// =====================================================

const baseDocumentos = crud("facturas_archivos", {
  orden: "creado_en",
  ascendente: false
})

const TIPOS_DOC = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp"
}

const MAX_DOC = 15 * 1024 * 1024

export const documentos = {

  listar: baseDocumentos.listar,

  actualizar: baseDocumentos.actualizar,

  // Generar enlace temporal de acceso al documento

  urlFirmada: async (ruta) => {

    const { data, error } = await supabase.storage
      .from("facturas")
      .createSignedUrl(ruta, 3600)

    if (error) {
      throw new Error(error.message)
    }

    return data.signedUrl

  },

  // Subir documentos

  subir: async (archivo, nota, empresaId, userId) => {

    const ext = TIPOS_DOC[archivo.type]

    if (!ext) {
      throw new Error(
        "Solo se aceptan PDF o imágenes (JPG, PNG, WEBP)."
      )
    }

    if (archivo.size > MAX_DOC) {
      throw new Error(
        "El archivo pesa más de 15 MB."
      )
    }

    const hoy = hoyISO()

    const ruta =
      `${empresaId}/${hoy.slice(0, 4)}/${hoy.slice(5, 7)}/${crypto.randomUUID()}.${ext}`

    const { error: errSubida } = await supabase.storage
      .from("facturas")
      .upload(ruta, archivo, {
        contentType: archivo.type
      })

    if (errSubida) {
      throw new Error(errSubida.message)
    }

    try {

      return await baseDocumentos.crear({

        empresa_id: empresaId,
        subido_por: userId,
        ruta,

        nombre_original: archivo.name.slice(0, 200),

        tipo_mime: archivo.type,
        tamano: archivo.size,

        nota: nota?.trim() || null,

        origen: "web"

      })

    } catch (e) {

      await supabase.storage
        .from("facturas")
        .remove([ruta])

      throw e

    }

  },

  // Eliminar documentos

  eliminar: async (doc) => {

    await baseDocumentos.eliminar(doc.id)

    await supabase.storage
      .from("facturas")
      .remove([doc.ruta])

  }

}

// =====================================================
// CALENDARIO DE MAQUINARIA
// =====================================================

export const calendario = async (desde, hasta) => {

  const fecha = (valor) =>
    !valor
      ? undefined
      : valor.length === 10
        ? valor
        : new Intl.DateTimeFormat("sv-SE", {
            timeZone: "America/Santiago",
            year: "numeric",
            month: "2-digit",
            day: "2-digit"
          }).format(new Date(valor))

  const diaAnterior = new Date(`${desde}T00:00:00Z`)

  diaAnterior.setUTCDate(
    diaAnterior.getUTCDate() - 1
  )

  const diaSiguiente = new Date(`${hasta}T00:00:00Z`)

  diaSiguiente.setUTCDate(
    diaSiguiente.getUTCDate() + 2
  )

  const [arr, mant, fal] = await Promise.all([

    traerTodo(() =>
      supabase
        .from("arriendos")
        .select(
          "id, maquina_id, inicio, fin, estado, predio, maquina:maquinas(nombre,modelo), servicio:servicios(nombre)"
        )
        .lte("inicio", hasta)
        .gte("fin", desde)
        .order("id")
    ),

    traerTodo(() =>
      supabase
        .from("mantenciones_maquinas")
        .select(
          "id, maquina_id, inicio, fin, estado, tipo, maquina:maquinas(nombre,modelo)"
        )
        .lte("inicio", hasta)
        .or(
          `fin.gte.${desde},and(fin.is.null,inicio.gte.${desde})`
        )
        .order("id")
    ),

    traerTodo(() =>
      supabase
        .from("fallas_maquinas")
        .select(
          "id, maquina_id, inicio, fin, categoria, maquina:maquinas(nombre,modelo)"
        )
        .lt("inicio", diaSiguiente.toISOString())
        .or(
          `fin.is.null,fin.gte.${diaAnterior.toISOString()}`
        )
        .order("id")
    )

  ])

  const base = (r, origen, titulo, estado, fin) => ({

    id: r.id,

    origen,

    maquina_id: r.maquina_id,

    maquina: etiquetaMaquina(r.maquina),

    inicio: fecha(r.inicio),

    fin,

    titulo,

    estado,

    predio: r.predio ?? ""

  })

  return [

    ...arr.map((r) =>
      base(
        r,
        "arriendo",
        r.servicio?.nombre ?? "Trabajo",
        r.estado,
        fecha(r.fin)
      )
    ),

    ...mant.map((r) =>
      base(
        r,
        "mantencion",
        r.tipo,
        r.estado,
        fecha(r.fin) ?? fecha(r.inicio)
      )
    ),

    ...fal.map((r) =>
      base(
        r,
        "falla",
        r.categoria,
        r.fin ? "Cerrada" : "Abierta",
        fecha(r.fin) ?? hasta
      )
    )

  ]
    .filter(
      (e) => e.inicio <= hasta && e.fin >= desde
    )
    .sort(
      (a, b) =>
        a.inicio.localeCompare(b.inicio) ||
        a.origen.localeCompare(b.origen) ||
        a.id - b.id
    )

}

// =====================================================
// DATOS HISTORICOS
// =====================================================

export const ingresosMensuales = () =>
  traerTodo(() =>
    supabase
      .from("historico_ingresos_mensual")
      .select("*")
      .order("anio")
      .order("mes")
  )

// =====================================================
// DASHBOARD DE MAQUINARIA
// =====================================================

export async function resumenMaquinaria() {

  const hoy = new Date()

  const ini = iso(
    new Date(
      hoy.getFullYear(),
      hoy.getMonth(),
      1
    )
  )

  const fin = iso(
    new Date(
      hoy.getFullYear(),
      hoy.getMonth() + 1,
      0
    )
  )

  const hoyStr = hoyISO()

  const [
    maq,
    delMes,
    recientes,
    mant,
    vigentes
  ] = await Promise.all([

    supabase
      .from("maquinas")
      .select("id, estado"),

    supabase
      .from("arriendos")
      .select("monto, estado")
      .gte("inicio", ini)
      .lte("inicio", fin),

    supabase
      .from("arriendos")
      .select(SEL_ARRIENDO)
      .in("estado", ["Activo", "Finalizado"])
      .lte("inicio", hoyISO())
      .order("inicio", {
        ascending: false
      })
      .limit(8),

    supabase
      .from("mantenciones_maquinas")
      .select(
        "id, inicio, tipo, taller, maquina:maquinas(nombre, modelo)"
      )
      .eq("estado", "Programada")
      .gte("inicio", hoyISO())
      .order("inicio")
      .limit(5),

    estadoActualMaquinas(hoyStr)

  ])

  for (const r of [
    maq,
    delMes,
    recientes,
    mant
  ]) {

    if (r.error) {
      throw new Error(r.error.message)
    }

  }

  const conEstado = conEstadoActual(
    maq.data,
    vigentes
  )

  const cuenta = (e) =>
    conEstado.filter(
      (m) => m.estado === e
    ).length

  return {

    totalMaquinas: maq.data.length,

    disponibles: cuenta("Disponible"),

    arrendadas: cuenta("Arrendada"),

    enMantencion: cuenta("Mantención"),

    arriendosMes: delMes.data.length,

    ingresosMes: delMes.data
      .filter((a) => a.estado !== "Pendiente")
      .reduce(
        (s, a) => s + Number(a.monto),
        0
      ),

    recientes: recientes.data,

    proximasMantenciones: mant.data

  }

}

// =====================================================
// ETIQUETA DE MAQUINAS
// =====================================================

export const etiquetaMaquina = (m) =>
  m
    ? `${m.nombre} ${m.modelo}`.trim()
    : "—"

// =====================================================
// CATALOGOS PARA FORMULARIOS
// =====================================================

export async function catalogos() {

  const [mq, sv] = await Promise.all([

    maquinas.listar(),

    servicios.listar()

  ])

  return {

    maquinas: mq,

    servicios: sv

  }

}

// =====================================================
// FALLAS DE MAQUINARIA
// =====================================================

export const fallas = crud("fallas_maquinas", {

  select:
    "*, maquina:maquinas(nombre,modelo), arriendo:arriendos(inicio,fin,predio)",

  orden: "inicio",

  ascendente: false

})

// =====================================================
// MANTENCIONES DE MAQUINARIA
// =====================================================

export const mantenciones_maquinas = crud(
  "mantenciones_maquinas",
  {

    select: "*, maquina:maquinas(nombre,modelo)",

    orden: "inicio",

    ascendente: false

  }
)

// =====================================================
// ESTADO ACTUAL DE LAS MAQUINAS
// =====================================================

export async function estadoActualMaquinas(
  hoy = hoyISO()
) {

  const [arr, mant, fal] = await Promise.all([

    supabase
      .from("arriendos")
      .select(
        "maquina_id, inicio, fin, estado, predio"
      )
      .lte("inicio", hoy)
      .gte("fin", hoy),

    supabase
      .from("mantenciones_maquinas")
      .select("*")
      .in("estado", [
        "Programada",
        "En curso"
      ]),

    supabase
      .from("fallas_maquinas")
      .select("maquina_id, inicio, fin")
      .or(
        `fin.is.null,fin.gt.${new Date().toISOString()}`
      )

  ])

  if (arr.error) {
    throw new Error(
      mensajeAmigable(arr.error)
    )
  }

  if (mant.error) {
    throw new Error(
      mensajeAmigable(mant.error)
    )
  }

  return calcularEstados({

    arriendos: arr.data,

    mantenciones: mant.data,

    fallas: fal.error ? [] : fal.data

  }, hoy)

}

export { conEstadoActual }
