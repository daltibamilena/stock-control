import { useState } from 'react'
import { AccountsPage } from './AccountsPage'
import { api, type Account } from './api'
import { CatalogListPage } from './CatalogListPage'
import { ProductsPage } from './ProductsPage'
import { PurchasesPage } from './PurchasesPage'
import { StockExitsPage } from './StockExitsPage'
import { useAuth } from './use-auth'

const ADMIN_PAGES = ['Accounts', 'Suppliers', 'Product Types'] as const
const RESELLER_PAGES = ['Products', 'Purchases', 'Stock Exits'] as const
type Page = (typeof ADMIN_PAGES)[number] | (typeof RESELLER_PAGES)[number]

export function HomePage({ account }: { account: Account }) {
  const { logout } = useAuth()
  const isAdmin = account.role === 'admin'
  const pages: readonly Page[] = isAdmin ? ADMIN_PAGES : RESELLER_PAGES
  const [page, setPage] = useState<Page>(pages[0])

  return (
    <>
      <header className="topbar">
        <strong>Stock Control</strong>
        <nav className="tabs">
          {pages.map((p) => (
            <button key={p} className={p === page ? 'tab active' : 'tab'} onClick={() => setPage(p)}>
              {p}
            </button>
          ))}
        </nav>
        <span className="who">
          {account.name} · {isAdmin ? 'Admin' : 'Reseller'}
          <button className="link" onClick={() => void logout()}>
            Sign out
          </button>
        </span>
      </header>
      <main className="page">
        {page === 'Products' && <ProductsPage />}
        {page === 'Purchases' && <PurchasesPage />}
        {page === 'Stock Exits' && <StockExitsPage />}
        {page === 'Accounts' && <AccountsPage me={account} />}
        {page === 'Suppliers' && <CatalogListPage title="Suppliers" noun="Supplier" source={api.suppliers} />}
        {page === 'Product Types' && (
          <CatalogListPage title="Product Types" noun="Product Type" source={api.productTypes} />
        )}
      </main>
    </>
  )
}
