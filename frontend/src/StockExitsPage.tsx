import { useEffect, useState } from 'react'
import { api, errorMessage, EXIT_REASONS, type ExitReason, type Product, type StockExit, type StockExitFilter } from './api'
import { formatDate, formatMoney } from './format'

/** All of a Reseller's Stock Exits, newest first, filterable. */
export function StockExitsPage() {
  const [exits, setExits] = useState<StockExit[] | null>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [filter, setFilter] = useState<StockExitFilter>({})
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.listProducts().then(setProducts, (err) => setError(errorMessage(err)))
  }, [])
  useEffect(() => {
    api.listStockExits(filter).then(setExits, (err) => setError(errorMessage(err)))
  }, [filter])

  return (
    <section className="stack">
      <h2>Stock Exits</h2>
      <div className="panel row">
        <label>
          Product
          <select value={filter.productId ?? ''} onChange={(e) => setFilter({ ...filter, productId: e.target.value || undefined })}>
            <option value="">All</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Exit Reason
          <select
            value={filter.reason ?? ''}
            onChange={(e) => setFilter({ ...filter, reason: (e.target.value || undefined) as ExitReason | undefined })}
          >
            <option value="">All</option>
            {Object.entries(EXIT_REASONS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          From
          <input type="date" value={filter.from ?? ''} onChange={(e) => setFilter({ ...filter, from: e.target.value || undefined })} />
        </label>
        <label>
          To
          <input type="date" value={filter.to ?? ''} onChange={(e) => setFilter({ ...filter, to: e.target.value || undefined })} />
        </label>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {exits && exits.length === 0 && <p className="empty">No Stock Exits.</p>}
      {exits && exits.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Product</th>
              <th className="num">Quantity</th>
              <th>Exit Reason</th>
              <th>From Purchase</th>
            </tr>
          </thead>
          <tbody>
            {exits.map((e) => (
              <tr key={e.id}>
                <td>{formatDate(e.exitedOn)}</td>
                <td>{e.product.name}</td>
                <td className="num">{e.quantity}</td>
                <td>{EXIT_REASONS[e.reason]}</td>
                <td>
                  {formatDate(e.purchase.purchasedOn)} · {formatMoney(e.purchase.unitCost)} each
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}
