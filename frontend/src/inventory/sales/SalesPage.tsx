import { useEffect, useState } from 'react'
import { formatDate, formatMoney } from '../../shared/format'
import { errorMessage } from '../../shared/http'
import { salesApi, type Sale } from './api'
import { RecordSaleForm } from './RecordSaleForm'
import { SaleDetail } from './SaleDetail'

/** The Reseller's Sales, newest first, with a form to record one. */
export function SalesPage() {
  const [sales, setSales] = useState<Sale[] | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const reload = () => salesApi.list().then(setSales, (err) => setError(errorMessage(err)))
  useEffect(() => void reload(), [])

  if (openId) {
    return (
      <SaleDetail
        saleId={openId}
        onBack={() => {
          setOpenId(null)
          void reload()
        }}
      />
    )
  }

  return (
    <section className="stack">
      <h2>Sales</h2>
      <RecordSaleForm onRecorded={reload} />
      {error && <p className="error" role="alert">{error}</p>}
      {sales && sales.length === 0 && <p className="empty">No Sales yet.</p>}
      {sales && sales.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Products</th>
              <th className="num">Items</th>
              <th className="num">Total</th>
            </tr>
          </thead>
          <tbody>
            {sales.map((s) => (
              <tr key={s.id}>
                <td>
                  <button className="link" onClick={() => setOpenId(s.id)}>
                    {formatDate(s.soldOn)}
                  </button>
                </td>
                <td>{s.lines.map((l) => l.product.name).join(', ')}</td>
                <td className="num">{s.itemCount}</td>
                <td className="num">{s.total === null ? <small>price missing</small> : formatMoney(s.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}
