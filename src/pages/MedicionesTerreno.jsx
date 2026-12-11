
import { useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/context/AuthContext"
import { traerTodo } from "@/services/db"

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from "recharts"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

import {
  Leaf,
  FlaskConical,
  Zap,
  TestTube,
  Droplets,
  Thermometer,
  ShieldAlert,
  Info,
  User,
  Clock,
  FileText
} from "lucide-react"

import { MetricaCard } from "@/components/ui/MetricaCard"
import { SearchableSelect } from "@/components/SearchableSelect"
import { MapaTerreno } from "@/components/MapaTerreno"
import { generarRecomendacion } from "@/lib/groq"

function formatFecha(fechaISO) {
  const d = new Date(fechaISO)

  return d.toLocaleDateString("es-CL", {
    day: "2-digit",
    month: "2-digit"
  })
}

function MedicionesTerreno() {

  const { contexto } = useAuth()
  const empresaId = contexto?.empresaId

  const [terrenos, setTerrenos] = useState([])
  const [loadingTerrenos, setLoadingTerrenos] = useState(true)
  const [errorTerrenos, setErrorTerrenos] = useState("")
  const [errorMediciones, setErrorMediciones] = useState("")

  const [terrenoSeleccionado, setTerrenoSeleccionado] = useState(null)
  const [ultimaMedicion, setUltimaMedicion] = useState(null)
  const [historial, setHistorial] = useState([])
  const [loadingMediciones, setLoadingMediciones] = useState(false)

  const [variableHistorial, setVariableHistorial] = useState("nitrogeno")

  // Estados del panel de IA

  const [observaciones, setObservaciones] = useState("")
  const [recomendacion, setRecomendacion] = useState(null)
  const [loadingIA, setLoadingIA] = useState(false)
  const [errorIA, setErrorIA] = useState("")

  // Cargar terrenos de la empresa activa

  useEffect(() => {

    let cancelado = false

    setTerrenos([])
    setTerrenoSeleccionado(null)
    setErrorTerrenos("")

    if (!empresaId) {
      setLoadingTerrenos(false)
      return
    }

    setLoadingTerrenos(true)

    traerTodo(() =>
      supabase
        .from("terrenos")
        .select("id, nombre, coordenadas_centro")
        .eq("empresa_id", empresaId)
        .order("nombre")
        .order("id")
    )
      .then((data) => {
        if (!cancelado) {
          setTerrenos(data)
        }
      })
      .catch((error) => {
        if (!cancelado) {
          setErrorTerrenos(error.message)
        }
      })
      .finally(() => {
        if (!cancelado) {
          setLoadingTerrenos(false)
        }
      })

    return () => {
      cancelado = true
    }

  }, [empresaId])

  // Limpiar el diagnostico al cambiar de terreno

  useEffect(() => {

    setRecomendacion(null)
    setErrorIA("")
    setObservaciones("")

  }, [terrenoSeleccionado])

  // Cargar mediciones e historial

  useEffect(() => {

    let cancelado = false

    setUltimaMedicion(null)
    setHistorial([])
    setErrorMediciones("")

    if (!empresaId || !terrenoSeleccionado) {
      setLoadingMediciones(false)
      return
    }

    const cargarMediciones = async () => {

      setLoadingMediciones(true)

      try {

        const [ultima, serie] = await Promise.all([

          supabase
            .from("mediciones")
            .select("*")
            .eq("empresa_id", empresaId)
            .eq("terreno_id", terrenoSeleccionado.id)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle(),

          supabase
            .from("mediciones")
            .select(`created_at, ${variableHistorial}`)
            .eq("empresa_id", empresaId)
            .eq("terreno_id", terrenoSeleccionado.id)
            .order("created_at", { ascending: false })
            .limit(20)

        ])

        if (ultima.error) throw ultima.error
        if (serie.error) throw serie.error

        if (!cancelado) {

          setUltimaMedicion(ultima.data ?? null)

          setHistorial(
            (serie.data ?? [])
              .slice()
              .reverse()
              .map((m) => ({
                fecha: formatFecha(m.created_at),
                valor: m[variableHistorial]
              }))
          )

        }

      } catch (error) {

        if (!cancelado) {
          setErrorMediciones(
            error.message || "No se pudieron cargar las mediciones."
          )
        }

      } finally {

        if (!cancelado) {
          setLoadingMediciones(false)
        }

      }
    }

    cargarMediciones()

    return () => {
      cancelado = true
    }

  }, [empresaId, terrenoSeleccionado, variableHistorial])

  // Generar recomendaciones con IA

  const obtenerRecomendacion = async () => {

    if (!terrenoSeleccionado || !ultimaMedicion) return

    setLoadingIA(true)
    setErrorIA("")
    setRecomendacion(null)

    try {

      const resultado = await generarRecomendacion(
        terrenoSeleccionado.id,
        observaciones
      )

      setRecomendacion(resultado.recomendacion)

    } catch (err) {

      console.error(err)

      setErrorIA(
        err.message ||
        "No se pudo generar la recomendación. Intenta nuevamente."
      )

    } finally {

      setLoadingIA(false)

    }
  }

  // Configuracion de sensores

  const metricasConfig = [
    {
      titulo: "Nitrógeno (N)",
      campo: "nitrogeno",
      unidad: "kg/ha",
      Icono: Leaf
    },
    {
      titulo: "Fósforo (P)",
      campo: "fosforo",
      unidad: "kg/ha",
      Icono: FlaskConical
    },
    {
      titulo: "Potasio (K)",
      campo: "potasio",
      unidad: "kg/ha",
      Icono: Zap
    },
    {
      titulo: "pH",
      campo: "ph",
      unidad: "pH",
      Icono: TestTube
    },
    {
      titulo: "Humedad",
      campo: "humedad_suelo",
      unidad: "%",
      Icono: Droplets
    },
    {
      titulo: "Temperatura",
      campo: "temperatura_suelo",
      unidad: "°C",
      Icono: Thermometer
    },
    {
      titulo: "Conductividad",
      campo: "ec",
      unidad: "dS/m",
      Icono: Zap
    },
    {
      titulo: "Humedad Ambiente",
      campo: "humedad_ambiente",
      unidad: "%",
      Icono: Droplets
    },
    {
      titulo: "Temperatura Ambiente",
      campo: "temperatura_ambiente",
      unidad: "°C",
      Icono: Thermometer
    }
  ]

  return (

    <div>

      {/* Encabezado y selector de terrenos */}

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

        <h2 className="text-lg font-bold text-slate-800">
          Suelo por terreno y recomendación IA
        </h2>

        <div className="flex flex-wrap gap-2">

          <SearchableSelect
            items={terrenos}
            value={terrenoSeleccionado}
            onChange={(terreno) => setTerrenoSeleccionado(terreno)}
            placeholder={
              loadingTerrenos
                ? "Cargando terrenos..."
                : "Seleccionar terreno"
            }
            searchPlaceholder="Buscar terreno..."
            disabled={loadingTerrenos || !empresaId || loadingIA}
          />

        </div>

      </div>

      {/* Mensajes de error */}

      {errorTerrenos && (
        <p className="text-red-600 text-sm mb-4">
          {errorTerrenos}
        </p>
      )}

      {errorMediciones && (
        <p className="text-red-600 text-sm mb-4">
          {errorMediciones}
        </p>
      )}

      {!loadingTerrenos &&
        !errorTerrenos &&
        terrenos.length === 0 && (

          <p className="text-slate-500 text-sm mb-4">
            No hay terrenos registrados en la empresa activa.
          </p>

        )}

      {!terrenoSeleccionado && (

        <div className="mb-6 rounded-2xl bg-amber-50 p-4 border border-amber-200/80 text-amber-800 text-sm shadow-sm flex items-center gap-3">

          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0" />

          <span>
            Selecciona un terreno para consultar sus mediciones.
          </span>

        </div>

      )}

      {terrenoSeleccionado && loadingMediciones && (

        <p className="text-gray-500 mb-4 text-sm font-medium">
          Consultando registros en Supabase...
        </p>

      )}

      {terrenoSeleccionado &&
        !loadingMediciones &&
        !errorMediciones &&
        !ultimaMedicion && (

          <div className="mb-6 rounded-2xl bg-white p-6 border border-slate-200 text-slate-600 text-sm shadow-sm flex items-center justify-center gap-2.5">

            <Info className="w-5 h-5 text-emerald-700 shrink-0" />

            <span>
              Este terreno no cuenta con registros de mediciones.
            </span>

          </div>

        )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Columna izquierda */}

        <div className="lg:col-span-2 flex flex-col gap-6">

          {/* Tarjetas de sensores */}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">

            {metricasConfig.map((m) => (

              <MetricaCard
                key={m.campo}
                titulo={m.titulo}
                campo={m.campo}
                unidad={m.unidad}
                Icono={m.Icono}
                valor={
                  ultimaMedicion
                    ? ultimaMedicion[m.campo]
                    : null
                }
              />

            ))}

          </div>

          {/* Historial de mediciones */}

          <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200/60">

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">

              <h2 className="text-base font-bold text-slate-800">
                Historial de Mediciones
              </h2>

              <div className="w-full sm:w-64">

                <SearchableSelect

                  items={metricasConfig.map((m) => ({
                    id: m.campo,
                    nombre: m.titulo
                  }))}

                  value={
                    metricasConfig.find(
                      (m) => m.campo === variableHistorial
                    )
                      ? {
                          id: variableHistorial,
                          nombre: metricasConfig.find(
                            (m) => m.campo === variableHistorial
                          ).titulo
                        }
                      : null
                  }

                  onChange={(item) =>
                    setVariableHistorial(
                      item ? item.id : "nitrogeno"
                    )
                  }

                  placeholder="Seleccionar parámetro"
                  disabled={!terrenoSeleccionado || loadingIA}
                  showSearch={false}

                />

              </div>

            </div>

            {!terrenoSeleccionado && (

              <p className="text-gray-500 text-sm">
                Selecciona un terreno para ver su historial.
              </p>

            )}

            {terrenoSeleccionado && loadingMediciones && (

              <p className="text-gray-500 text-sm">
                Cargando...
              </p>

            )}

            {terrenoSeleccionado &&
              !loadingMediciones &&
              historial.length === 0 && (

                <p className="text-gray-500 text-sm">
                  Este terreno todavía no tiene mediciones registradas.
                </p>

              )}

            {terrenoSeleccionado &&
              !loadingMediciones &&
              historial.length > 0 && (

                <ResponsiveContainer width="100%" height={260}>

                  <LineChart data={historial}>

                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#f1f5f9"
                    />

                    <XAxis
                      dataKey="fecha"
                      stroke="#64748b"
                    />

                    <YAxis stroke="#64748b" />

                    <Tooltip />

                    <Line
                      type="monotone"
                      dataKey="valor"
                      stroke="#16a34a"
                      strokeWidth={2}
                    />

                  </LineChart>

                </ResponsiveContainer>

              )}

          </div>

          {/* Mapa del terreno */}

          <MapaTerreno terreno={terrenoSeleccionado} />

        </div>

        {/* Columna derecha */}

        <div className="lg:col-span-1 flex flex-col gap-6">

          {/* Control operativo */}

          <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/60">

            <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">

              <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">

                <User className="w-4 h-4" />

              </div>

              <div>

                <h3 className="font-bold text-slate-800 text-sm">
                  Control Operativo
                </h3>

                <p className="text-xs text-slate-500">
                  Trazabilidad de Inspección
                </p>

              </div>

            </div>

            {!terrenoSeleccionado ? (

              <p className="text-xs text-slate-500 py-4 text-center">

                Selecciona un terreno para consultar sus datos.

              </p>

            ) : (

              <div className="space-y-3 text-xs">

                <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-100">

                  <span className="text-slate-500 flex items-center gap-1.5 font-medium">

                    <User className="w-3.5 h-3.5 text-slate-400" />

                    Terreno:

                  </span>

                  <span className="font-semibold text-slate-700">

                    {terrenoSeleccionado.nombre}

                  </span>

                </div>

                <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-100">

                  <span className="text-slate-500 flex items-center gap-1.5 font-medium">

                    <User className="w-3.5 h-3.5 text-slate-400" />

                    Origen:

                  </span>

                  <span className="font-semibold text-slate-700">

                    {
                      ultimaMedicion
                        ? ultimaMedicion.dispositivo_id
                          ? "Dispositivo IoT"
                          : "Registro sin dispositivo"
                        : "Sin mediciones"
                    }

                  </span>

                </div>

                <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-100">

                  <span className="text-slate-500 flex items-center gap-1.5 font-medium">

                    <Clock className="w-3.5 h-3.5 text-slate-400" />

                    Última medición:

                  </span>

                  <span className="font-semibold text-slate-700">

                    {
                      ultimaMedicion?.created_at
                        ? new Date(
                            ultimaMedicion.created_at
                          ).toLocaleDateString("es-CL")
                        : "N/A"
                    }

                  </span>

                </div>

              </div>

            )}

          </div>

          {/* Observaciones tecnicas e IA */}

          <div className="flex flex-col gap-4 rounded-2xl bg-white p-5 shadow-sm border border-slate-200/60">

            <div className="flex items-center gap-2 text-slate-800 font-bold text-sm">

              <FileText className="w-4 h-4 text-emerald-700" />

              <span>
                Bitácora de Observaciones Técnicas
              </span>

            </div>

            <Input
              type="text"
              placeholder="Ej. Aplicar riego nocturno adicional..."
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              disabled={loadingIA}
              className="h-10 rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-xs"
            />

            <Button

              onClick={obtenerRecomendacion}

              disabled={
                !terrenoSeleccionado ||
                !ultimaMedicion ||
                loadingIA ||
                loadingMediciones
              }

              className="bg-emerald-700 hover:bg-emerald-800 h-10 text-white font-medium rounded-xl transition-colors shadow-sm text-xs"

            >

              {
                loadingIA
                  ? "Analizando terreno..."
                  : "Generar recomendación IA"
              }

            </Button>

            {errorIA && (

              <p className="text-red-600 text-xs font-medium">
                {errorIA}
              </p>

            )}

            {/* Resultado de la IA */}

            {recomendacion && (

              <div className="mt-2 pt-3 border-t border-slate-100 space-y-3">

                <div>

                  <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-emerald-700">

                    Diagnóstico IA

                  </h3>

                  <p className="font-semibold text-sm text-slate-800">

                    {recomendacion.estado_general}

                  </p>

                </div>

                {recomendacion.alertas?.length > 0 && (

                  <div className="space-y-1.5 p-3 bg-red-50 rounded-xl border border-red-100">

                    {recomendacion.alertas.map((a, i) => (

                      <p
                        key={i}
                        className="text-red-700 text-xs font-medium flex gap-1.5"
                      >

                        <span>⚠</span>

                        {a}

                      </p>

                    ))}

                  </div>

                )}

                {recomendacion.recomendaciones?.length > 0 && (

                  <div className="mt-2">

                    <h4 className="font-semibold mb-2 text-slate-800 text-xs">

                      Plan de Acción:

                    </h4>

                    <ul className="space-y-2">

                      {recomendacion.recomendaciones.map((r, i) => (

                        <li
                          key={i}
                          className="bg-slate-50 p-2.5 rounded-xl border border-slate-100 text-xs"
                        >

                          <div className="flex justify-between items-start mb-1">

                            <span className="font-bold text-slate-800">

                              {r.accion}

                            </span>

                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${
                                r.prioridad === "alta"
                                  ? "bg-red-100 text-red-700"
                                  : r.prioridad === "media"
                                  ? "bg-yellow-100 text-yellow-700"
                                  : "bg-emerald-100 text-emerald-700"
                              }`}
                            >

                              {r.prioridad}

                            </span>

                          </div>

                          <p className="text-slate-600 text-[11px] mt-0.5">

                            {r.motivo}

                          </p>

                        </li>

                      ))}

                    </ul>

                  </div>

                )}

              </div>

            )}

          </div>

        </div>

      </div>

    </div>
  )
}

export default MedicionesTerreno
