import { useEffect, useState } from 'react'
import { formatDate, formatMoney } from '../../shared/format'
import { errorMessage } from '../../shared/http'
import { salesApi, type Sale } from './api'
import { instagramText } from './instagram'
import { SaleForm } from './SaleForm'

/** One Sale: its lines and the Purchases their units came from. */
export function SaleDetail({ saleId, onBack }: { saleId: string; onBack: () => void }) {
  const [sale, setSale] = useState<Sale | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [copied, setCopied] = useState(false)

  const load = () => salesApi.get(saleId).then(setSale, (err) => setError(errorMessage(err)))
  // eslint-disable-next-line react-hooks/exhaustive-deps -- reload when the Sale changes
  useEffect(() => void load(), [saleId])

  async function onDelete() {
    if (!confirm('Delete this Sale? Its units go back On Hand.')) return
    try {
      await salesApi.delete(saleId)
      onBack()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function copyText(text: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setError('Could not copy; select the text and copy it instead.')
    }
  }

  if (sale && editing) {
    return (
      <section className="stack">
        <SaleForm
          sale={sale}
          onSaved={() => {
            setEditing(false)
            void load()
          }}
          onCancel={() => setEditing(false)}
        />
      </section>
    )
  }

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
          <div className="row">
            <button className="secondary" onClick={() => setEditing(true)}>
              Edit
            </button>
            <button className="link danger" onClick={() => void onDelete()}>
              Delete
            </button>
          </div>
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
          <div className="panel">
            <h3>Text for Instagram</h3>
            <textarea readOnly rows={sale.lines.length + 3} value={instagramText(sale)} onFocus={(e) => e.target.select()} />
            <div className="row">
              <button type="button" className="secondary" onClick={() => void copyText(instagramText(sale))}>
                {copied ? 'Copied!' : 'Copy text'}
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  )
}
