import { request, type Money } from '../../shared/http'

/** One Product within a Sale, at one Sale Price per unit. */
export interface SaleLine {
  id: string
  product: { id: string; name: string }
  /** Per unit; null means "price missing". */
  salePrice: Money | null
  quantity: number
  /** Where its units came from: one Stock Exit per Purchase. */
  parts: { stockExitId: string; purchase: { id: string; purchasedOn: string; unitCost: Money }; quantity: number }[]
}

export interface Sale {
  id: string
  soldOn: string
  lines: SaleLine[]
  itemCount: number
  /** Null when a line's price is missing. */
  total: Money | null
}

export interface NewSale {
  soldOn: string
  lines: { productId: string; salePrice: Money; parts: { purchaseId: string; quantity: number }[] }[]
}

export const salesApi = {
  list: () => request<Sale[]>('GET', '/sales'),
  get: (id: string) => request<Sale>('GET', `/sales/${id}`),
  record: (input: NewSale) => request<Sale>('POST', '/sales', input),
}
