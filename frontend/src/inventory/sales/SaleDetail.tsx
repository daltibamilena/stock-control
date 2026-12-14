import { useEffect, useState } from 'react'
import { formatDate, formatMoney } from '../../shared/format'
import { errorMessage } from '../../shared/http'
import { salesApi, type Sale } from './api'

/** One Sale: its lines and the Purchases their units came from. */
export function SaleDetail({ saleId, onBack }: { saleId: string; onBack: () => void }) {
  const [sale, setSale] = useState<Sale | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    salesApi.get(saleId).then(setSale, (err) => setError(errorMessage(err)))
  }, [saleId])

  return (
    <section className="stack">
      <button className="link" onClick={onBack}>
        ← Sales
      </button>
      {error && <p className="error" role="alert">{error}</p>}
      {sale && (
        <>
          <h2>
            Sale of {formatDate(sale.soldOn)}
            {sale.customer && <> to {sale.customer.name}</>}
          </h2>
          <div className="stats">
            <div>
              <span>Items</span>
              <strong>{sale.itemCount}</strong>
            </div>
            <div>
              <span>Total</span>
              <strong>{sale.total === null ? 'price missing' : formatMoney(sale.total)}</strong>
            </div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>From Purchase</th>
                <th className="num">Quantity</th>
                <th className="num">Sale Price</th>
              </tr>
            </thead>
            <tbody>
              {sale.lines.flatMap((line) =>
                line.parts.map((part, i) => (
                  <tr key={part.stockExitId}>
                    <td>{i === 0 ? line.product.name : ''}</td>
                    <td>
                      {formatDate(part.purchase.purchasedOn)} · {formatMoney(part.purchase.unitCost)} each
                    </td>
                    <td className="num">{part.quantity}</td>
                    <td className="num">{line.salePrice === null ? <small>price missing</small> : formatMoney(line.salePrice)}</td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </>
      )}
    </section>
  )
}
