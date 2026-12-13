import { request, type Money } from '../../shared/http'

export interface Purchase {
  id: string
  product: { id: string; name: string }
  quantity: number
  /** YYYY-MM-DD */
  purchasedOn: string
  unitCost: Money
  suggestedPrice: Money
  onHand: number
}

export type NewPurchase = Pick<Purchase, 'quantity' | 'purchasedOn' | 'unitCost' | 'suggestedPrice'>

export const purchasesApi = {
  list: () => request<Purchase[]>('GET', '/purchases'),
  listForProduct: (productId: string) => request<Purchase[]>('GET', `/products/${productId}/purchases`),
  record: (productId: string, input: NewPurchase) => request<Purchase>('POST', `/products/${productId}/purchases`, input),
  update: (id: string, changes: Partial<NewPurchase>) => request<Purchase>('PATCH', `/purchases/${id}`, changes),
  delete: (id: string) => request<void>('DELETE', `/purchases/${id}`),
}
