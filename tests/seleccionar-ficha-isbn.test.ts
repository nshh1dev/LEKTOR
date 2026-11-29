import assert from "node:assert/strict"
import test from "node:test"
import { seleccionarFichaIsbn } from "@/lib/seleccionar-ficha-isbn"

test("elige Open Library primero aunque las respuestas se reciban en otro orden", () => {
  assert.deepEqual(
    seleccionarFichaIsbn(
      { openlibrary: "edición exacta", "google-books": "resultado", openbd: "resultado" },
      false,
    ),
    { fuente: "openlibrary", ficha: "edición exacta" },
  )
})

test("para ISBN hispanohablantes descarta OpenBD si no hay ficha española verificada", () => {
  assert.deepEqual(
    seleccionarFichaIsbn({ openlibrary: null, "google-books": null, openbd: "otra lengua" }, true),
    null,
  )
})

test("usa OpenBD como fallback para ISBN sin filtro de idioma", () => {
  assert.deepEqual(
    seleccionarFichaIsbn({ openlibrary: null, "google-books": null, openbd: "ficha" }, false),
    { fuente: "openbd", ficha: "ficha" },
  )
})
