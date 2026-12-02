import { ProductKpisView } from "@/components/panel/product-kpis-view"
import { adminPageUser } from "@/lib/panel"

export default async function IndicadoresPage() {
  await adminPageUser()
  return <ProductKpisView />
}
