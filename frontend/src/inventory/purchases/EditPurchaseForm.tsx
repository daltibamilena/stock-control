import { useState, type FormEvent } from 'react'
import { type Purchase, purchasesApi } from './api'
import { formatDate } from '../../shared/format'
import { errorMessage } from '../../shared/http'
export function EditPurchaseForm({ purchase, onDone, onCancel }: { purchase: Purchase; onDone: () => void; onCancel: () => void }) {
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
      await purchasesApi.update(purchase.id, {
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
