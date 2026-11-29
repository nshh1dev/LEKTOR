import { fail, ok } from "@/lib/api"
import { requireSession } from "@/lib/auth"
import { reputacionDeVendedor, reviewsEscritas, reviewsRecibidas, serializarReviews } from "@/lib/reviews"

/** Lo que la persona escribió, lo que recibió y su promedio, para su perfil. */
export async function GET() {
  try {
    const user = await requireSession()
    const [escritas, recibidas, reputacion] = await Promise.all([
      reviewsEscritas(user.id),
      reviewsRecibidas(user.id),
      reputacionDeVendedor(user.id),
    ])
    return ok({
      escritas: serializarReviews(escritas),
      recibidas: serializarReviews(recibidas),
      reputacion,
    })
  } catch (error) {
    return fail(error)
  }
}