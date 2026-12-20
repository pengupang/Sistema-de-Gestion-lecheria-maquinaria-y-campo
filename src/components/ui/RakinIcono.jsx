import logoRakin from "@/assets/rakin-icon.svg"
import logoMaquinarias from "@/assets/rakin-icon-maquinarias.svg"

const LOGOS = {
  rakin: logoRakin,
  maquinarias: logoMaquinarias,
}

export default function RakinIcono({ variante = "rakin" }) {
  const src = LOGOS[variante] ?? logoRakin
  const alt = variante === "maquinarias" ? "Rakin Maquinarias" : "Rakin"
  return <img src={src} alt={alt} className="w-full h-full" />
}