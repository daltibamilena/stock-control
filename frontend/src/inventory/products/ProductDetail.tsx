import { useEffect, useState } from 'react'
import { type Product, productsApi } from './api'
import { EditPurchaseForm } from '../purchases/EditPurchaseForm'
import { PurchasesTable } from '../purchases/PurchasesTable'
import { RecordPurchaseForm } from '../purchases/RecordPurchaseForm'
import { type Purchase, purchasesApi } from '../purchases/api'
import { RecordStockExitForm } from '../stock-exits/RecordStockExitForm'
import { formatDate, formatMoney } from '../../shared/format'
import { errorMessage } from '../../shared/http'

/** One Product: its stock, its Purchases, and recording a new Purchase. */
export function ProductDetail({ productId, onBack }: { productId: string; onBack: () => void }) {
  const [product, setProduct] = useState<Product | null>(null)
  const [purchases, setPurchases] = useState<Purchase[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<Purchase | null>(null)

  const reload = () =>
    Promise.all([productsApi.get(productId), purchasesApi.listForProduct(productId)]).then(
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
                  await purchasesApi.delete(p.id)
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
