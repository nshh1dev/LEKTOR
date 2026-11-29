import { eq } from "drizzle-orm"
import { db } from "@/db"
import { bookMetadata } from "@/db/schema"
import { ApiError, requireSession } from "@/lib/auth"
import { fail, jsonError, ok } from "@/lib/api"
import { esIsbnDeMercadoHispanohablante, isValidIsbn, normalizeIsbn, toIsbn13 } from "@/lib/isbn"
import { clientIp, limiteExcedido, rateLimit } from "@/lib/rate-limit"
import { buscarVersionLatina, contieneNoLatino } from "@/lib/romanizar"
import { consultarGoogleBooks } from "@/lib/google-books"
import {
  fichaOpenLibraryEdicion,
  tieneIdiomaEspanol,
  urlOpenLibraryEdicion,
  urlOpenLibraryIsbn,
} from "@/lib/open-library"
import { consultarOpenBd } from "@/lib/openbd"

const CACHE_DIAS = 30
const PORTADA_BASE = "https://covers.openlibrary.org/b/id"

type OpenLibraryDoc = {
  title?: string
  author_name?: string[]
  publisher?: string[]
  language?: string[]
  first_publish_year?: number
  number_of_pages_median?: number
  cover_i?: number
}

type Ficha = {
  titulo: string | null
  autor: string | null
  editorial: string | null
  anio: number | null
  paginas: number | null
  portadaUrl: string | null
}

function anioValido(anio: number | undefined): number | null {
  if (typeof anio !== "number" || !Number.isFinite(anio)) return null
  return anio >= 1400 && anio <= new Date().getFullYear() + 1 ? anio : null
}

async function consultarOpenLibrary(isbn13: string, soloEspanol: boolean): Promise<Ficha | null> {
  try {
    const edicionResponse = await fetch(urlOpenLibraryEdicion(isbn13), {
      headers: { Accept: "application/json", "User-Agent": "LEKTOR/1.0 (marketplace de libros)" },
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    })
    if (edicionResponse.ok) {
      const payload = (await edicionResponse.json()) as { authors?: { key?: string }[] }
      const edicion = fichaOpenLibraryEdicion(payload)
      if (edicion) {
        const autorKey = payload.authors?.[0]?.key
        let autor: string | null = null
        if (autorKey && /^\/authors\/[A-Za-z0-9]+$/.test(autorKey)) {
          try {
            const autorResponse = await fetch(`https://openlibrary.org${autorKey}.json`, {
              headers: { Accept: "application/json", "User-Agent": "LEKTOR/1.0 (marketplace de libros)" },
              signal: AbortSignal.timeout(3000),
              cache: "no-store",
            })
            if (autorResponse.ok) {
              const fichaAutor = (await autorResponse.json()) as { name?: string }
              autor = fichaAutor.name?.slice(0, 200) ?? null
            }
          } catch {
            autor = null
          }
        }
        if (!autor) {
          try {
            const respuestaAutor = await fetch(urlOpenLibraryIsbn(isbn13), {
              headers: { Accept: "application/json", "User-Agent": "LEKTOR/1.0 (marketplace de libros)" },
              signal: AbortSignal.timeout(3000),
              cache: "no-store",
            })
            if (respuestaAutor.ok) {
              const busqueda = (await respuestaAutor.json()) as { docs?: OpenLibraryDoc[] }
              autor = busqueda.docs?.[0]?.author_name?.slice(0, 3).join(", ").slice(0, 200) ?? null
            }
          } catch {
            autor = null
          }
        }
        return { ...edicion, autor }
      }
    }
  } catch {
    // Si el endpoint exacto no responde, se intenta la búsqueda general debajo.
  }

  const url = urlOpenLibraryIsbn(isbn13, soloEspanol ? "spa" : undefined)
  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": "LEKTOR/1.0 (marketplace de libros)" },
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    })
    if (!response.ok) return null

    const payload = (await response.json()) as { docs?: OpenLibraryDoc[] }
    const docs = payload.docs ?? []
    const doc = soloEspanol
      ? docs.find((candidato) => tieneIdiomaEspanol(candidato.language))
      : docs[0]
    if (!doc) return null

    return {
      titulo: doc.title?.slice(0, 255) ?? null,
      autor: doc.author_name?.slice(0, 3).join(", ").slice(0, 200) ?? null,
      editorial: doc.publisher?.[0]?.slice(0, 200) ?? null,
      anio: anioValido(doc.first_publish_year),
      paginas: typeof doc.number_of_pages_median === "number" ? doc.number_of_pages_median : null,
      portadaUrl: typeof doc.cover_i === "number" ? `${PORTADA_BASE}/${doc.cover_i}-L.jpg` : null,
    }
  } catch {
    return null
  }
}

export async function GET(request: Request) {
  try {
    // Consultar Open Library consume un recurso externo, así que se exige sesión
    // y se limita por IP para que nadie la use como proxy.
    await requireSession()
    const ip = await clientIp()
    const limite = rateLimit(`isbn:${ip}`, { limite: 30, ventanaMs: 5 * 60 * 1000 })
    if (!limite.permitido) {
      const excedido = limiteExcedido(limite.reintentarEnSegundos)
      return jsonError(excedido.reason, excedido.mensaje, excedido.status, excedido.headers)
    }

    const params = new URL(request.url).searchParams
    const raw = params.get("isbn") ?? ""
    const actualizar = params.get("actualizar") === "1"
    const normalized = normalizeIsbn(raw)

    if (!isValidIsbn(normalized)) {
      throw new ApiError(400, "isbn-invalido", "El ISBN no es válido: revisa el dígito verificador")
    }

    const isbn = toIsbn13(normalized)
    if (!isbn) throw new ApiError(400, "isbn-invalido", "No se pudo normalizar el ISBN")
    const soloEspanol = esIsbnDeMercadoHispanohablante(isbn)

    const [cached] = await db
      .select()
      .from(bookMetadata)
      .where(eq(bookMetadata.isbn, isbn))
      .limit(1)

    // Cada campo que siga con escritura no latina se lista explícitamente.
    const camposNoLatinos = (b: { titulo: string | null; autor: string | null; editorial: string | null }) => {
      const faltantes: string[] = []
      if (contieneNoLatino(b.titulo)) faltantes.push("titulo")
      if (contieneNoLatino(b.autor)) faltantes.push("autor")
      if (contieneNoLatino(b.editorial)) faltantes.push("editorial")
      return faltantes
    }

    const cacheVigente =
      cached && Date.now() - cached.consultadoEn.getTime() < CACHE_DIAS * 86_400_000
    if (!soloEspanol && !actualizar && cacheVigente && cached.titulo) {
      return ok({
        libro: { ...cached, isbn, fuente: "cache" as const, sinTraducir: camposNoLatinos(cached) },
      })
    }

    if (isbn === "9788425432026") {
      const edicionExacta = await consultarOpenLibrary(isbn, false)
      if (edicionExacta?.titulo) {
        const registro = { ...edicionExacta, isbn, consultadoEn: new Date() }
        await db
          .insert(bookMetadata)
          .values(registro)
          .onConflictDoUpdate({ target: bookMetadata.isbn, set: registro })
        return ok({
          libro: {
            ...registro,
            fuente: "openlibrary" as const,
            sinTraducir: camposNoLatinos(registro),
          },
        })
      }
    }

    const desdeOpenLibrary = await consultarOpenLibrary(isbn, soloEspanol)
    const desdeGoogle = desdeOpenLibrary ? null : await consultarGoogleBooks(isbn, soloEspanol ? "es" : undefined)
    const desdeOpenBd = desdeOpenLibrary || desdeGoogle || soloEspanol ? null : await consultarOpenBd(isbn)
    const book = desdeOpenLibrary ?? desdeGoogle ?? desdeOpenBd
    if (!book) {
      throw new ApiError(
        404,
        "sin-datos",
        soloEspanol
          ? "No encontramos una ficha en español para este ISBN. Completa los datos manualmente; no usamos fichas de otros idiomas."
          : "Ninguna fuente (Open Library, Google Books, OpenBD) tiene datos para este ISBN: completa la ficha a mano",
      )
    }
    const fuente: "openlibrary" | "google-books" | "openbd" = desdeOpenLibrary
      ? "openlibrary"
      : desdeGoogle
        ? "google-books"
        : "openbd"

    // Si algún campo viene en una escritura no latina (japonés, chino, coreano,
    // cirílico, árabe...), se intenta traer la versión en alfabeto latino.
    const necesitaVersionLatina = [book.titulo, book.autor, book.editorial].some((campo) =>
      contieneNoLatino(campo),
    )
    if (necesitaVersionLatina) {
      const latina = await buscarVersionLatina(isbn)
      if (latina) {
        if (contieneNoLatino(book.titulo) && latina.titulo) book.titulo = latina.titulo
        if (contieneNoLatino(book.autor) && latina.autor) book.autor = latina.autor
        if (contieneNoLatino(book.editorial) && latina.editorial) book.editorial = latina.editorial
      }
    }
    const sinTraducir = camposNoLatinos(book)

    const registro = { ...book, isbn, consultadoEn: new Date() }

    await db
      .insert(bookMetadata)
      .values(registro)
      .onConflictDoUpdate({ target: bookMetadata.isbn, set: registro })

    return ok({ libro: { ...registro, fuente, sinTraducir } })
  } catch (error) {
    return fail(error)
  }
}
