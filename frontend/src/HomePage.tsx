import { useState } from 'react'
import { AccountsPage } from './AccountsPage'
import type { Account } from './api'
import { SuppliersPage } from './SuppliersPage'
import { useAuth } from './use-auth'

const ADMIN_PAGES = ['Accounts', 'Suppliers'] as const
type AdminPage = (typeof ADMIN_PAGES)[number]

export function HomePage({ account }: { account: Account }) {
  const { logout } = useAuth()
  const [page, setPage] = useState<AdminPage>('Accounts')
  const isAdmin = account.role === 'admin'

  return (
    <>
      <header className="topbar">
        <strong>Stock Control</strong>
        {isAdmin && (
          <nav className="tabs">
            {ADMIN_PAGES.map((p) => (
              <button key={p} className={p === page ? 'tab active' : 'tab'} onClick={() => setPage(p)}>
                {p}
              </button>
            ))}
          </nav>
        )}
        <span className="who">
          {account.name} · {isAdmin ? 'Admin' : 'Reseller'}
          <button className="link" onClick={() => void logout()}>
            Sign out
          </button>
        </span>
      </header>
      <main className="page">
        {!isAdmin && <p className="empty">Nothing here yet.</p>}
        {isAdmin && page === 'Accounts' && <AccountsPage me={account} />}
        {isAdmin && page === 'Suppliers' && <SuppliersPage />}
      </main>
    </>
  )
}
