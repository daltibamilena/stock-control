import { request, type Money } from '../../shared/http'

/** One Product within a Sale, at one Sale Price per unit. */
export interface SaleLine {
  id: string
  product: { id: string; name: string; supplier: string; productType: string }
  /** Per unit; null means "price missing". */
  salePrice: Money | null
  quantity: number
  /** Where its units came from: one Stock Exit per Purchase. */
  parts: { stockExitId: string; purchase: { id: string; purchasedOn: string; unitCost: Money }; quantity: number }[]
}

export interface Sale {
  id: string
  soldOn: string
  customer: { id: string; name: string } | null
  lines: SaleLine[]
  itemCount: number
  /** Null when a line's price is missing. */
  total: Money | null
}

export interface NewSale {
  soldOn: string
  customerId?: string | null
  lines: { productId: string; salePrice: Money; parts: { purchaseId: string; quantity: number }[] }[]
}

export const salesApi = {
  list: (customerId?: string) => request<Sale[]>('GET', customerId ? `/sales?customerId=${customerId}` : '/sales'),
  get: (id: string) => request<Sale>('GET', `/sales/${id}`),
  record: (input: NewSale) => request<Sale>('POST', '/sales', input),
  update: (id: string, input: NewSale) => request<Sale>('PUT', `/sales/${id}`, input),
  delete: (id: string) => request<void>('DELETE', `/sales/${id}`),
}
