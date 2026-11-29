const OPEN_LIBRARY_URL = "https://openlibrary.org/search.json"
const PORTADA_BASE = "https://covers.openlibrary.org/b/id"
const CAMPOS = "title,author_name,publisher,first_publish_year,number_of_pages_median,cover_i"
const EDICION_ISBN_URL = "https://openlibrary.org/isbn"

type OpenLibraryEdition = {
  title?: string
  authors?: { key?: string }[]
  languages?: { key?: string }[]
  publishers?: string[]
  publish_date?: string
  number_of_pages?: number
  covers?: number[]
}

export function tieneIdiomaEspanol(idiomas: string[] | undefined): boolean {
  return idiomas?.some((idioma) => idioma === "spa" || idioma === "es" || idioma.endsWith("/spa")) ?? false
}

export function urlOpenLibraryIsbn(isbn13: string, idioma?: "spa"): string {
  const params = new URLSearchParams({ q: `isbn:${isbn13}`, fields: `${CAMPOS},language`, limit: idioma ? "5" : "1" })
  if (idioma) {
    params.set("q", `isbn:${isbn13} language:spa`)
    params.set("lang", "es")
  }
  return `${OPEN_LIBRARY_URL}?${params.toString()}`
}

export function urlOpenLibraryEdicion(isbn13: string): string {
  return `${EDICION_ISBN_URL}/${encodeURIComponent(isbn13)}.json`
}

export function fichaOpenLibraryEdicion(
  edicion: OpenLibraryEdition,
): { titulo: string | null; editorial: string | null; anio: number | null; paginas: number | null; portadaUrl: string | null; idioma: string | null } | null {
  if (!edicion.title) return null
  const anio = Number(edicion.publish_date?.match(/\b\d{4}\b/)?.[0])
  const portada = edicion.covers?.find((cover) => Number.isInteger(cover) && cover > 0)
  return {
    titulo: edicion.title.slice(0, 255),
    editorial: edicion.publishers?.[0]?.slice(0, 200) ?? null,
    anio: Number.isFinite(anio) && anio >= 1400 && anio <= new Date().getFullYear() + 1 ? anio : null,
    paginas: typeof edicion.number_of_pages === "number" ? edicion.number_of_pages : null,
    portadaUrl: portada ? `${PORTADA_BASE}/${portada}-L.jpg` : null,
    idioma: edicion.languages?.some((language) => language.key?.endsWith("/spa")) ? "es" : null,
  }
}
