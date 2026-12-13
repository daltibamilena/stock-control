import { useEffect, useState, type FormEvent } from 'react'
import { api, errorMessage, type Product, type Purchase } from './api'
import { formatDate, formatMoney, today } from './format'

/** One Product: its stock, its Purchases, and recording a new Purchase. */
export function ProductDetail({ productId, onBack }: { productId: string; onBack: () => void }) {
  const [product, setProduct] = useState<Product | null>(null)
  const [purchases, setPurchases] = useState<Purchase[] | null>(null)
  const [error, setError] = useState<string | null>(null)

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
          <RecordPurchaseForm productId={product.id} onRecorded={reload} />
          <h3>Purchases</h3>
          {purchases && purchases.length === 0 && <p className="empty">No Purchases yet.</p>}
          {purchases && purchases.length > 0 && <PurchasesTable purchases={purchases} />}
        </>
      )}
    </section>
  )
}

export function PurchasesTable({ purchases, showProduct = false }: { purchases: Purchase[]; showProduct?: boolean }) {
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
