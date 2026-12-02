"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Aviso } from "@/components/notificacion/avisos"
import { usePanelQuery } from "@/lib/panel-client"

type Kpis = {
  dias: number
  metas: { usoEscaner: number; tiempoPublicacionSegundos: number; lecturaCorrecta: number; satisfaccion: number; disponibilidad: number }
  escaner: { publicaciones: number; publicacionesEscaneadas: number; publicacionesConDatoEscaner: number; porcentajePublicaciones: number | null; lecturas: number; lecturasCorrectas: number; porcentajeLecturaCorrecta: number | null }
  publicacion: { total: number; duracionPromedioSegundos: number | null }
  satisfaccion: { total: number; favorables: number; promedioEstrellas: number | null; porcentaje: number | null }
  disponibilidad: { porcentaje: number | null; medicion: "sin_medicion" }
}

function porcentaje(valor: number | null) {
  return valor === null ? "Sin datos" : `${valor}%`
}

function duracion(segundos: number | null) {
  if (segundos === null) return "Sin datos"
  if (segundos < 60) return `${segundos} s`
  return `${Math.floor(segundos / 60)} min ${segundos % 60} s`
}

function Indicador({ titulo, valor, meta, detalle }: { titulo: string; valor: string; meta: string; detalle: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription>{titulo}</CardDescription>
        <CardTitle className="text-2xl">{valor}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-xs text-muted-foreground">Meta: {meta}</p>
        <p className="mt-1 text-xs text-muted-foreground">{detalle}</p>
      </CardContent>
    </Card>
  )
}

export function ProductKpisView() {
  const { data, cargando, error } = usePanelQuery<Kpis>("/api/panel/kpis?dias=30")
  return (
    <main className="flex-1 space-y-6 p-4 md:p-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Indicadores de producto</h1>
        <p className="text-sm text-muted-foreground">Últimos 30 días. La medición comienza al instrumentar esta versión.</p>
      </header>
      {error && <Aviso tono="falla" titulo="No se pudieron cargar los indicadores">{error}</Aviso>}
      {cargando && !data && <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-36 rounded-xl" />)}</div>}
      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Indicador titulo="Publicaciones con escáner" valor={porcentaje(data.escaner.porcentajePublicaciones)} meta={`≥${data.metas.usoEscaner}%`} detalle={`${data.escaner.publicacionesEscaneadas} de ${data.escaner.publicacionesConDatoEscaner} publicaciones con dato registrado (${data.escaner.publicaciones} en el período)`} />
            <Indicador titulo="Tiempo promedio para publicar" valor={duracion(data.publicacion.duracionPromedioSegundos)} meta={`≤${data.metas.tiempoPublicacionSegundos} s`} detalle={`${data.publicacion.total} publicaciones en el período; duración disponible solo en las nuevas mediciones`} />
            <Indicador titulo="Lecturas ISBN correctas" valor={porcentaje(data.escaner.porcentajeLecturaCorrecta)} meta={`≥${data.metas.lecturaCorrecta}%`} detalle={`${data.escaner.lecturasCorrectas} de ${data.escaner.lecturas} ISBN decodificados válidos`} />
            <Indicador titulo="Satisfacción (4–5 estrellas)" valor={porcentaje(data.satisfaccion.porcentaje)} meta={`≥${data.metas.satisfaccion}%`} detalle={`${data.satisfaccion.favorables} de ${data.satisfaccion.total} reseñas visibles verificadas${data.satisfaccion.promedioEstrellas === null ? "" : ` · ${data.satisfaccion.promedioEstrellas}/5 promedio`}`} />
            <Indicador titulo="Disponibilidad" valor="Sin medición" meta={`≥${data.metas.disponibilidad}%`} detalle="No hay monitoreo externo de disponibilidad en el entorno local." />
          </div>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Cómo leer estos datos</CardTitle>
              <CardDescription>Los conteos históricos sin instrumentación no se estiman ni se reconstruyen.</CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              La satisfacción considera reseñas verificadas visibles de 4 o 5 estrellas. En el porcentaje de escáner solo entran publicaciones cuya forma de ingreso se registró; las publicaciones del seed y los registros históricos aparecen como “sin dato”, no como publicaciones sin escáner. Las lecturas fallidas se contabilizan para calcular la tasa de lectura correcta.
            </CardContent>
          </Card>
        </>
      )}
    </main>
  )
}
