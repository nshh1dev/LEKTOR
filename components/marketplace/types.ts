import { ORDENES_CATALOGO } from "@/lib/catalog"

export type Vista = "catalog" | "detail" | "sell" | "checkout" | "auth" | "profile" | "seller"
export type OrdenCatalogo = (typeof ORDENES_CATALOGO)[number]
export type PestanaPerfil =
  | "publicaciones"
  | "ventas"
  | "compras"
  | "notificaciones"
  | "resenas"
  | "mensajes"
