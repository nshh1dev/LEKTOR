import type { PestanaPerfil } from "./types"

/**
 * La vista vive en memoria del SPA, así que un F5 siempre volvía al catálogo. Se
 * guarda en `sessionStorage` (una copia por pestaña, se borra al cerrarla) para
 * retomar donde estaba cada ventana al refrescar. Solo se guardan vistas que se
 * pueden reconstruir: catálogo, perfil, ficha y perfil de vendedor.
 */
export type VistaGuardada =
  | { vista: "catalog" }
  | { vista: "profile"; pestana: PestanaPerfil }
  | { vista: "detail"; detalleId: string }
  | { vista: "seller"; vendedorId: string }

const CLAVE = "lektor:vista"

const PESTANAS: readonly PestanaPerfil[] = [
  "publicaciones",
  "ventas",
  "compras",
  "notificaciones",
  "resenas",
  "mensajes",
]

function esPestana(valor: unknown): valor is PestanaPerfil {
  return typeof valor === "string" && (PESTANAS as readonly string[]).includes(valor)
}

function esTexto(valor: unknown): valor is string {
  return typeof valor === "string" && valor.length > 0
}

export function leerVistaGuardada(): VistaGuardada | null {
  if (typeof window === "undefined") return null
  try {
    const crudo = window.sessionStorage.getItem(CLAVE)
    if (!crudo) return null
    const datos = JSON.parse(crudo) as Record<string, unknown>
    if (datos.vista === "profile" && esPestana(datos.pestana)) {
      return { vista: "profile", pestana: datos.pestana }
    }
    if (datos.vista === "detail" && esTexto(datos.detalleId)) {
      return { vista: "detail", detalleId: datos.detalleId }
    }
    if (datos.vista === "seller" && esTexto(datos.vendedorId)) {
      return { vista: "seller", vendedorId: datos.vendedorId }
    }
    if (datos.vista === "catalog") return { vista: "catalog" }
    return null
  } catch {
    return null
  }
}

export function guardarVista(vista: VistaGuardada): void {
  if (typeof window === "undefined") return
  try {
    window.sessionStorage.setItem(CLAVE, JSON.stringify(vista))
  } catch {
    // Sin almacenamiento (modo privado antiguo o cuota llena) se sigue sin persistir.
  }
}

export function borrarVistaGuardada(): void {
  if (typeof window === "undefined") return
  try {
    window.sessionStorage.removeItem(CLAVE)
  } catch {
    // Igual que arriba: no hay nada que recuperar.
  }
}
