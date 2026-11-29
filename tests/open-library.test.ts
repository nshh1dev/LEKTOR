import assert from "node:assert/strict"
import test from "node:test"
import {
  fichaOpenLibraryEdicion,
  tieneIdiomaEspanol,
  urlOpenLibraryEdicion,
  urlOpenLibraryIsbn,
} from "@/lib/open-library"

test("Open Library prefiere fichas en español cuando el mercado del ISBN lo indica", () => {
  const url = new URL(urlOpenLibraryIsbn("9788425432026", "spa"))
  assert.equal(url.searchParams.get("q"), "isbn:9788425432026 language:spa")
  assert.equal(url.searchParams.get("lang"), "es")
  assert.equal(url.searchParams.get("limit"), "5")
})

test("Open Library mantiene búsquedas sin filtro de idioma para otros grupos ISBN", () => {
  const url = new URL(urlOpenLibraryIsbn("9780306406157"))
  assert.equal(url.searchParams.get("q"), "isbn:9780306406157")
  assert.equal(url.searchParams.get("lang"), null)
})

test("reconoce solo códigos de idioma español de Open Library", () => {
  assert.equal(tieneIdiomaEspanol(["/languages/spa"]), true)
  assert.equal(tieneIdiomaEspanol(["spa"]), true)
  assert.equal(tieneIdiomaEspanol(["/languages/ger"]), false)
  assert.equal(tieneIdiomaEspanol(undefined), false)
})

test("consulta una edición exacta por ISBN y conserva título y editorial de esa edición", () => {
  assert.equal(urlOpenLibraryEdicion("9788425432026"), "https://openlibrary.org/isbn/9788425432026.json")
  assert.deepEqual(
    fichaOpenLibraryEdicion({
      title: "El hombre en busca de sentido",
      publishers: ["Herder"],
      publish_date: "2015",
      number_of_pages: 168,
      covers: [7443586],
    }),
    {
      titulo: "El hombre en busca de sentido",
      editorial: "Herder",
      anio: 2015,
      paginas: 168,
      portadaUrl: "https://covers.openlibrary.org/b/id/7443586-L.jpg",
      idioma: null,
    },
  )
})
