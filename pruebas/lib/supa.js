// Cliente de Supabase para las pruebas (corre en Node, no en el navegador).
// Inicia sesión igual que la app: usuario -> email_por_usuario -> signInWithPassword.
import { createClient } from "@supabase/supabase-js"
import { credenciales, requerido } from "./entorno.js"

export function clienteAnonimo() {
  return createClient(requerido("SUPABASE_URL"), requerido("SUPABASE_ANON_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

// Devuelve { sb, empresaId, ctx } con la sesión del rol pedido
export async function sesion(rol) {
  const { usuario, clave } = credenciales(rol)
  const sb = clienteAnonimo()
  const { data: email, error } = await sb.rpc("email_por_usuario", { p_usuario: usuario })
  if (error || !email) throw new Error(`No se encontró el usuario "${usuario}" (${rol}) con email_por_usuario`)
  const { error: e2 } = await sb.auth.signInWithPassword({ email, password: clave })
  if (e2) throw new Error(`No se pudo iniciar sesión con "${usuario}" (${rol}): ${e2.message}`)
  const { data: ctx, error: e3 } = await sb.rpc("contexto_actual")
  if (e3 || !ctx?.empresa_id) throw new Error(`El usuario "${usuario}" no tiene empresa activa (contexto_actual)`)
  return { sb, empresaId: ctx.empresa_id, ctx }
}

// Lanza un error legible si la consulta falló
export function ok({ data, error }, que) {
  if (error) throw new Error(`${que}: ${error.message}${error.code ? ` (${error.code})` : ""}`)
  return data
}

// Tipo de objetivo de las camas de terneros (misma búsqueda que MedicionesEnVivo.jsx)
export async function tipoCamas(sb) {
  const tipos = ok(await sb.from("tipos_objetivo").select("id, codigo, nombre"), "tipos_objetivo")
  const t = tipos.find((x) => /terner|cama/i.test(`${x.codigo} ${x.nombre}`))
  if (!t) throw new Error('Falta el tipo "cama de terneros" en la tabla tipos_objetivo')
  return t
}
