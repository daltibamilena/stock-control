import { request, type Money } from '../../shared/http'

export const EXIT_REASONS = {
  sold: 'Sold',
  personal_use_or_gift: 'Personal use or gift',
  damaged_or_lost: 'Damaged or lost',
  returned_to_supplier: 'Returned to Supplier',
} as const
export type ExitReason = keyof typeof EXIT_REASONS

/** Sold is set only by a Sale (ADR 0002), so a Stock Exit on its own picks from the rest. */
export const STANDALONE_EXIT_REASONS = Object.fromEntries(
  Object.entries(EXIT_REASONS).filter(([reason]) => reason !== 'sold'),
) as Record<Exclude<ExitReason, 'sold'>, string>

export interface StockExit {
  id: string
  product: { id: string; name: string }
  purchase: { id: string; purchasedOn: string; unitCost: Money }
  quantity: number
  exitedOn: string
  reason: ExitReason
  /** The Sale it belongs to; such an exit changes only through its Sale. */
  sale: { id: string } | null
}

export interface NewStockExit {
  purchaseId: string
  quantity: number
  exitedOn: string
  reason: ExitReason
  /** The Sale it belongs to; such an exit changes only through its Sale. */
  sale: { id: string } | null
}

export interface StockExitFilter {
  productId?: string
  reason?: ExitReason
  from?: string
  to?: string
}

export const stockExitsApi = {
  list: (filter: StockExitFilter = {}) => {
    const query = new URLSearchParams(Object.entries(filter).filter(([, v]) => v) as [string, string][])
    return request<StockExit[]>('GET', `/stock-exits${query.size ? `?${query}` : ''}`)
  },
  record: (input: NewStockExit) => request<StockExit>('POST', '/stock-exits', input),
  /** One Stock Exit per part, all recorded or none. */
  recordSplit: (input: { exitedOn: string; reason: ExitReason; parts: { purchaseId: string; quantity: number }[] }) =>
    request<StockExit[]>('POST', '/stock-exits/split', input),
  update: (id: string, changes: Partial<Omit<NewStockExit, 'purchaseId'>>) =>
    request<StockExit>('PATCH', `/stock-exits/${id}`, changes),
  delete: (id: string) => request<void>('DELETE', `/stock-exits/${id}`),
}
