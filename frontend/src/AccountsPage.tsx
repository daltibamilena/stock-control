import { useEffect, useState, type FormEvent } from 'react'
import { api, ApiError, type Account, type AccountChanges, type Role } from './api'

function errorMessage(err: unknown): string {
  return err instanceof ApiError ? err.message : 'Something went wrong. Try again.'
}

export function AccountsPage({ me }: { me: Account }) {
  const [accounts, setAccounts] = useState<Account[] | null>(null)
  const [editing, setEditing] = useState<Account | null>(null)
  const [error, setError] = useState<string | null>(null)

  const reload = () => api.listAccounts().then(setAccounts, (err) => setError(errorMessage(err)))
  useEffect(() => void reload(), [])

  async function toggleDisabled(account: Account) {
    setError(null)
    try {
      await (account.disabled ? api.enableReseller(account.id) : api.disableReseller(account.id))
      await reload()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <section className="stack">
      <h2>Accounts</h2>
      <CreateAccountForm onCreated={reload} />
      {error && <p className="error" role="alert">{error}</p>}
      {accounts && (
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Status</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {accounts.map((a) => (
              <tr key={a.id} className={a.disabled ? 'muted' : undefined}>
                <td>
                  {a.name}
                  {a.id === me.id && ' (you)'}
                </td>
                <td>{a.email}</td>
                <td>{a.role === 'admin' ? 'Admin' : 'Reseller'}</td>
                <td>{a.disabled ? 'Disabled' : 'Active'}</td>
                <td className="actions">
                  <button className="link" onClick={() => setEditing(a)}>
                    Edit
                  </button>
                  {a.role === 'reseller' && (
                    <button className="link" onClick={() => void toggleDisabled(a)}>
                      {a.disabled ? 'Enable' : 'Disable'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {editing && (
        <EditAccountForm
          account={editing}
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

function CreateAccountForm({ onCreated }: { onCreated: () => void }) {
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'reseller' as Role })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api.createAccount(form)
      setForm({ name: '', email: '', password: '', role: 'reseller' })
      onCreated()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="panel" onSubmit={onSubmit}>
      <h3>New account</h3>
      <div className="row">
        <label>
          Name
          <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <label>
          Email
          <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </label>
        <label>
          Password
          <input
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
        </label>
        <label>
          Role
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
            <option value="reseller">Reseller</option>
            <option value="admin">Admin</option>
          </select>
        </label>
        <button type="submit" disabled={busy}>
          Create
        </button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  )
}

function EditAccountForm({ account, onDone, onCancel }: { account: Account; onDone: () => void; onCancel: () => void }) {
  const [name, setName] = useState(account.name)
  const [email, setEmail] = useState(account.email)
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    const changes: AccountChanges = { name, email }
    if (password) changes.password = password
    try {
      await api.updateAccount(account.id, changes)
      onDone()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <form className="panel" onSubmit={onSubmit}>
      <h3>Edit {account.name}</h3>
      <div className="row">
        <label>
          Name
          <input required value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Email
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          New password <small>(leave empty to keep)</small>
          <input
            type="password"
            autoComplete="new-password"
            minLength={12}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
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
