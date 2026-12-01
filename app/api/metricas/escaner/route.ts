import { db } from "@/db"
import { isbnScanEvents } from "@/db/schema"
import { requireSession } from "@/lib/auth"
import { fail, ok } from "@/lib/api"
import { eventoEscanerSchema } from "@/lib/catalog"

export async function POST(request: Request) {
  try {
    await requireSession()
    const { correcta } = eventoEscanerSchema.parse(await request.json())
    await db.insert(isbnScanEvents).values({ correcta })
    return ok({ registrado: true })
  } catch (error) {
    return fail(error)
  }
}
