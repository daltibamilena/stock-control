import { useEffect, useState } from 'react'
import { PurchasesTable } from './PurchasesTable'
import { type Purchase, purchasesApi } from './api'
import { errorMessage } from '../../shared/http'

/** All of a Reseller's Purchases, newest first. */
export function PurchasesPage() {
  const [purchases, setPurchases] = useState<Purchase[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    purchasesApi.list().then(setPurchases, (err) => setError(errorMessage(err)))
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
