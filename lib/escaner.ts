import { BarcodeFormat, BinaryBitmap, DecodeHintType, GlobalHistogramBinarizer, HybridBinarizer, MultiFormatReader, NotFoundException, RGBLuminanceSource } from "@zxing/library"
import { isValidIsbn, normalizeIsbn } from "@/lib/isbn"

export function isbnDeCodigo(raw: string): string | null {
  if (!/^[\d\s-]+$/.test(raw)) return null
  const isbn = normalizeIsbn(raw)
  return /^97[89]\d{10}$/.test(isbn) && isValidIsbn(isbn) ? isbn : null
}

/**
 * Decodifica un ISBN desde píxeles de imagen ya leídos en el navegador. No usa
 * cámara ni sube la imagen: todo ocurre en el dispositivo.
 */
export function isbnDeImageData(imagen: { data: Uint8ClampedArray; width: number; height: number }): string | null {
  const lector = new MultiFormatReader()
  lector.setHints(
    new Map<DecodeHintType, unknown>([
      [DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13]],
      [DecodeHintType.TRY_HARDER, true],
    ]),
  )
  const luminancias = aLuminancia(imagen.data, imagen.width, imagen.height)
  const fuente = new RGBLuminanceSource(luminancias, imagen.width, imagen.height)

  for (const binarizer of [new HybridBinarizer(fuente), new GlobalHistogramBinarizer(fuente)]) {
    try {
      const resultado = lector.decode(new BinaryBitmap(binarizer))
      const isbn = isbnDeCodigo(resultado.getText())
      if (isbn) return isbn
    } catch (error) {
      if (error instanceof NotFoundException) continue
      // Un código leído pero con checksum/formato raro no es un ISBN utilizable.
    }
  }

  return null
}

function aLuminancia(data: Uint8ClampedArray, width: number, height: number): Uint8ClampedArray {
  // Canvas entrega RGBA (4 bytes por píxel); RGBLuminanceSource espera un valor por píxel.
  if (data.length === width * height) return data
  const luminancias = new Uint8ClampedArray(width * height)
  for (let i = 0, p = 0; i < luminancias.length; i += 1, p += 4) {
    luminancias[i] = (data[p] * 299 + data[p + 1] * 587 + data[p + 2] * 114 + 500) / 1000
  }
  return luminancias
}

export function errorDeCamara(error: unknown): string {
  const nombre = error && typeof error === "object" && "name" in error ? error.name : null
  switch (nombre) {
    case "NotAllowedError":
    case "SecurityError":
      return "Permite el acceso a la cámara en los ajustes del sitio y vuelve a intentarlo."
    case "NotFoundError":
    case "OverconstrainedError":
      return "No encontramos una cámara disponible. Puedes escribir el ISBN a mano."
    case "NotReadableError":
    case "AbortError":
      return "La cámara está ocupada. Cierra otras aplicaciones que la usen y vuelve a intentarlo."
    default:
      return "No pudimos iniciar el escáner. Vuelve a intentarlo o escribe el ISBN a mano."
  }
}
