import { useEffect, useState, type FormEvent } from 'react'
import type { CatalogApi, CatalogItem } from './api'
import { errorMessage } from '../shared/http'

/** The screen for one shared list (Suppliers, Product Types). `noun` is singular, e.g. "Supplier". */
export function CatalogListPage({ title, noun, source }: { title: string; noun: string; source: CatalogApi }) {
  const [items, setItems] = useState<CatalogItem[] | null>(null)
  const [newName, setNewName] = useState('')
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const reload = () => source.list().then(setItems, (err) => setError(errorMessage(err)))
  // eslint-disable-next-line react-hooks/exhaustive-deps -- load once per list
  useEffect(() => void reload(), [source])

  /** Runs a change, then reloads the list; shows the error if it fails. */
  async function run(change: () => Promise<unknown>) {
    setError(null)
    try {
      await change()
      await reload()
      return true
    } catch (err) {
      setError(errorMessage(err))
      return false
    }
  }

  async function onCreate(event: FormEvent) {
    event.preventDefault()
    if (await run(() => source.create(newName))) setNewName('')
  }

  async function onRename(event: FormEvent) {
    event.preventDefault()
    if (renaming && (await run(() => source.rename(renaming.id, renaming.name)))) setRenaming(null)
  }

  return (
    <section className="stack">
      <h2>{title}</h2>
      <form className="panel" onSubmit={onCreate}>
        <h3>New {noun}</h3>
        <div className="row">
          <label>
            Name
            <input required value={newName} onChange={(e) => setNewName(e.target.value)} />
          </label>
          <button type="submit">Add</button>
        </div>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      {items && items.length === 0 && <p className="empty">No {title} yet.</p>}
      {items && items.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Status</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {items.map((s) => (
              <tr key={s.id} className={s.disabled ? 'muted' : undefined}>
                <td>
                  {renaming?.id === s.id ? (
                    <form className="inline" onSubmit={onRename}>
                      <input
                        aria-label="New name"
                        required
                        autoFocus
                        value={renaming.name}
                        onChange={(e) => setRenaming({ id: s.id, name: e.target.value })}
                      />
                      <button type="submit">Save</button>
                      <button type="button" className="secondary" onClick={() => setRenaming(null)}>
                        Cancel
                      </button>
                    </form>
                  ) : (
                    s.name
                  )}
                </td>
                <td>{s.disabled ? 'Disabled' : 'Active'}</td>
                <td className="actions">
                  <button className="link" onClick={() => setRenaming({ id: s.id, name: s.name })}>
                    Rename
                  </button>
                  <button
                    className="link"
                    onClick={() => void run(() => (s.disabled ? source.enable(s.id) : source.disable(s.id)))}
                  >
                    {s.disabled ? 'Enable' : 'Disable'}
                  </button>
                  <button
                    className="link danger"
                    onClick={() => {
                      if (confirm(`Delete ${s.name}? This can't be undone.`)) void run(() => source.delete(s.id))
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
    </section>
  )
}
