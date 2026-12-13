import { useState } from 'react'
import { AccountsPage } from './AccountsPage'
import { api, type Account } from './api'
import { CatalogListPage } from './CatalogListPage'
import { ProductsPage } from './ProductsPage'
import { useAuth } from './use-auth'

const ADMIN_PAGES = ['Accounts', 'Suppliers', 'Product Types'] as const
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
        {!isAdmin && <ProductsPage />}
        {isAdmin && page === 'Accounts' && <AccountsPage me={account} />}
        {isAdmin && page === 'Suppliers' && <CatalogListPage title="Suppliers" noun="Supplier" source={api.suppliers} />}
        {isAdmin && page === 'Product Types' && (
          <CatalogListPage title="Product Types" noun="Product Type" source={api.productTypes} />
        )}
      </main>
    </>
  )
}
