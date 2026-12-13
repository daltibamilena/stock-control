import { useEffect, useState, type FormEvent } from 'react'
import { api, errorMessage, EXIT_REASONS, type ExitReason, type Product, type Purchase } from './api'
import { formatDate, formatMoney, today } from './format'

/** One Product: its stock, its Purchases, and recording a new Purchase. */
export function ProductDetail({ productId, onBack }: { productId: string; onBack: () => void }) {
  const [product, setProduct] = useState<Product | null>(null)
  const [purchases, setPurchases] = useState<Purchase[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<Purchase | null>(null)

  const reload = () =>
    Promise.all([api.getProduct(productId), api.listProductPurchases(productId)]).then(
      ([p, list]) => {
        setProduct(p)
        setPurchases(list)
      },
      (err) => setError(errorMessage(err)),
    )
  // eslint-disable-next-line react-hooks/exhaustive-deps -- reload when the Product changes
  useEffect(() => void reload(), [productId])

  return (
    <section className="stack">
      <button className="link back" onClick={onBack}>
        ← Products
      </button>
      {error && <p className="error" role="alert">{error}</p>}
      {product && (
        <>
          <div>
            <h2>{product.name}</h2>
            <p className="meta">
              {product.supplier.name} · {product.productType.name}
              {product.productCode && ` · Code ${product.productCode}`}
            </p>
          </div>
          <div className="stats">
            <div>
              <span>On Hand</span>
              <strong>{product.onHand}</strong>
            </div>
            <div>
              <span>Suggested Price</span>
              <strong>{formatMoney(product.suggestedPrice)}</strong>
            </div>
          </div>
          {product.disabled ? (
            <p className="hint">This Product is Disabled: it takes no new Purchases, but what is On Hand can still leave.</p>
          ) : (
            <RecordPurchaseForm productId={product.id} onRecorded={reload} />
          )}
          {purchases && <RecordStockExitForm purchases={purchases} onRecorded={reload} />}
          <h3>Purchases</h3>
          {purchases && purchases.length === 0 && <p className="empty">No Purchases yet.</p>}
          {purchases && purchases.length > 0 && (
            <PurchasesTable
              purchases={purchases}
              onEdit={setEditing}
              onDelete={async (p) => {
                if (!confirm(`Delete the Purchase of ${p.quantity} on ${formatDate(p.purchasedOn)}? This can't be undone.`)) return
                setError(null)
                try {
                  await api.deletePurchase(p.id)
                  await reload()
                } catch (err) {
                  setError(errorMessage(err))
                }
              }}
            />
          )}
          {editing && (
            <EditPurchaseForm
              key={editing.id}
              purchase={editing}
              onDone={() => {
                setEditing(null)
                void reload()
              }}
              onCancel={() => setEditing(null)}
            />
          )}
        </>
      )}
    </section>
  )
}

export function PurchasesTable({
  purchases,
  showProduct = false,
  onEdit,
  onDelete,
}: {
  purchases: Purchase[]
  showProduct?: boolean
  /** With these, each row gets Edit and Delete. */
  onEdit?: (purchase: Purchase) => void
  onDelete?: (purchase: Purchase) => void
}) {
  return (
    <table>
      <thead>
        <tr>
          <th>Date</th>
          {showProduct && <th>Product</th>}
          <th className="num">Quantity</th>
          <th className="num">On Hand</th>
          <th className="num">Unit Cost</th>
          <th className="num">Suggested Price</th>
          {onEdit && <th aria-label="Actions" />}
        </tr>
      </thead>
      <tbody>
        {purchases.map((p) => (
          <tr key={p.id}>
            <td>{formatDate(p.purchasedOn)}</td>
            {showProduct && <td>{p.product.name}</td>}
            <td className="num">{p.quantity}</td>
            <td className="num">{p.onHand}</td>
            <td className="num">{formatMoney(p.unitCost)}</td>
            <td className="num">{formatMoney(p.suggestedPrice)}</td>
            {onEdit && onDelete && (
              <td className="actions">
                <button className="link" onClick={() => onEdit(p)}>
                  Edit
                </button>
                {/* Stock has left a Purchase whose On Hand is below its quantity: it can't be deleted. */}
                {p.onHand === p.quantity && (
                  <button className="link danger" onClick={() => onDelete(p)}>
                    Delete
                  </button>
                )}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function RecordPurchaseForm({ productId, onRecorded }: { productId: string; onRecorded: () => void }) {
  const empty = { quantity: '', purchasedOn: today(), unitCost: '', suggestedPrice: '' }
  const [form, setForm] = useState(empty)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    try {
      await api.recordPurchase(productId, {
        quantity: Number(form.quantity),
        purchasedOn: form.purchasedOn,
        // Accept "39,90" as typed in Brazil; the API takes "39.90".
        unitCost: form.unitCost.replace(',', '.'),
        suggestedPrice: form.suggestedPrice.replace(',', '.'),
      })
      setForm(empty)
      onRecorded()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <form className="panel" onSubmit={onSubmit}>
      <h3>Record a Purchase</h3>
      <div className="row">
        <label>
          Quantity
          <input type="number" min={1} step={1} required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
        </label>
        <label>
          Date
          <input type="date" required value={form.purchasedOn} onChange={(e) => setForm({ ...form, purchasedOn: e.target.value })} />
        </label>
        <label>
          Unit Cost (R$)
          <input inputMode="decimal" required placeholder="20,00" value={form.unitCost} onChange={(e) => setForm({ ...form, unitCost: e.target.value })} />
        </label>
        <label>
          Suggested Price (R$)
          <input inputMode="decimal" required placeholder="39,90" value={form.suggestedPrice} onChange={(e) => setForm({ ...form, suggestedPrice: e.target.value })} />
        </label>
        <button type="submit">Record</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  )
}

/**
 * Takes stock out of the Purchases the Reseller picks (ADR 0001). Usually one,
 * but a quantity per Purchase lets one outgoing amount span several; the
 * parts are recorded together, all or none. Only Purchases with units On
 * Hand are offered.
 */
function RecordStockExitForm({ purchases, onRecorded }: { purchases: Purchase[]; onRecorded: () => void }) {
  const available = purchases.filter((p) => p.onHand > 0)
  const [quantities, setQuantities] = useState<Record<string, string>>({})
  const [exitedOn, setExitedOn] = useState(today())
  const [reason, setReason] = useState<ExitReason>('sold')
  const [error, setError] = useState<string | null>(null)

  const parts = available
    .map((p) => ({ purchaseId: p.id, quantity: Number(quantities[p.id] || 0) }))
    .filter((part) => part.quantity > 0)
  const total = parts.reduce((sum, part) => sum + part.quantity, 0)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    try {
      await api.recordSplitStockExit({ exitedOn, reason, parts })
      setQuantities({})
      onRecorded()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  if (available.length === 0) return null
  return (
    <form className="panel" onSubmit={onSubmit}>
      <h3>Record a Stock Exit</h3>
      <p className="hint">Enter how many units leave from each Purchase. Use more than one when a single Purchase isn’t enough.</p>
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
          {available.map((p) => (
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
                  value={quantities[p.id] ?? ''}
                  onChange={(e) => setQuantities({ ...quantities, [p.id]: e.target.value })}
                />
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={3}>Total leaving</td>
            <td className="num">
              <strong>{total}</strong>
            </td>
          </tr>
        </tfoot>
      </table>
      <div className="row">
        <label>
          Date
          <input type="date" required value={exitedOn} onChange={(e) => setExitedOn(e.target.value)} />
        </label>
        <label>
          Exit Reason
          <select value={reason} onChange={(e) => setReason(e.target.value as ExitReason)}>
            {Object.entries(EXIT_REASONS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" disabled={total === 0}>
          Record {total > 0 ? total : ''}
        </button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  )
}

function EditPurchaseForm({ purchase, onDone, onCancel }: { purchase: Purchase; onDone: () => void; onCancel: () => void }) {
  const exited = purchase.quantity - purchase.onHand
  const [form, setForm] = useState({
    quantity: String(purchase.quantity),
    purchasedOn: purchase.purchasedOn,
    unitCost: purchase.unitCost.replace('.', ','),
    suggestedPrice: purchase.suggestedPrice.replace('.', ','),
  })
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    try {
      await api.updatePurchase(purchase.id, {
        quantity: Number(form.quantity),
        purchasedOn: form.purchasedOn,
        unitCost: form.unitCost.replace(',', '.'),
        suggestedPrice: form.suggestedPrice.replace(',', '.'),
      })
      onDone()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <form className="panel" onSubmit={onSubmit}>
      <h3>Edit the Purchase of {formatDate(purchase.purchasedOn)}</h3>
      <div className="row">
        <label>
          Quantity {exited > 0 && <small>(at least {exited}: already left)</small>}
          <input
            type="number"
            min={Math.max(1, exited)}
            step={1}
            required
            value={form.quantity}
            onChange={(e) => setForm({ ...form, quantity: e.target.value })}
          />
        </label>
        <label>
          Date
          <input type="date" required value={form.purchasedOn} onChange={(e) => setForm({ ...form, purchasedOn: e.target.value })} />
        </label>
        <label>
          Unit Cost (R$)
          <input inputMode="decimal" required value={form.unitCost} onChange={(e) => setForm({ ...form, unitCost: e.target.value })} />
        </label>
        <label>
          Suggested Price (R$)
          <input inputMode="decimal" required value={form.suggestedPrice} onChange={(e) => setForm({ ...form, suggestedPrice: e.target.value })} />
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
