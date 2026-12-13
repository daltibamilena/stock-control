import { useEffect, useState } from 'react'
import { api, errorMessage, type Purchase } from './api'
import { PurchasesTable } from './ProductDetail'

/** All of a Reseller's Purchases, newest first. */
export function PurchasesPage() {
  const [purchases, setPurchases] = useState<Purchase[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.listPurchases().then(setPurchases, (err) => setError(errorMessage(err)))
  }, [])

  return (
    <section className="stack">
      <h2>Purchases</h2>
      {error && <p className="error" role="alert">{error}</p>}
      {purchases && purchases.length === 0 && <p className="empty">No Purchases yet. Record one from a Product’s page.</p>}
      {purchases && purchases.length > 0 && <PurchasesTable purchases={purchases} showProduct />}
    </section>
  )
}
