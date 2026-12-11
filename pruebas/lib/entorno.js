/* global process */
import fs from "node:fs"
import path from "node:path"

export const AQUI = path.join(import.meta.dirname, "..")
export const DIR_EVIDENCIAS = path.join(AQUI, "evidencias")
export const ARCHIVO_ESTADO = path.join(AQUI, ".estado.json")

// Todo lo que crean las pruebas lleva este prefijo, así se reconoce y se borra al final
export const PREFIJO = "PRUEBA-AUTO"

const ROLES = {
  admin: ["USUARIO_ADMIN", "CLAVE_ADMIN"],
  lecheria: ["USUARIO_LECHERIA", "CLAVE_LECHERIA"],
  maquinaria: ["USUARIO_MAQUINARIA", "CLAVE_MAQUINARIA"],
  otra: ["USUARIO_OTRA_EMPRESA", "CLAVE_OTRA_EMPRESA"],
}

export function credenciales(rol) {
  const [u, c] = ROLES[rol]
  const usuario = process.env[u]
  const clave = process.env[c]
  if (!usuario || !clave) throw new Error(`Faltan ${u} / ${c} en pruebas/.env.test`)
  return { usuario, clave }
}

export function requerido(nombre) {
  const v = process.env[nombre]
  if (!v) throw new Error(`Falta ${nombre} en pruebas/.env.test`)
  return v
}

// Datos creados en global-setup (ids y nombres de la máquina, cliente y servicio de prueba)
export function estado() {
  return JSON.parse(fs.readFileSync(ARCHIVO_ESTADO, "utf8"))
}

// Fechas en formato AAAA-MM-DD (hora de Chile del computador)
export function fecha(diasDesdeHoy = 0) {
  const d = new Date()
  d.setDate(d.getDate() + diasDesdeHoy)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

// RUT chileno válido al azar (cuerpo de 8 dígitos + dígito verificador)
export function rutAleatorio() {
  const cuerpo = String(10_000_000 + Math.floor(Math.random() * 15_000_000))
  let suma = 0
  let mult = 2
  for (let i = cuerpo.length - 1; i >= 0; i--) {
    suma += Number(cuerpo[i]) * mult
    mult = mult === 7 ? 2 : mult + 1
  }
  const resto = 11 - (suma % 11)
  const dv = resto === 11 ? "0" : resto === 10 ? "K" : String(resto)
  return `${cuerpo}${dv}`
}

// "$150.000" o "150.000" -> 150000
export const soloNumero = (txt) => Number(String(txt).replace(/[^\d-]/g, ""))
