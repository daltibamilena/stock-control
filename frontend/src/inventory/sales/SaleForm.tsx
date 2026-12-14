import { useEffect, useState, type FormEvent } from 'react'
import { formatDate, formatMoney, today } from '../../shared/format'
import { errorMessage } from '../../shared/http'
import { customersApi, type Customer } from '../customers/api'
import { productsApi, type Product } from '../products/api'
import { purchasesApi, type Purchase } from '../purchases/api'
import { salesApi, type Sale } from './api'

/** A line being filled in: one Product, its price, and how many units leave from each Purchase. */
interface DraftLine {
  key: number
  productId: string
  salePrice: string
  purchases: Purchase[]
  quantities: Record<string, string>
}

let nextKey = 1
const emptyLine = (): DraftLine => ({ key: nextKey++, productId: '', salePrice: '', purchases: [], quantities: {} })

/** "39,90" or "39.90" as whole cents, so running totals stay exact; null if not a valid amount. */
function toCents(amount: string): number | null {
  const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(amount.trim())
  return match ? Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0')) : null
}
const centsToMoney = (cents: number) => `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`

const unitsOf = (line: DraftLine) => Object.values(line.quantities).reduce((sum, q) => sum + (Number(q) || 0), 0)

/** Units this Sale already holds, by Purchase and by Product: they count as On Hand while editing it. */
function heldBy(sale?: Sale) {
  const byPurchase = new Map<string, number>()
  const byProduct = new Map<string, number>()
  for (const line of sale?.lines ?? []) {
    byProduct.set(line.product.id, line.quantity)
    for (const part of line.parts) byPurchase.set(part.purchase.id, part.quantity)
  }
  return { byPurchase, byProduct }
}

/**
 * Records a Sale, or with `sale` corrects it as a whole: one line per Product, each taking units from the Purchases
 * the Reseller picks (ADR 0001), at one Sale Price per unit that starts at
 * the Product's Suggested Price. Saved all or nothing.
 */
export function SaleForm({ sale, onSaved, onCancel }: { sale?: Sale; onSaved: () => void; onCancel?: () => void }) {
  const [held] = useState(() => heldBy(sale))
  const [products, setProducts] = useState<Product[]>([])
  const [lines, setLines] = useState<DraftLine[]>(() =>
    sale
      ? sale.lines.map((l) => ({
          key: nextKey++,
          productId: l.product.id,
          salePrice: l.salePrice?.replace('.', ',') ?? '',
          purchases: [],
          quantities: Object.fromEntries(l.parts.map((p) => [p.purchase.id, String(p.quantity)])),
        }))
      : [emptyLine()],
  )
  const [soldOn, setSoldOn] = useState(sale?.soldOn ?? today())
  const [customers, setCustomers] = useState<Customer[]>([])
  const [customerId, setCustomerId] = useState(sale?.customer?.id ?? '')
  const [newCustomerName, setNewCustomerName] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const update = (key: number, change: Partial<DraftLine>) =>
    setLines((all) => all.map((l) => (l.key === key ? { ...l, ...change } : l)))
  const loadProducts = () =>
    productsApi.list().then(
      (all) =>
        setProducts(
          all
            .map((p) => ({ ...p, onHand: p.onHand + (held.byProduct.get(p.id) ?? 0) }))
            .filter((p) => p.onHand > 0),
        ),
      (err) => setError(errorMessage(err)),
    )
  const loadPurchases = (key: number, productId: string) =>
    purchasesApi.listForProduct(productId).then(
      (all) =>
        update(key, {
          purchases: all
            .map((p) => ({ ...p, onHand: p.onHand + (held.byPurchase.get(p.id) ?? 0) }))
            .filter((p) => p.onHand > 0),
        }),
      (err) => setError(errorMessage(err)),
    )
  useEffect(() => {
    void loadProducts()
    for (const line of lines) if (line.productId) void loadPurchases(line.key, line.productId)
    // Only active Customers can be chosen, plus the one already on this Sale.
    customersApi.list().then(
      (all) =>
        setCustomers(
          sale?.customer && !all.some((c) => c.id === sale.customer!.id)
            ? [...all, { ...sale.customer, phone: null, notes: null, disabled: true } as Customer]
            : all,
        ),
      (err) => setError(errorMessage(err)),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on open
  }, [])

  /** Creates a Customer by name without leaving the Sale; phone and notes can be added later. */
  async function createCustomer() {
    const name = newCustomerName?.trim()
    if (!name) return
    setError(null)
    try {
      const created = await customersApi.create({ name })
      setCustomers((all) => [...all, created].sort((a, b) => a.name.localeCompare(b.name)))
      setCustomerId(created.id)
      setNewCustomerName(null)
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  function chooseProduct(key: number, productId: string) {
    const product = products.find((p) => p.id === productId)
    update(key, { productId, salePrice: product?.suggestedPrice?.replace('.', ',') ?? '', purchases: [], quantities: {} })
    if (productId) void loadPurchases(key, productId)
  }

  const chosen = lines.filter((l) => l.productId)
  const totalUnits = chosen.reduce((sum, l) => sum + unitsOf(l), 0)
  const totalCents = chosen.every((l) => toCents(l.salePrice) !== null)
    ? chosen.reduce((sum, l) => sum + unitsOf(l) * toCents(l.salePrice)!, 0)
    : null

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    if (chosen.length === 0 || chosen.some((l) => unitsOf(l) === 0)) {
      setError('Each Product needs at least one unit from a Purchase.')
      return
    }
    const belowCost = chosen.filter((l) =>
      l.purchases.some((p) => Number(l.quantities[p.id]) > 0 && toCents(l.salePrice)! < toCents(p.unitCost)!),
    )
    if (belowCost.length > 0) {
      const names = belowCost.map((l) => products.find((p) => p.id === l.productId)?.name).join(', ')
      if (!confirm(`The Sale Price is below what you paid for: ${names}. Save the Sale anyway?`)) return
    }
    try {
      const input = {
        soldOn,
        customerId: customerId || null,
        lines: chosen.map((l) => ({
          productId: l.productId,
          salePrice: centsToMoney(toCents(l.salePrice)!),
          parts: l.purchases
            .filter((p) => Number(l.quantities[p.id]) > 0)
            .map((p) => ({ purchaseId: p.id, quantity: Number(l.quantities[p.id]) })),
        })),
      }
      if (sale) {
        await salesApi.update(sale.id, input)
        onSaved()
        return
      }
      await salesApi.record(input)
      setLines([emptyLine()])
      setCustomerId('')
      onSaved()
      void loadProducts()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <form className="panel" onSubmit={onSubmit}>
      <h3>{sale ? 'Edit Sale' : 'Record a Sale'}</h3>
      {products.length === 0 ? (
        <p className="hint">No Product has units On Hand to sell.</p>
      ) : (
        <>
          {lines.map((line, index) => {
            const taken = new Set(lines.filter((l) => l.key !== line.key).map((l) => l.productId))
            return (
              <div key={line.key} className="sale-line">
                <div className="row">
                  <label>
                    Product
                    <select required value={line.productId} onChange={(e) => chooseProduct(line.key, e.target.value)}>
                      <option value="">Choose…</option>
                      {products
                        .filter((p) => !taken.has(p.id))
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} · {p.onHand} On Hand
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    Sale Price per unit (R$)
                    <input
                      inputMode="decimal"
                      required
                      placeholder="0,00"
                      value={line.salePrice}
                      onChange={(e) => update(line.key, { salePrice: e.target.value })}
                    />
                  </label>
                  {lines.length > 1 && (
                    <button type="button" className="link danger" onClick={() => setLines(lines.filter((l) => l.key !== line.key))}>
                      Remove line {index + 1}
                    </button>
                  )}
                </div>
                {line.purchases.length > 0 && (
                  <table className="compact">
                    <thead>
                      <tr>
                        <th>Purchase</th>
                        <th className="num">Unit Cost</th>
                        <th className="num">On Hand</th>
                        <th className="num">Taking</th>
                      </tr>
                    </thead>
                    <tbody>
                      {line.purchases.map((p) => (
                        <tr key={p.id}>
                          <td>{formatDate(p.purchasedOn)}</td>
                          <td className="num">{formatMoney(p.unitCost)}</td>
                          <td className="num">{p.onHand}</td>
                          <td className="num">
                            <input
                              aria-label={`Units from the Purchase of ${formatDate(p.purchasedOn)}`}
                              type="number"
                              min={0}
                              max={p.onHand}
                              step={1}
                              value={line.quantities[p.id] ?? ''}
                              onChange={(e) => update(line.key, { quantities: { ...line.quantities, [p.id]: e.target.value } })}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )
          })}
          <div className="row">
            {chosen.length < products.length && (
              <button type="button" className="secondary" onClick={() => setLines([...lines, emptyLine()])}>
                Add another Product
              </button>
            )}
            <label>
              Customer <small>(optional)</small>
              {newCustomerName === null ? (
                <select
                  value={customerId}
                  onChange={(e) => (e.target.value === 'new' ? setNewCustomerName('') : setCustomerId(e.target.value))}
                >
                  <option value="">No Customer</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                      {c.phone ? ` · ${c.phone}` : ''}
                    </option>
                  ))}
                  <option value="new">+ New Customer…</option>
                </select>
              ) : (
                <span className="inline-create">
                  <input
                    autoFocus
                    placeholder="Name"
                    value={newCustomerName}
                    onChange={(e) => setNewCustomerName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        void createCustomer()
                      }
                    }}
                  />
                  <button type="button" className="secondary" onClick={() => void createCustomer()}>
                    Add
                  </button>
                  <button type="button" className="link" onClick={() => setNewCustomerName(null)}>
                    Cancel
                  </button>
                </span>
              )}
            </label>
            <label>
              Date
              <input type="date" required value={soldOn} onChange={(e) => setSoldOn(e.target.value)} />
            </label>
            <p className="sale-total">
              {totalUnits} {totalUnits === 1 ? 'unit' : 'units'} ·{' '}
              <strong>{totalCents === null ? 'enter the prices' : formatMoney(centsToMoney(totalCents))}</strong>
            </p>
            <button type="submit" disabled={totalUnits === 0}>
              {sale ? 'Save' : 'Record Sale'}
            </button>
            {onCancel && (
              <button type="button" className="link" onClick={onCancel}>
                Cancel
              </button>
            )}
          </div>
        </>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  )
}
