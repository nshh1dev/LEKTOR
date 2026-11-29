import assert from "node:assert/strict"
import test from "node:test"
import { seleccionarFichaIsbn } from "@/lib/seleccionar-ficha-isbn"

const ficha = (campos: Partial<{
  titulo: string | null
  autor: string | null
  editorial: string | null
  anio: number | null
  paginas: number | null
  portadaUrl: string | null
  idioma: string | null
}> = {}) => ({
  titulo: "Libro",
  autor: null,
  editorial: null,
  anio: null,
  paginas: null,
  portadaUrl: null,
  ...campos,
})

test("elige la ficha más completa entre fuentes aunque el proveedor no sea Open Library", () => {
  assert.deepEqual(
    seleccionarFichaIsbn(
      {
        openlibrary: ficha({ idioma: "es" }),
        "google-books": ficha({ autor: "Autora", editorial: "Editorial", idioma: "es" }),
        openbd: ficha(),
      },
    ),
    {
      fuente: "google-books",
      ficha: ficha({ autor: "Autora", editorial: "Editorial", idioma: "es" }),
    },
  )
})

test("para ISBN hispanohablantes prima idioma español y después completitud", () => {
  assert.deepEqual(
    seleccionarFichaIsbn(
      {
        openlibrary: ficha({ autor: "Autor", editorial: "Editorial", idioma: null }),
        "google-books": ficha({ idioma: "es" }),
        openbd: ficha({ idioma: "es", paginas: 300 }),
      },
    ),
    { fuente: "openbd", ficha: ficha({ idioma: "es", paginas: 300 }) },
  )
})

test("prefiere una ficha española aunque otra ficha tenga más campos", () => {
  assert.deepEqual(
    seleccionarFichaIsbn({
      openlibrary: ficha({ idioma: "es" }),
      "google-books": ficha({
        idioma: "en",
        autor: "Author",
        editorial: "Publisher",
        anio: 2020,
        paginas: 250,
        portadaUrl: "https://example.com/cover.jpg",
      }),
      openbd: null,
    }),
    { fuente: "openlibrary", ficha: ficha({ idioma: "es" }) },
  )
})

test("usa una ficha de ISBN exacto si el proveedor no informa el idioma", () => {
  assert.deepEqual(
    seleccionarFichaIsbn(
      {
        openlibrary: ficha({ idioma: null, editorial: "Editorial", paginas: 180 }),
        "google-books": null,
        openbd: null,
      },
    ),
    { fuente: "openlibrary", ficha: ficha({ idioma: null, editorial: "Editorial", paginas: 180 }) },
  )
})

test("acepta fichas de cualquier idioma cuando no hay una en español", () => {
  assert.deepEqual(
    seleccionarFichaIsbn(
      {
        openlibrary: ficha({ idioma: "de" }),
        "google-books": null,
        openbd: ficha({ idioma: "en", paginas: 180 }),
      },
    ),
    { fuente: "openbd", ficha: ficha({ idioma: "en", paginas: 180 }) },
  )
})
