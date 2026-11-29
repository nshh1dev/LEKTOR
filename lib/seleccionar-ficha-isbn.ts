export type FuenteFichaIsbn = "openlibrary" | "google-books" | "openbd"

export type FichaSeleccionable = {
  titulo: string | null
  autor: string | null
  editorial: string | null
  anio: number | null
  paginas: number | null
  portadaUrl: string | null
  idioma?: string | null
}

const CAMPOS_COMPLETOS: (keyof FichaSeleccionable)[] = [
  "titulo",
  "autor",
  "editorial",
  "anio",
  "paginas",
  "portadaUrl",
]

function estaEnEspanol(ficha: FichaSeleccionable): boolean {
  return ficha.idioma === "es" || ficha.idioma === "spa"
}

function puntaje(ficha: FichaSeleccionable, soloEspanol: boolean): number {
  const idioma = estaEnEspanol(ficha)
  const completitud = CAMPOS_COMPLETOS.reduce(
    (total, campo) => total + (ficha[campo] !== null ? 1 : 0),
    0,
  )
  return completitud + (soloEspanol && idioma ? 100 : 0)
}

export function seleccionarFichaIsbn<T extends FichaSeleccionable>(
  fichas: Record<FuenteFichaIsbn, T | null>,
  soloEspanol: boolean,
): { fuente: FuenteFichaIsbn; ficha: T } | null {
  let mejor: { fuente: FuenteFichaIsbn; ficha: T; puntaje: number } | null = null
  for (const fuente of ["openlibrary", "google-books", "openbd"] as const) {
    const ficha = fichas[fuente]
    if (!ficha || (soloEspanol && ficha.idioma && !estaEnEspanol(ficha))) continue
    const score = puntaje(ficha, soloEspanol)
    if (!mejor || score > mejor.puntaje) mejor = { fuente, ficha, puntaje: score }
  }

  return mejor ? { fuente: mejor.fuente, ficha: mejor.ficha } : null
}
