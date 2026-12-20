import { useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { supabase } from "../lib/supabase"
import { useAuth } from "../context/AuthContext"
import { destinoPorRol } from "../lib/roles"
import SelectorEmpresa from "../components/SelectorEmpresa"
import RakinIcono from "@/components/ui/RakinIcono"

export default function PortalAcceso() {
  const navigate = useNavigate()
  const { contexto } = useAuth()

  useEffect(() => {
    if (contexto && contexto.modulos.length === 1) {
      navigate(
        destinoPorRol[contexto.modulos[0]],
        { replace: true }
      )
    }
  }, [contexto, navigate])

  const cerrarSesion = async () => {
    await supabase.auth.signOut()
    navigate("/", { replace: true })
  }

  return (
    <div
      className="relative flex h-dvh w-full flex-col overflow-hidden md:flex-row"
      style={{
        fontFamily: "'Inter', system-ui, sans-serif",
        cursor: "pointer"
      }}
    >

      <div style={{
        position: "absolute",
        top: 16,
        left: 16,
        zIndex: 20
      }}>
        <SelectorEmpresa oscuro />
      </div>

      <button
        onClick={cerrarSesion}
        style={{
          position: "absolute",
          top: 16,
          right: 16,
          zIndex: 20,
          padding: "8px 16px",
          background: "rgba(0,0,0,0.35)",
          color: "#fff",
          border: "1px solid rgba(255,255,255,0.25)",
          borderRadius: 6,
          fontSize: 13,
          cursor: "pointer"
        }}
      >
        Cerrar sesión
      </button>

      <div
        style={styles.panelLeft}
        onClick={() => navigate("/maquinaria/dashboard")}
        onMouseEnter={e => {
          e.currentTarget.style.flex = "0.6"
        }}
        onMouseLeave={e => {
          e.currentTarget.style.flex = "0.5"
        }}
      >

        <div className="px-6 py-16 md:py-0" style={styles.content}>

          <div className="w-14 h-14 mb-6">
  <RakinIcono variante="maquinarias" />
</div>
          <span style={styles.eyebrowLeft}>
            Sistema de gestión
          </span>

          <h1  className="lg:whitespace-nowrap" style={styles.titleLeft}>
            Rakin Maquinarias
          </h1>

          <p style={styles.desc}>
            Monitoreo de equipos, trabajos y mantenciones
          </p>

          <button style={styles.btnLeft}>
            Ingresar
          </button>

        </div>

        <div style={styles.decorLeft} />

      </div>

      <div className="hidden md:flex" style={styles.divider}>
        <div style={styles.dividerLine} />
        <div style={styles.dividerDot} />
        <div style={styles.dividerLine} />
      </div>

      <div
        style={styles.panelRight}
        onClick={() => navigate("/lecheria/dashboard")}
        onMouseEnter={e => {
          e.currentTarget.style.flex = "0.6"
        }}
        onMouseLeave={e => {
          e.currentTarget.style.flex = "0.5"
        }}
      >

        <div className="px-6 py-16 md:py-0" style={styles.content}>
          <div className="w-14 h-14 mb-6">
  <RakinIcono />
</div>
          <span style={styles.eyebrowRight}>
            Inventario y campo
          </span>

          <h1 style={styles.titleRight}>
            Rakin
          </h1>

          <p style={styles.desc}>
            Inventario, rebaño y monitoreo de suelo
          </p>

          <button style={styles.btnRight}>
            Ingresar
          </button>

        </div>

        <div style={styles.decorRight} />

      </div>

    </div>
  )
}

const styles = {

  panelLeft: {
    flex: 0.5,
    backgroundColor: "#1B2A4A",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    transition: "flex 0.4s cubic-bezier(0.4, 0, 0.2, 1)",
    overflow: "hidden"
  },

  eyebrowLeft: {
    display: "block",
    fontSize: "11px",
    letterSpacing: "0.12em",
    color: "#7B96C2",
    marginBottom: "16px",
    textTransform: "lowercase"
  },

  titleLeft: {
    fontSize: "clamp(2rem, 4vw, 3.5rem)",
    fontWeight: 700,
    color: "#FFFFFF",
    lineHeight: 1.1,
    margin: "0 0 20px 0"
  },

  btnLeft: {
    marginTop: "32px",
    padding: "12px 32px",
    backgroundColor: "transparent",
    border: "1.5px solid #4A6FA5",
    color: "#A8C4E8",
    fontSize: "14px",
    fontWeight: 500,
    borderRadius: "4px",
    cursor: "pointer",
    transition: "all 0.2s",
    letterSpacing: "0.04em"
  },

  decorLeft: {
    position: "absolute",
    bottom: "-60px",
    left: "-60px",
    width: "280px",
    height: "280px",
    borderRadius: "50%",
    border: "1px solid rgba(74, 111, 165, 0.2)",
    pointerEvents: "none"
  },

  panelRight: {
    flex: 0.5,
    backgroundColor: "#1E3128",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    transition: "flex 0.4s cubic-bezier(0.4, 0, 0.2, 1)",
    overflow: "hidden"
  },

  eyebrowRight: {
    display: "block",
    fontSize: "11px",
    letterSpacing: "0.12em",
    color: "#6A9B7A",
    marginBottom: "16px",
    textTransform: "lowercase"
  },

  titleRight: {
    fontSize: "clamp(2rem, 4vw, 3.5rem)",
    fontWeight: 700,
    color: "#FFFFFF",
    lineHeight: 1.1,
    margin: "0 0 20px 0"
  },

  btnRight: {
    marginTop: "32px",
    padding: "12px 32px",
    backgroundColor: "transparent",
    border: "1.5px solid #3D6B4F",
    color: "#8EC9A0",
    fontSize: "14px",
    fontWeight: 500,
    borderRadius: "4px",
    cursor: "pointer",
    transition: "all 0.2s",
    letterSpacing: "0.04em"
  },

  decorRight: {
    position: "absolute",
    top: "-60px",
    right: "-60px",
    width: "280px",
    height: "280px",
    borderRadius: "50%",
    border: "1px solid rgba(61, 107, 79, 0.2)",
    pointerEvents: "none"
  },

  divider: {
    width: "1px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
    gap: "0"
  },

  dividerLine: {
    flex: 1,
    width: "1px",
    backgroundColor: "rgba(255,255,255,0.08)"
  },

  dividerDot: {
    width: "6px",
    height: "6px",
    borderRadius: "50%",
    backgroundColor: "rgba(255,255,255,0.2)",
    flexShrink: 0,
    margin: "8px 0"
  },

  content: {
    position: "relative",
    zIndex: 1,
    padding: "40px",
    maxWidth: "380px"
  },

  desc: {
    fontSize: "14px",
    color: "rgba(255,255,255,0.45)",
    lineHeight: 1.6,
    margin: 0,
    maxWidth: "260px"
  }
}