import { useEffect, useState, type FormEvent } from 'react'
import { errorMessage } from '../../shared/http'
import { customersApi, type Customer, type NewCustomer } from './api'

const EMPTY = { name: '', phone: '', notes: '' }

/** The Reseller's private list of people they sell to. */
export function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[] | null>(null)
  const [showDisabled, setShowDisabled] = useState(false)
  const [editing, setEditing] = useState<Customer | null>(null)
  const [error, setError] = useState<string | null>(null)

  const reload = () => customersApi.list(showDisabled).then(setCustomers, (err) => setError(errorMessage(err)))
  // eslint-disable-next-line react-hooks/exhaustive-deps -- reload when the toggle changes
  useEffect(() => void reload(), [showDisabled])

  async function act(action: () => Promise<unknown>) {
    setError(null)
    try {
      await action()
      await reload()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <section className="stack">
      <h2>Customers</h2>
      <CustomerForm title="New Customer" submitLabel="Create" onSubmit={(input) => customersApi.create(input)} onDone={reload} />
      {error && <p className="error" role="alert">{error}</p>}
      <label className="inline">
        <input type="checkbox" checked={showDisabled} onChange={(e) => setShowDisabled(e.target.checked)} /> Show Disabled
      </label>
      {customers && customers.length === 0 && (
        <p className="empty">{showDisabled ? 'No Customers yet.' : 'No active Customers. Tick Show Disabled to see the rest.'}</p>
      )}
      {customers && customers.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Phone</th>
              <th>Notes</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c.id} className={c.disabled ? 'muted' : undefined}>
                <td>
                  {c.name}
                  {c.disabled && <small> · Disabled</small>}
                </td>
                <td>{c.phone ?? '—'}</td>
                <td>{c.notes ?? '—'}</td>
                <td className="actions">
                  <button className="link" onClick={() => setEditing(c)}>
                    Edit
                  </button>
                  {c.disabled ? (
                    <button className="link" onClick={() => void act(() => customersApi.enable(c.id))}>
                      Enable
                    </button>
                  ) : (
                    <button className="link" onClick={() => void act(() => customersApi.disable(c.id))}>
                      Disable
                    </button>
                  )}
                  <button
                    className="link danger"
                    onClick={() => {
                      if (confirm(`Delete ${c.name}? This can't be undone.`)) void act(() => customersApi.delete(c.id))
                    }}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {editing && (
        <CustomerForm
          key={editing.id}
          title={`Edit ${editing.name}`}
          submitLabel="Save"
          initial={editing}
          onSubmit={(input) => customersApi.update(editing.id, input)}
          onDone={() => {
            setEditing(null)
            void reload()
          }}
          onCancel={() => setEditing(null)}
        />
      )}
    </section>
  )
}

function CustomerForm({
  title,
  submitLabel,
  initial,
  onSubmit,
  onDone,
  onCancel,
}: {
  title: string
  submitLabel: string
  initial?: Customer
  onSubmit: (input: NewCustomer) => Promise<unknown>
  onDone: () => void
  onCancel?: () => void
}) {
  const start = initial ? { name: initial.name, phone: initial.phone ?? '', notes: initial.notes ?? '' } : EMPTY
  const [form, setForm] = useState(start)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    try {
      await onSubmit({ name: form.name, phone: form.phone || null, notes: form.notes || null })
      if (!initial) setForm(EMPTY)
      onDone()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <form className="panel" onSubmit={submit}>
      <h3>{title}</h3>
      <div className="row">
        <label>
          Name
          <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <label>
          Phone <small>(optional)</small>
          <input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </label>
        <label>
          Notes <small>(optional)</small>
          <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </label>
        <button type="submit">{submitLabel}</button>
        {onCancel && (
          <button type="button" className="secondary" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  )
}
