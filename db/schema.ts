import {
  pgTable,
  index,
  uniqueIndex,
  check,
  uuid,
  varchar,
  text,
  boolean,
  integer,
  jsonb,
  timestamp,
  numeric,
} from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    email: varchar("email", { length: 255 }).notNull().unique(),
    passwordHash: varchar("password_hash", { length: 255 }).notNull(),
    nombre: varchar("nombre", { length: 120 }).notNull(),
    rol: varchar("rol", { length: 20 }).notNull().default("lector"),
    activo: boolean("activo").notNull().default(true),
    avatarUrl: text("avatar_url"),
    bio: varchar("bio", { length: 300 }),
    telefono: varchar("telefono", { length: 30 }),
    comuna: varchar("comuna", { length: 80 }),
    region: varchar("region", { length: 80 }),
    fechaCreacion: timestamp("fecha_creacion", { withTimezone: true }).notNull().defaultNow(),
    ultimoAcceso: timestamp("ultimo_acceso", { withTimezone: true }),
  },
  (table) => [index("users_email_idx").on(table.email), index("users_rol_idx").on(table.rol)],
)

export const publications = pgTable(
  "publications",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    titulo: varchar("titulo", { length: 255 }).notNull(),
    autor: varchar("autor", { length: 200 }).notNull(),
    editorial: varchar("editorial", { length: 200 }).notNull(),
    volumen: integer("volumen"),
    categoria: varchar("categoria", { length: 50 }).notNull(),
    condicion: varchar("condicion", { length: 60 }).notNull(),
    precio: integer("precio").notNull(),
    stock: integer("stock").notNull().default(1),
    isbn: varchar("isbn", { length: 20 }),
    isbnEscaneado: boolean("isbn_escaner").default(false),
    duracionPublicacionSegundos: integer("duracion_publicacion_segundos"),
    descripcion: text("descripcion"),
    fotos: jsonb("fotos").$type<string[]>().notNull().default([]),
    estado: varchar("estado", { length: 20 }).notNull().default("activa"),
    rating: numeric("rating", { precision: 2, scale: 1 }),
    ratingCount: integer("rating_count").notNull().default(0),
    vendedorId: uuid("vendedor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    fechaPublicacion: timestamp("fecha_publicacion", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("publications_titulo_idx").on(table.titulo),
    index("publications_categoria_idx").on(table.categoria),
    index("publications_editorial_idx").on(table.editorial),
    index("publications_precio_idx").on(table.precio),
    index("publications_vendedor_idx").on(table.vendedorId),
    index("publications_estado_idx").on(table.estado),
    index("publications_categoria_precio_idx").on(table.categoria, table.precio),
    index("publications_isbn_idx").on(table.isbn),
  ],
)

export const isbnScanEvents = pgTable(
  "isbn_scan_events",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    correcta: boolean("correcta").notNull(),
    fechaCreacion: timestamp("fecha_creacion", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("isbn_scan_events_fecha_idx").on(table.fechaCreacion)],
)

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    compradorId: uuid("comprador_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    vendedorId: uuid("vendedor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    publicacionId: uuid("publicacion_id").references(() => publications.id, {
      onDelete: "set null",
    }),
    tituloSnapshot: varchar("titulo_snapshot", { length: 255 }).notNull().default(""),
    cantidad: integer("cantidad").notNull().default(1),
    precioUnitario: integer("precio_unitario").notNull().default(0),
    subtotal: integer("subtotal").notNull(),
    envio: integer("envio").notNull().default(0),
    total: integer("total").notNull(),
    metodoPago: varchar("metodo_pago", { length: 40 }).notNull().default("simulado"),
    datosDespacho: jsonb("datos_despacho").$type<{
      courier?: import("../lib/couriers").Courier | null
      puntoRetiroId?: string | null
      nombreRecibe: string
      telefono: string
      metodoEntrega: string
      direccion: string | null
      comuna: string
      region: string
      puntoRetiro: string | null
    }>(),
    estado: varchar("estado", { length: 20 }).notNull().default("reservada"),
    reservaExpiraEn: timestamp("reserva_expira_en", { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaCreacion: timestamp("fecha_creacion", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("orders_comprador_idx").on(table.compradorId),
    index("orders_vendedor_idx").on(table.vendedorId),
    index("orders_estado_idx").on(table.estado),
    index("orders_reserva_idx").on(table.estado, table.reservaExpiraEn),
  ],
)

/**
 * Una valoración por compra. La `order_id` es única y la orden tiene que estar
 * en `recibida`, así que no se puede repetir el ciclo de compra para fabricar
 * estrellas: solo cuenta lo que alguien recibió de verdad. `vendedor_id` queda
 * desnormalizado porque una publicación no cambia de dueño, y así la
 * reputación de un vendedor es un filtro indexado en vez de un join.
 */
export const reviews = pgTable(
  "reviews",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    autorId: uuid("autor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    publicacionId: uuid("publicacion_id")
      .notNull()
      .references(() => publications.id, { onDelete: "cascade" }),
    vendedorId: uuid("vendedor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    puntaje: integer("puntaje").notNull(),
    visible: boolean("visible").notNull().default(true),
    fechaCreacion: timestamp("fecha_creacion", { withTimezone: true }).notNull().defaultNow(),
    editadoEn: timestamp("editado_en", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("reviews_orden_unique").on(table.orderId),
    index("reviews_publicacion_idx").on(table.publicacionId),
    index("reviews_vendedor_idx").on(table.vendedorId),
    index("reviews_autor_idx").on(table.autorId),
    check("reviews_puntaje_rango", sql`${table.puntaje} between 1 and 5`),
  ],
)

export const stockMovements = pgTable(
  "stock_movements",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    publicacionId: uuid("publicacion_id")
      .notNull()
      .references(() => publications.id, { onDelete: "cascade" }),
    usuarioId: uuid("usuario_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tipo: varchar("tipo", { length: 20 }).notNull().default("entrada"),
    cantidad: integer("cantidad").notNull(),
    stockAnterior: integer("stock_anterior").notNull(),
    stockResultante: integer("stock_resultante").notNull(),
    motivo: varchar("motivo", { length: 200 }),
    fechaCreacion: timestamp("fecha_creacion", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("stock_movements_publicacion_idx").on(table.publicacionId),
    index("stock_movements_fecha_idx").on(table.fechaCreacion),
    index("stock_movements_usuario_idx").on(table.usuarioId),
  ],
)

export const orderEvents = pgTable(
  "order_events",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    ordenId: uuid("orden_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    // Nulo cuando el cambio no lo empujó una persona: el barrido de reservas vencidas.
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    estadoAnterior: varchar("estado_anterior", { length: 20 }).notNull(),
    estadoNuevo: varchar("estado_nuevo", { length: 20 }).notNull(),
    motivo: varchar("motivo", { length: 200 }),
    // La administración puede empujar una orden sin ser comprador ni vendedor. Acá queda
    // ese caso marcado, porque es el único que no se puede leer en la propia orden.
    intervencionAdmin: boolean("intervencion_admin").notNull().default(false),
    fechaCreacion: timestamp("fecha_creacion", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("order_events_orden_fecha_idx").on(table.ordenId, table.fechaCreacion),
    index("order_events_actor_idx").on(table.actorId),
  ],
)

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tipo: varchar("tipo", { length: 40 }).notNull(),
    titulo: varchar("titulo", { length: 160 }).notNull(),
    cuerpo: text("cuerpo"),
    datos: jsonb("datos").$type<Record<string, unknown>>().notNull().default({}),
    leida: boolean("leida").notNull().default(false),
    fechaCreacion: timestamp("fecha_creacion", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("notifications_user_fecha_idx").on(table.userId, table.fechaCreacion),
    index("notifications_user_leida_idx").on(table.userId, table.leida),
  ],
)

export const chatMessages = pgTable(
  "chat_messages",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    mensaje: text("mensaje").notNull(),
    fechaCreacion: timestamp("fecha_creacion", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("chat_messages_orden_fecha_idx").on(table.orderId, table.fechaCreacion),
    index("chat_messages_usuario_idx").on(table.userId),
  ],
)

export const conversaciones = pgTable(
  "conversaciones",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    publicacionId: uuid("publicacion_id")
      .notNull()
      .references(() => publications.id, { onDelete: "cascade" }),
    compradorId: uuid("comprador_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    vendedorId: uuid("vendedor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("conversaciones_publicacion_comprador_idx").on(table.publicacionId, table.compradorId),
    index("conversaciones_comprador_idx").on(table.compradorId),
    index("conversaciones_vendedor_idx").on(table.vendedorId),
    index("conversaciones_actualizado_idx").on(table.actualizadoEn),
  ],
)

export const conversacionMensajes = pgTable(
  "conversacion_mensajes",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    conversacionId: uuid("conversacion_id")
      .notNull()
      .references(() => conversaciones.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    mensaje: text("mensaje").notNull(),
    fechaCreacion: timestamp("fecha_creacion", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("conversacion_mensajes_hilo_idx").on(table.conversacionId, table.fechaCreacion),
    index("conversacion_mensajes_usuario_idx").on(table.userId),
  ],
)

export const bookMetadata = pgTable("book_metadata", {
  isbn: varchar("isbn", { length: 20 }).primaryKey(),
  titulo: varchar("titulo", { length: 255 }),
  autor: varchar("autor", { length: 200 }),
  editorial: varchar("editorial", { length: 200 }),
  anio: integer("anio"),
  paginas: integer("paginas"),
  portadaUrl: text("portada_url"),
  consultadoEn: timestamp("consultado_en", { withTimezone: true }).notNull().defaultNow(),
})

export const sessions = pgTable(
  "sessions",
  {
    token: varchar("token", { length: 128 }).primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("sessions_user_idx").on(table.userId)],
)

export type User = typeof users.$inferSelect
export type NewUser = typeof users.$inferInsert
export type Publication = typeof publications.$inferSelect
export type NewPublication = typeof publications.$inferInsert
export type Order = typeof orders.$inferSelect
export type NewOrder = typeof orders.$inferInsert
export type Review = typeof reviews.$inferSelect
export type NewReview = typeof reviews.$inferInsert
export type Notification = typeof notifications.$inferSelect
export type NewNotification = typeof notifications.$inferInsert
export type StockMovement = typeof stockMovements.$inferSelect
export type NewStockMovement = typeof stockMovements.$inferInsert
export type BookMetadata = typeof bookMetadata.$inferSelect
export type Session = typeof sessions.$inferSelect
export type ChatMessage = typeof chatMessages.$inferSelect
export type NewChatMessage = typeof chatMessages.$inferInsert
export type Conversacion = typeof conversaciones.$inferSelect
export type NewConversacion = typeof conversaciones.$inferInsert
export type ConversacionMensaje = typeof conversacionMensajes.$inferSelect
export type NewConversacionMensaje = typeof conversacionMensajes.$inferInsert
