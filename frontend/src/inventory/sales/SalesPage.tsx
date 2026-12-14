import { useEffect, useState } from 'react'
import { customersApi, type Customer } from '../customers/api'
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
  const [customers, setCustomers] = useState<Customer[]>([])
  const [customerId, setCustomerId] = useState('')

  const reload = () => salesApi.list(customerId || undefined).then(setSales, (err) => setError(errorMessage(err)))
  // eslint-disable-next-line react-hooks/exhaustive-deps -- reload when the filter changes
  useEffect(() => void reload(), [customerId])
  // Disabled Customers too: their past Sales still count.
  const loadCustomers = () => customersApi.list(true).then(setCustomers, (err) => setError(errorMessage(err)))
  useEffect(() => void loadCustomers(), [])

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
      <RecordSaleForm
        onRecorded={() => {
          void reload()
          void loadCustomers()
        }}
      />
      <label className="inline">
        Customer
        <select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
          <option value="">All</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
              {c.phone ? ` · ${c.phone}` : ''}
            </option>
          ))}
        </select>
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      {sales && sales.length === 0 && <p className="empty">{customerId ? 'No Sales to this Customer.' : 'No Sales yet.'}</p>}
      {sales && sales.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Customer</th>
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
                <td>{s.customer?.name ?? <small>No Customer</small>}</td>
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
