import { useEffect, useState, type FormEvent } from 'react'
import { formatDate, formatMoney, today } from '../../shared/format'
import { errorMessage } from '../../shared/http'
import { productsApi, type Product } from '../products/api'
import { purchasesApi, type Purchase } from '../purchases/api'
import { salesApi } from './api'

/**
 * Records a Sale of one Product from one Purchase the Reseller picks
 * (ADR 0001). The Sale Price starts at the Product's Suggested Price.
 */
export function RecordSaleForm({ onRecorded }: { onRecorded: () => void }) {
  const [products, setProducts] = useState<Product[]>([])
  const [productId, setProductId] = useState('')
  const [purchases, setPurchases] = useState<Purchase[]>([])
  const [purchaseId, setPurchaseId] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [salePrice, setSalePrice] = useState('')
  const [soldOn, setSoldOn] = useState(today())
  const [error, setError] = useState<string | null>(null)

  const loadProducts = () =>
    productsApi.list().then((all) => setProducts(all.filter((p) => p.onHand > 0)), (err) => setError(errorMessage(err)))
  useEffect(() => void loadProducts(), [])

  function chooseProduct(id: string) {
    setProductId(id)
    setPurchaseId('')
    setPurchases([])
    const product = products.find((p) => p.id === id)
    setSalePrice(product?.suggestedPrice?.replace('.', ',') ?? '')
    if (!id) return
    purchasesApi.listForProduct(id).then((all) => {
      const available = all.filter((p) => p.onHand > 0)
      setPurchases(available)
      if (available.length === 1) setPurchaseId(available[0].id)
    }, (err) => setError(errorMessage(err)))
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    const price = salePrice.trim().replace(',', '.')
    const purchase = purchases.find((p) => p.id === purchaseId)
    if (purchase && Number(price) < Number(purchase.unitCost)) {
      const ok = confirm(`This is below what you paid (${formatMoney(purchase.unitCost)} each). Record the Sale anyway?`)
      if (!ok) return
    }
    try {
      await salesApi.record({
        soldOn,
        lines: [{ productId, salePrice: price, parts: [{ purchaseId, quantity: Number(quantity) }] }],
      })
      setProductId('')
      setPurchaseId('')
      setPurchases([])
      setQuantity('1')
      setSalePrice('')
      onRecorded()
      void loadProducts()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const purchase = purchases.find((p) => p.id === purchaseId)
  return (
    <form className="panel" onSubmit={onSubmit}>
      <h3>Record a Sale</h3>
      {products.length === 0 ? (
        <p className="hint">No Product has units On Hand to sell.</p>
      ) : (
        <div className="row">
          <label>
            Product
            <select required value={productId} onChange={(e) => chooseProduct(e.target.value)}>
              <option value="">Choose…</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.onHand} On Hand
                </option>
              ))}
            </select>
          </label>
          <label>
            From Purchase
            <select required value={purchaseId} onChange={(e) => setPurchaseId(e.target.value)} disabled={!productId}>
              <option value="">Choose…</option>
              {purchases.map((p) => (
                <option key={p.id} value={p.id}>
                  {formatDate(p.purchasedOn)} · {formatMoney(p.unitCost)} each · {p.onHand} On Hand
                </option>
              ))}
            </select>
          </label>
          <label>
            Quantity
            <input
              type="number"
              min={1}
              max={purchase?.onHand}
              step={1}
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </label>
          <label>
            Sale Price (R$)
            <input inputMode="decimal" required placeholder="0,00" value={salePrice} onChange={(e) => setSalePrice(e.target.value)} />
          </label>
          <label>
            Date
            <input type="date" required value={soldOn} onChange={(e) => setSoldOn(e.target.value)} />
          </label>
          <button type="submit">Record</button>
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  )
}
