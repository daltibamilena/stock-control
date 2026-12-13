import { request, type Money } from '../../shared/http'

export interface Product {
  id: string
  name: string
  productCode: string | null
  supplier: { id: string; name: string }
  productType: { id: string; name: string }
  disabled: boolean
  onHand: number
  /** What the units still held cost: On Hand × Unit Cost over its Purchases. */
  heldCost: string
  /** From the latest Purchase; null before the first. */
  suggestedPrice: Money | null
}

export interface NewProduct {
  name: string
  productCode: string | null
  supplierId: string
  productTypeId: string
}

/** A Product's Supplier never changes, so it isn't here. */
export type ProductChanges = Partial<Pick<NewProduct, 'name' | 'productCode' | 'productTypeId'>>

export interface ProductFilter {
  search?: string
  supplierId?: string
  productTypeId?: string
  includeDisabled?: boolean
}

export interface StockOverview {
  products: Product[]
  totals: { onHand: number; heldCost: string }
}

export const productsApi = {
  /** The filtered Products plus their totals. */
  overview: (filter: ProductFilter) => {
    const params = new URLSearchParams(
      Object.entries(filter)
        .filter(([, v]) => v !== undefined && v !== '' && v !== false)
        .map(([k, v]) => [k, String(v)]),
    )
    return request<StockOverview>('GET', `/products/overview?${params}`)
  },
  list: (includeDisabled = false) =>
    request<Product[]>('GET', includeDisabled ? '/products?includeDisabled=true' : '/products'),
  get: (id: string) => request<Product>('GET', `/products/${id}`),
  create: (input: NewProduct) => request<Product>('POST', '/products', input),
  update: (id: string, changes: ProductChanges) => request<Product>('PATCH', `/products/${id}`, changes),
  disable: (id: string) => request<Product>('POST', `/products/${id}/disable`),
  enable: (id: string) => request<Product>('POST', `/products/${id}/enable`),
  delete: (id: string) => request<void>('DELETE', `/products/${id}`),
}
