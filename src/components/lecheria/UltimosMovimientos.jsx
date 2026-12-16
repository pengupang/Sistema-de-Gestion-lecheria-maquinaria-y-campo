import { useEffect, useMemo, useState } from "react"
import { RefreshCw, Search, ArrowDownLeft, ArrowUpRight, SlidersHorizontal, PackageMinus } from "lucide-react"
import { movimientosInsumo, escucharMovimientos } from "../../services/lecheria"
import useCarga from "../../lib/useCarga"
import EstadoCarga from "../EstadoCarga"
import s from "../../pages/estilosLecheria"
import tw from "@/lib/ui"

// Cómo se muestra cada tipo de movimiento (mismos tipos que usa el bot)
const TIPOS = {
  consumo: { label: "Retiro", icono: ArrowUpRight, bg: "#F1F5F9", color: "#334155" },
  entrada_compra: { label: "Compra", icono: ArrowDownLeft, bg: "#D1FAE5", color: "#065F46" },
  ajuste: { label: "Ajuste", icono: SlidersHorizontal, bg: "#DBEAFE", color: "#1E40AF" },
  merma: { label: "Merma", icono: PackageMinus, bg: "#FEE2E2", color: "#991B1B" },
}
const tipoDe = (t) => TIPOS[t] ?? { label: t ?? "—", icono: SlidersHorizontal, bg: "#F1F5F9", color: "#64748B" }

const ORIGENES = { telegram: "Telegram", app: "Web", web: "Web" }
const origenDe = (o) => (o ? ORIGENES[String(o).toLowerCase()] ?? o : "—")

// El detalle puede venir en columnas distintas según cómo se registró
const detalleDe = (m) => m.nota ?? m.motivo ?? m.descripcion ?? m.detalle ?? ""

const fechaHora = (iso) =>
  new Date(iso).toLocaleString("es-CL", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })

const POR_PAGINA = 20

// Historial de bodega a ancho completo. `onCambio` avisa a la vista padre para que también recargue el stock.
export default function UltimosMovimientos({ onCambio }) {
  const { datos: movimientos, cargando, error, recargar } = useCarga(() => movimientosInsumo.ultimos(200), [])
  const [q, setQ] = useState("")
  const [fTipo, setFTipo] = useState("")
  const [fOrigen, setFOrigen] = useState("")
  const [verTodos, setVerTodos] = useState(false)

  // Un retiro hecho desde Telegram aparece solo, sin recargar la página
  useEffect(() => {
    const dejar = escucharMovimientos(() => {
      recargar()
      onCambio?.()
    })
    return dejar
  }, [recargar, onCambio])

  const origenes = useMemo(() => [...new Set(movimientos.map((m) => m.origen).filter(Boolean))].sort(), [movimientos])
  const filtrados = movimientos.filter((m) => {
    const ins = Array.isArray(m.insumos) ? m.insumos[0] : m.insumos
    const t = q.trim().toLowerCase()
    return (!t || (ins?.nombre ?? "").toLowerCase().includes(t)) && (!fTipo || m.tipo === fTipo) && (!fOrigen || m.origen === fOrigen)
  })
  const visibles = verTodos ? filtrados : filtrados.slice(0, POR_PAGINA)

  return (
    <section className="flex flex-col gap-4">
      <div className={tw.filtros}>
        <div className={tw.buscador}>
          <Search size={14} color="#94A3B8" />
          <input className={tw.buscadorInput} placeholder="Buscar producto..." value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select style={s.select} value={fTipo} onChange={(e) => setFTipo(e.target.value)}>
          <option value="">Todos los tipos</option>
          {Object.entries(TIPOS).map(([id, t]) => <option key={id} value={id}>{t.label}</option>)}
        </select>
        <select style={s.select} value={fOrigen} onChange={(e) => setFOrigen(e.target.value)}>
          <option value="">Todos los orígenes</option>
          {origenes.map((o) => <option key={o} value={o}>{origenDe(o)}</option>)}
        </select>
        <button style={s.select} onClick={() => { recargar(); onCambio?.() }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><RefreshCw size={14} /> Actualizar</span>
        </button>
      </div>

      <EstadoCarga cargando={cargando} error={error} onReintentar={recargar} />

      {!cargando && !error && (
        <div className={tw.tableCard}>
          <table className={tw.table}>
            <thead>
              <tr>{["Fecha", "Producto", "Movimiento", "Cantidad", "Origen", "Detalle"].map((h) => <th key={h} className={tw.th}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {visibles.map((m, i) => {
                const t = tipoDe(m.tipo)
                const Icono = t.icono
                const c = Number(m.cantidad)
                const ins = Array.isArray(m.insumos) ? m.insumos[0] : m.insumos
                return (
                  <tr key={m.id ?? `${m.created_at}-${i}`} style={{ backgroundColor: i % 2 === 0 ? "#F8FAFC" : "#fff" }}>
                    <td className={tw.td} style={{ whiteSpace: "nowrap" }}>{fechaHora(m.created_at)}</td>
                    <td className={tw.td}><span style={s.nombre}>{ins?.nombre ?? "—"}</span></td>
                    <td className={tw.td}>
                      <span style={{ ...s.badge, backgroundColor: t.bg, color: t.color, display: "inline-flex", alignItems: "center", gap: 4 }}>
                        <Icono size={12} /> {t.label}
                      </span>
                    </td>
                    <td className={tw.td} style={{ whiteSpace: "nowrap", fontWeight: 600, color: c < 0 ? "#991B1B" : "#065F46" }}>
                      {c > 0 ? "+" : ""}{c.toLocaleString("es-CL")} {ins?.unidad ?? ""}
                    </td>
                    <td className={tw.td}>{origenDe(m.origen)}</td>
                    <td className={tw.td} style={{ color: "#64748B" }}>{detalleDe(m) || "—"}</td>
                  </tr>
                )
              })}
              {filtrados.length === 0 && (
                <tr><td colSpan={6} style={s.vacio}>No hay movimientos con estos filtros. Un retiro por Telegram (/retiro 10 Afrechillo) aparece aquí.</td></tr>
              )}
            </tbody>
          </table>
          {filtrados.length > POR_PAGINA && (
            <div style={{ padding: "10px 16px", borderTop: "1px solid #F1F5F9" }}>
              <button onClick={() => setVerTodos((v) => !v)} style={{ background: "none", border: "none", color: "#3D6B4F", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
                {verTodos ? "Mostrar menos" : `Mostrar los ${filtrados.length} movimientos`}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
