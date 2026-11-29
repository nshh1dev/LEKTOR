import assert from "node:assert/strict"
import test from "node:test"
import { contieneNoLatino } from "../lib/romanizar"
import { urlGoogleBooks } from "../lib/google-books"
import { urlOpenBd } from "../lib/openbd"

test("detecta escritura japonesa, coreana, china, cirílica y árabe", () => {
  assert.equal(contieneNoLatino("進撃の巨人"), true)
  assert.equal(contieneNoLatino("進撃のきょじん"), true)
  assert.equal(contieneNoLatino("왕년의 만화"), true)
  assert.equal(contieneNoLatino("斗罗大陆"), true)
  assert.equal(contieneNoLatino("Мастер и Маргарита"), true)
  assert.equal(contieneNoLatino("رواية عربية"), true)
})

test("no marca el texto latino, ni siquiera con tildes o eñes", () => {
  assert.equal(contieneNoLatino("Cien años de soledad"), false)
  assert.equal(contieneNoLatino("Viagem ao centro da Terra"), false)
  assert.equal(contieneNoLatino("Nausicaä of the Valley of the Wind"), false)
  assert.equal(contieneNoLatino(null), false)
  assert.equal(contieneNoLatino(""), false)
})

test("la URL de Google Books puede priorizar el ISBN en español", () => {
  const url = new URL(urlGoogleBooks("9784065127001", "es"))
  assert.equal(url.searchParams.get("q"), "isbn:9784065127001")
  assert.equal(url.searchParams.get("langRestrict"), "es")
})

test("la URL de Google Books no restringe el idioma para otros ISBN", () => {
  const url = new URL(urlGoogleBooks("9780306406157"))
  assert.equal(url.searchParams.get("langRestrict"), null)
})

test("la URL de OpenBD pide el ISBN directamente", () => {
  const url = new URL(urlOpenBd("9784065133984"))
  assert.equal(url.searchParams.get("isbn"), "9784065133984")
  assert.equal(url.hostname, "api.openbd.jp")
})
