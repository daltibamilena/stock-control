import { useState, type FormEvent } from 'react'
import { purchasesApi } from './api'
import { today } from '../../shared/format'
import { errorMessage } from '../../shared/http'
export function RecordPurchaseForm({ productId, onRecorded }: { productId: string; onRecorded: () => void }) {
  const empty = { quantity: '', purchasedOn: today(), unitCost: '', suggestedPrice: '' }
  const [form, setForm] = useState(empty)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    try {
      await purchasesApi.record(productId, {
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
