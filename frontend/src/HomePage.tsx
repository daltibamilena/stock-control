import { AccountsPage } from './AccountsPage'
import type { Account } from './api'
import { useAuth } from './use-auth'

export function HomePage({ account }: { account: Account }) {
  const { logout } = useAuth()
  return (
    <>
      <header className="topbar">
        <strong>Stock Control</strong>
        <span className="who">
          {account.name} · {account.role === 'admin' ? 'Admin' : 'Reseller'}
          <button className="link" onClick={() => void logout()}>
            Sign out
          </button>
        </span>
      </header>
      <main className="page">
        {account.role === 'admin' ? <AccountsPage me={account} /> : <p className="empty">Nothing here yet.</p>}
      </main>
    </>
  )
}
