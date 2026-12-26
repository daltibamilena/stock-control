import { formatMoney } from '../../shared/format'
import type { Sale } from './api'

/** Quantity × Sale Price in exact cents, as a decimal string; null when the price is missing. */
function lineTotal(quantity: number, salePrice: string | null): string | null {
  if (salePrice === null) return null
  const [whole, cents = '0'] = salePrice.split('.')
  const total = quantity * (Number(whole) * 100 + Number(cents.padEnd(2, '0')))
  return `${Math.floor(total / 100)}.${String(total % 100).padStart(2, '0')}`
}

/**
 * A Sale as text to send on Instagram, one block per Supplier:
 *
 *   Natura
 *
 *   2 - Perfume Essencial - R$ 79,80
 */
export function instagramText(sale: Sale): string {
  const bySupplier = new Map<string, string[]>()
  for (const line of sale.lines) {
    const total = lineTotal(line.quantity, line.salePrice)
    const text = `${line.quantity} - ${line.product.productType} ${line.product.name} - ${total === null ? 'price missing' : formatMoney(total)}`
    bySupplier.set(line.product.supplier, [...(bySupplier.get(line.product.supplier) ?? []), text])
  }
  return [...bySupplier].map(([supplier, lines]) => `${supplier}\n\n${lines.join('\n')}`).join('\n\n')
}
