import { formatMoney } from '../../shared/format'
import type { Sale } from './api'

/** Quantity × Sale Price in exact cents, as a decimal string; null when the price is missing. */
function lineTotal(quantity: number, salePrice: string | null): string | null {
  if (salePrice === null) return null
  const [whole, cents = '0'] = salePrice.split('.')
  const total = quantity * (Number(whole) * 100 + Number(cents.padEnd(2, '0')))
  return `${Math.floor(total / 100)}.${String(total % 100).padStart(2, '0')}`
}

/** "R$ 1.234,56" with a plain space, so it pastes the same everywhere. */
const money = (amount: string) => formatMoney(amount).replace(/\s/g, ' ')

/**
 * A Sale as a WhatsApp message, one block per Supplier, with WhatsApp's
 * *bold* for Supplier names and the total:
 *
 *   Oi, tudo bem? 😊 Segue o seu pedido:
 *
 *   *Natura* ✨
 *   • 2x Perfume Essencial - R$ 79,80
 *
 *   💰 *Total: R$ 79,80*
 *
 *   Qualquer dúvida pode me chamar, muuuito obrigada 😄
 */
export function whatsappText(sale: Sale): string {
  const bySupplier = new Map<string, string[]>()
  // Within each Supplier, items are grouped by Product Type, then by name.
  const ordered = [...sale.lines].sort(
    (x, y) =>
      x.product.productType.localeCompare(y.product.productType, 'pt-BR') ||
      x.product.name.localeCompare(y.product.name, 'pt-BR'),
  )
  for (const line of ordered) {
    const total = lineTotal(line.quantity, line.salePrice)
    const item = `• ${line.quantity}x ${line.product.productType} ${line.product.name} - ${total === null ? 'preço a confirmar' : money(total)}`
    bySupplier.set(line.product.supplier, [...(bySupplier.get(line.product.supplier) ?? []), item])
  }
  const blocks = [...bySupplier].map(([supplier, items]) => `*${supplier}* ✨\n${items.join('\n')}`)
  // The total comes from the server, summed exactly; with a price missing there is none to show.
  const total = sale.total === null ? '💰 *Total: a confirmar*' : `💰 *Total: ${money(sale.total)}*`
  return ['Oi, tudo bem? 😊 Segue o seu pedido:', ...blocks, total, 'Qualquer dúvida pode me chamar, muuuito obrigada 😄'].join('\n\n')
}
