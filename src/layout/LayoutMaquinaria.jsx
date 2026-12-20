
import {
  Wrench,
  FileText,
  BarChart2,
  Settings,
  CalendarRange,
  ClipboardPlus,
  StickyNote
} from "lucide-react"
import RakinIcono from "@/components/ui/RakinIcono"

import LayoutModulo from "./LayoutModulo"

const navItems = [
  {
    label: "Dashboard",
    icon: BarChart2,
    path: "/maquinaria/dashboard"
  },
  {
    label: "Facturación",
    icon: FileText,
    path: "/maquinaria/facturacion"
  },
  {
    label: "Maquinaria",
    icon: Wrench,
    path: "/maquinaria/maquinas"
  },
  {
    label: "Arriendos",
    icon: FileText,
    path: "/maquinaria/arriendos"
  },
  {
    label: "Servicios",
    icon: Settings,
    path: "/maquinaria/servicios"
  },
  {
    label: "Calendario",
    icon: CalendarRange,
    path: "/maquinaria/calendario"
  },
  {
    label: "Datos Históricos",
    icon: BarChart2,
    path: "/maquinaria/historicos"
  },
  {
    label: "Registros",
    icon: ClipboardPlus,
    path: "/maquinaria/registrar"
  },
  {
    label: "Notas",
    icon: StickyNote,
    path: "/maquinaria/notas",
    soloAdmin: true
  }
]

const atajos = [
  "/maquinaria/dashboard",
  "/maquinaria/arriendos",
  "/maquinaria/calendario",
  "/maquinaria/registrar"
]

const tema = {
  fondo: "bg-[#F0F4F8]",
  sidebar: "bg-[#1B2A4A]",
  logo: "bg-transparent",
  bordeActivo: "border-[#7BA7D4]",
  texto: "text-[#8AADD4]",
  icono: "text-[#6B89AF]",
  iconoActivo: "text-[#A8C4E8]"
}

const IconoMaquinarias = () => <RakinIcono variante="maquinarias" />

export default function LayoutMaquinaria() {
  return (
    <LayoutModulo
      modulo="maquinaria"
      nombre="Rakin Maquinarias"
      Icono={IconoMaquinarias}
      navItems={navItems}
      tema={tema}
      atajos={atajos}
    />
  )
}
