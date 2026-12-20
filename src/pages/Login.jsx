import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { supabase } from "../lib/supabase"
import { useAuth } from "../context/AuthContext"
import { destinoPara, normalizarContexto } from "../lib/roles"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import rakinLogo from "@/assets/rakin-logo.svg"

export default function Login() {
  const [usuario, setUsuario] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const { session, perfil, contexto, loading: authLoading } = useAuth()

  // Si ya hay sesión activa, no mostrar el login: ir directo a su zona
  useEffect(() => {
    if (!authLoading && session && perfil) {
      const destino = destinoPara(contexto)
      if (destino) {
        navigate(destino, { replace: true })
      } else {
        supabase.auth.signOut()
        setError("Tu usuario no tiene una empresa o un módulo asignado")
      }
    }
  }, [authLoading, session, perfil, contexto, navigate])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    // 1) usuario -> email (función RPC, no expone la tabla)
    const { data: email, error: usuarioError } = await supabase.rpc("email_por_usuario", {
      p_usuario: usuario.trim(),
    })
    if (usuarioError || !email) {
      setError("Usuario o contraseña incorrectos")
      setLoading(false)
      return
    }

    // 2) Login con Supabase Auth
    const { error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    })
    if (authError) {
      setError("Usuario o contraseña incorrectos")
      setLoading(false)
      return
    }

    // 3) Empresa activa y módulos -> destino
    const { data: raw } = await supabase.rpc("contexto_actual")
    const destino = destinoPara(normalizarContexto(raw))

    if (!destino) {
      await supabase.auth.signOut()
      setError("Tu usuario no tiene una empresa o un módulo asignado")
      setLoading(false)
      return
    }

    navigate(destino, { replace: true })
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#1F6F5C] via-[#1A5C4C] to-[#123F35] p-6">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-5 bg-white p-8 rounded-3xl shadow-2xl border border-slate-200/60 w-full max-w-md"
      >
        <div className="flex flex-col items-center text-center mb-2">
          
            <img src={rakinLogo} alt="Rakin" className="h-14 w-auto mb-2" />
            <p className="text-sm text-slate-500">Inicia sesión en tu cuenta</p>
          
        </div>

        <div className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5 block">
              Usuario
            </label>
            <Input
              type="text"
              placeholder="tu usuario" autoComplete="username" autoCapitalize="none"
              className="h-11 rounded-xl border border-slate-200 bg-slate-50/50 p-3 focus:bg-white transition-colors"
              value={usuario}
              onChange={(e) => setUsuario(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5 block">
              Contraseña
            </label>
            <Input
              type="password"
              placeholder="••••••••"
              className="h-11 rounded-xl border border-slate-200 bg-slate-50/50 p-3 focus:bg-white transition-colors"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-100 text-red-600 text-sm font-medium">
            {error}
          </div>
        )}

        <Button
          type="submit"
          className="h-11 rounded-xl bg-[#1F6F5C] hover:bg-[#185A4A] text-white font-medium transition-colors shadow-sm"
          disabled={loading}
        >
          {loading ? "Ingresando..." : "Entrar a la plataforma"}
        </Button>
      </form>
    </div>
  )
}