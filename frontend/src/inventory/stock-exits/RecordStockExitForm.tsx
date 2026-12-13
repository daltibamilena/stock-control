import { useState, type FormEvent } from 'react'
import type { Purchase } from '../purchases/api'
import { STANDALONE_EXIT_REASONS, type ExitReason, stockExitsApi } from './api'
import { formatDate, formatMoney, today } from '../../shared/format'
import { errorMessage } from '../../shared/http'
/**
 * Takes stock out of the Purchases the Reseller picks (ADR 0001). Usually one,
 * but a quantity per Purchase lets one outgoing amount span several; the
 * parts are recorded together, all or none. Only Purchases with units On
 * Hand are offered.
 */
export function RecordStockExitForm({ purchases, onRecorded }: { purchases: Purchase[]; onRecorded: () => void }) {
  const available = purchases.filter((p) => p.onHand > 0)
  const [quantities, setQuantities] = useState<Record<string, string>>({})
  const [exitedOn, setExitedOn] = useState(today())
  const [reason, setReason] = useState<ExitReason>('personal_use_or_gift')
  const [error, setError] = useState<string | null>(null)

  const parts = available
    .map((p) => ({ purchaseId: p.id, quantity: Number(quantities[p.id] || 0) }))
    .filter((part) => part.quantity > 0)
  const total = parts.reduce((sum, part) => sum + part.quantity, 0)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    try {
      await stockExitsApi.recordSplit({ exitedOn, reason, parts })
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
            {Object.entries(STANDALONE_EXIT_REASONS).map(([value, label]) => (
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
