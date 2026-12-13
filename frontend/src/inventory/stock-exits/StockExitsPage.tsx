import { useEffect, useState, type FormEvent } from 'react'
import { type Product, productsApi } from '../products/api'
import { EXIT_REASONS, STANDALONE_EXIT_REASONS, type ExitReason, type StockExit, type StockExitFilter, stockExitsApi } from './api'
import { formatDate, formatMoney } from '../../shared/format'
import { errorMessage } from '../../shared/http'

/** All of a Reseller's Stock Exits, newest first, filterable. */
export function StockExitsPage() {
  const [exits, setExits] = useState<StockExit[] | null>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [filter, setFilter] = useState<StockExitFilter>({})
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<StockExit | null>(null)

  const reload = () => stockExitsApi.list(filter).then(setExits, (err) => setError(errorMessage(err)))

  async function onDelete(exit: StockExit) {
    if (!confirm(`Delete this Stock Exit of ${exit.quantity}? The units go back On Hand.`)) return
    setError(null)
    try {
      await stockExitsApi.delete(exit.id)
      await reload()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  useEffect(() => {
    productsApi.list().then(setProducts, (err) => setError(errorMessage(err)))
  }, [])
  // eslint-disable-next-line react-hooks/exhaustive-deps -- reload when the filter changes
  useEffect(() => void reload(), [filter])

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
              <th aria-label="Actions" />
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
                <td className="actions">
                  {e.sale ? (
                    // A Sale owns its Stock Exits: they change through the Sale.
                    <small>Part of a Sale</small>
                  ) : e.reason === 'sold' ? (
                    // Sold before Sales existed; these become Sales in a later step.
                    <small>Sold before Sales</small>
                  ) : (
                    <>
                      <button className="link" onClick={() => setEditing(e)}>
                        Edit
                      </button>
                      <button className="link danger" onClick={() => void onDelete(e)}>
                        Delete
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {editing && (
        <EditStockExitForm
          key={editing.id}
          exit={editing}
          onDone={() => {
            setEditing(null)
            void reload()
          }}
          onCancel={() => setEditing(null)}
        />
      )}
    </section>
  )
}

/** The Purchase an exit came from can't change; its quantity, date and Exit Reason can. */
function EditStockExitForm({ exit, onDone, onCancel }: { exit: StockExit; onDone: () => void; onCancel: () => void }) {
  const [form, setForm] = useState({ quantity: String(exit.quantity), exitedOn: exit.exitedOn, reason: exit.reason })
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    try {
      await stockExitsApi.update(exit.id, { ...form, quantity: Number(form.quantity) })
      onDone()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <form className="panel" onSubmit={onSubmit}>
      <h3>
        Edit the Stock Exit of {exit.product.name} on {formatDate(exit.exitedOn)}
      </h3>
      <div className="row">
        <label>
          Quantity
          <input type="number" min={1} step={1} required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
        </label>
        <label>
          Date
          <input type="date" required value={form.exitedOn} onChange={(e) => setForm({ ...form, exitedOn: e.target.value })} />
        </label>
        <label>
          Exit Reason
          <select value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value as ExitReason })}>
            {Object.entries(STANDALONE_EXIT_REASONS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button type="submit">Save</button>
        <button type="button" className="secondary" onClick={onCancel}>
          Cancel
        </button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  )
}
