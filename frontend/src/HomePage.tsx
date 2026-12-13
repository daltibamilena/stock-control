import { useEffect, useState } from 'react'
import { AccountsPage } from './accounts/AccountsPage'
import { type Account, accountsApi } from './accounts/api'
import { useAuth } from './auth/use-auth'
import { SalesPage } from './inventory/sales/SalesPage'
import { CustomersPage } from './inventory/customers/CustomersPage'
import { CatalogListPage } from './catalog/CatalogListPage'
import { productTypesApi, suppliersApi } from './catalog/api'
import { ProductsPage } from './inventory/products/ProductsPage'
import { PurchasesPage } from './inventory/purchases/PurchasesPage'
import { StockExitsPage } from './inventory/stock-exits/StockExitsPage'
import { errorMessage, setActingFor } from './shared/http'

const INVENTORY_PAGES = ['Products', 'Purchases', 'Sales', 'Stock Exits', 'Customers'] as const
/** Admins also reach every Reseller's inventory, acting for one they choose. */
const ADMIN_PAGES = ['Accounts', 'Suppliers', 'Product Types', ...INVENTORY_PAGES] as const
type Page = (typeof ADMIN_PAGES)[number]

const isInventory = (page: Page) => (INVENTORY_PAGES as readonly Page[]).includes(page)

export function HomePage({ account }: { account: Account }) {
  const { logout } = useAuth()
  const isAdmin = account.role === 'admin'
  const pages: readonly Page[] = isAdmin ? ADMIN_PAGES : INVENTORY_PAGES
  const [page, setPage] = useState<Page>(pages[0])
  const [resellers, setResellers] = useState<Account[] | null>(null)
  const [resellerId, setResellerId] = useState<string>('')
  const [error, setError] = useState<string | null>(null)

  // Start and end each sign-in acting for no one, so a choice never leaks to the next account.
  useEffect(() => {
    setActingFor(null)
    return () => setActingFor(null)
  }, [])

  useEffect(() => {
    if (!isAdmin || !isInventory(page)) return
    accountsApi.list().then(
      (accounts) => setResellers(accounts.filter((a) => a.role === 'reseller')),
      (err) => setError(errorMessage(err)),
    )
  }, [isAdmin, page])

  function chooseReseller(id: string) {
    setActingFor(id || null)
    setResellerId(id)
  }

  // An Admin sees Inventory pages only once a Reseller is chosen; a Reseller always acts for themself.
  const showInventory = !isAdmin || resellerId !== ''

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
        {isAdmin && isInventory(page) && (
          <div className="acting-for">
            <label className="inline">
              Acting for
              <select value={resellerId} onChange={(e) => chooseReseller(e.target.value)}>
                <option value="">Choose a Reseller…</option>
                {resellers?.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.email}){r.disabled ? ' · Disabled' : ''}
                  </option>
                ))}
              </select>
            </label>
            {resellerId && <span className="hint">Everything you record here belongs to this Reseller.</span>}
            {error && <p className="error" role="alert">{error}</p>}
          </div>
        )}
        {showInventory && page === 'Products' && <ProductsPage key={resellerId} />}
        {showInventory && page === 'Purchases' && <PurchasesPage key={resellerId} />}
        {showInventory && page === 'Stock Exits' && <StockExitsPage key={resellerId} />}
        {showInventory && page === 'Sales' && <SalesPage key={resellerId} />}
        {showInventory && page === 'Customers' && <CustomersPage key={resellerId} />}
        {page === 'Accounts' && <AccountsPage me={account} />}
        {page === 'Suppliers' && <CatalogListPage title="Suppliers" noun="Supplier" source={suppliersApi} />}
        {page === 'Product Types' && (
          <CatalogListPage title="Product Types" noun="Product Type" source={productTypesApi} />
        )}
      </main>
    </>
  )
}
