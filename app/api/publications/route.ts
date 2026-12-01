import type { NextRequest } from "next/server"
import { and, asc, count, desc, eq, gte, ilike, inArray, lte, or, sql } from "drizzle-orm"
import { db } from "@/db"
import { publications, users } from "@/db/schema"
import { getSession, requireSession, ApiError } from "@/lib/auth"
import { fail, ok, created } from "@/lib/api"
import {
  MENSAJE_STOCK_UN_EJEMULAR,
  publicationInputSchema,
  parseSearchParams,
  stockAdmitido,
  type SearchQuery,
} from "@/lib/catalog"
import { normalizeIsbn } from "@/lib/isbn"
import { programarBarrido } from "@/lib/orders"

const estadoActivo = eq(publications.estado, "activa")
const vendedorActivo = eq(users.activo, true)
const estadoVisible = and(estadoActivo, vendedorActivo)

const facetsQuery = db
  .select({
    precioMin: sql<number>`coalesce(min(${publications.precio}), 0)::int`,
    precioMax: sql<number>`coalesce(max(${publications.precio}), 0)::int`,
  })
  .from(publications)
  .innerJoin(users, eq(publications.vendedorId, users.id))
  .where(estadoVisible)

const categoriasQuery = db
  .select({ value: publications.categoria, total: count() })
  .from(publications)
  .innerJoin(users, eq(publications.vendedorId, users.id))
  .where(estadoVisible)
  .groupBy(publications.categoria)
  .orderBy(desc(count()))

const condicionesQuery = db
  .select({ value: publications.condicion, total: count() })
  .from(publications)
  .innerJoin(users, eq(publications.vendedorId, users.id))
  .where(estadoVisible)
  .groupBy(publications.condicion)
  .orderBy(desc(count()))

// La lista de regiones va en orden de mayor a menor publicaciones activas, sin tope
// corto: son las 16 regiones del catálogo y todas pueden tener catálogo.
const regionesQuery = db
  .select({ value: users.region, total: count() })
  .from(publications)
  .innerJoin(users, eq(publications.vendedorId, users.id))
  .where(estadoVisible)
  .groupBy(users.region)
  .orderBy(desc(count()), asc(users.region))

const editorialesQuery = db
  .select({ value: publications.editorial, total: count() })
  .from(publications)
  .innerJoin(users, eq(publications.vendedorId, users.id))
  .where(estadoVisible)
  .groupBy(publications.editorial)
  .orderBy(desc(count()), asc(publications.editorial))
  .limit(200)

const comunaActiva = and(estadoVisible, sql`${users.comuna} is not null`, sql`${users.comuna} <> ''`)

const comunasQuery = db
  .select({ value: users.comuna, total: count() })
  .from(publications)
  .innerJoin(users, eq(publications.vendedorId, users.id))
  .where(comunaActiva)
  .groupBy(users.comuna)
  .orderBy(desc(count()), asc(users.comuna))
  .limit(24)

function buildFilters(query: SearchQuery, sessionUserId?: string) {
  const filters = []

  if (query.vendedor) {
    filters.push(eq(publications.vendedorId, query.vendedor), vendedorActivo)
    if (sessionUserId !== query.vendedor) filters.push(estadoActivo)
  } else {
    filters.push(estadoVisible)
  }

  if (query.q) {
    const pattern = `%${query.q.replace(/[\\%_]/g, (match) => `\\${match}`)}%`
    filters.push(
      or(
        ilike(publications.titulo, pattern),
        ilike(publications.autor, pattern),
        ilike(publications.editorial, pattern),
        ilike(publications.isbn, pattern),
      ),
    )
  }

  if (query.categoria?.length) filters.push(inArray(publications.categoria, query.categoria))
  if (query.condicion?.length) filters.push(inArray(publications.condicion, query.condicion))
  if (query.comuna?.length) filters.push(inArray(users.comuna, query.comuna))
  if (query.region) filters.push(eq(users.region, query.region))
  if (query.editorial) filters.push(ilike(publications.editorial, `%${query.editorial}%`))
  if (query.precioMin !== undefined) filters.push(gte(publications.precio, query.precioMin))
  if (query.precioMax !== undefined) filters.push(lte(publications.precio, query.precioMax))
  if (query.disponible === "true") filters.push(sql`${publications.stock} > 0`)

  return filters
}

const ordenColumns = {
  recientes: desc(publications.fechaPublicacion),
  precio_asc: asc(publications.precio),
  precio_desc: desc(publications.precio),
  titulo: asc(publications.titulo),
} as const

export async function GET(request: NextRequest) {
  try {
    const session = await getSession()
    programarBarrido()
    const query = parseSearchParams(request.nextUrl.searchParams)
    const filters = buildFilters(query, session?.id)

    const [rows, [conteo], [facetas], categorias, condiciones, comunas, regiones, editoriales, [activos]] =
      await Promise.all([
      db
        .select({
          id: publications.id,
          titulo: publications.titulo,
          autor: publications.autor,
          editorial: publications.editorial,
          volumen: publications.volumen,
          categoria: publications.categoria,
          condicion: publications.condicion,
          precio: publications.precio,
          stock: publications.stock,
          isbn: publications.isbn,
          fotos: publications.fotos,
          estado: publications.estado,
          rating: publications.rating,
          ratingCount: publications.ratingCount,
          vendedorId: publications.vendedorId,
          vendedorNombre: users.nombre,
          vendedorComuna: users.comuna,
          fechaPublicacion: publications.fechaPublicacion,
        })
        .from(publications)
        .innerJoin(users, eq(publications.vendedorId, users.id))
        .where(and(...filters))
        .orderBy(ordenColumns[query.orden])
        .limit(query.porPagina)
        .offset((query.pagina - 1) * query.porPagina),
      db
        .select({ total: count() })
        .from(publications)
        .innerJoin(users, eq(publications.vendedorId, users.id))
        .where(and(...filters)),
      facetsQuery,
      categoriasQuery,
      condicionesQuery,
      comunasQuery,
      regionesQuery,
      editorialesQuery,
        db
          .select({ total: count() })
          .from(publications)
          .innerJoin(users, eq(publications.vendedorId, users.id))
          .where(estadoVisible),
    ])

    return ok({
      publications: rows,
      facetas: {
        precioMin: facetas.precioMin,
        precioMax: facetas.precioMax,
        totalActivos: activos.total,
        categorias,
        condiciones,
        comunas,
        regiones,
        editoriales,
      },
      paginacion: {
        pagina: query.pagina,
        porPagina: query.porPagina,
        total: conteo.total,
        paginas: Math.max(1, Math.ceil(conteo.total / query.porPagina)),
      },
    })
  } catch (error) {
    return fail(error)
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireSession()
    const data = publicationInputSchema.parse(await request.json())

    if (!stockAdmitido(data.condicion, data.stock)) {
      throw new ApiError(400, "stock-sellado", MENSAJE_STOCK_UN_EJEMULAR)
    }

    const [inserted] = await db
      .insert(publications)
      .values({
        titulo: data.titulo,
        autor: data.autor,
        editorial: data.editorial,
        volumen: data.volumen ?? null,
        categoria: data.categoria,
        condicion: data.condicion,
        precio: data.precio,
        stock: data.stock,
        isbn: data.isbn ? normalizeIsbn(data.isbn) : null,
        isbnEscaneado: data.isbnEscaneado,
        duracionPublicacionSegundos: data.duracionPublicacionSegundos ?? null,
        descripcion: data.descripcion || null,
        fotos: data.fotos ?? [],
        estado: data.stock > 0 ? "activa" : "agotada",
        vendedorId: user.id,
      })
      .returning()

    return created({ publication: inserted })
  } catch (error) {
    return fail(error)
  }
}
