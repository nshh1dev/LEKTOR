export type FuenteFichaIsbn = "openlibrary" | "google-books" | "openbd"

export function seleccionarFichaIsbn<T>(
  fichas: Record<FuenteFichaIsbn, T | null>,
  soloEspanol: boolean,
): { fuente: FuenteFichaIsbn; ficha: T } | null {
  const prioridad: FuenteFichaIsbn[] = soloEspanol
    ? ["openlibrary", "google-books"]
    : ["openlibrary", "google-books", "openbd"]

  for (const fuente of prioridad) {
    const ficha = fichas[fuente]
    if (ficha) return { fuente, ficha }
  }

  return null
}
