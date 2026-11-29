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
      false,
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
      true,
    ),
    { fuente: "openbd", ficha: ficha({ idioma: "es", paginas: 300 }) },
  )
})

test("no presenta fichas de idioma no confirmado como españolas", () => {
  assert.deepEqual(
    seleccionarFichaIsbn(
      { openlibrary: null, "google-books": null, openbd: ficha({ idioma: null }) },
      true,
    ),
    null,
  )
})
