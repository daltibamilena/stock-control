import { useEffect, useState, type FormEvent } from 'react'
import { type CatalogItem, productTypesApi, suppliersApi } from '../../catalog/api'
import { ProductDetail } from './ProductDetail'
import { type Product, type ProductFilter, productsApi, type StockOverview } from './api'
import { formatMoney } from '../../shared/format'
import { errorMessage } from '../../shared/http'

interface Lists {
  suppliers: CatalogItem[]
  productTypes: CatalogItem[]
}

/** A Reseller's own Products. */
export function ProductsPage() {
  const [products, setProducts] = useState<Product[] | null>(null)
  const [lists, setLists] = useState<Lists | null>(null)
  const [editing, setEditing] = useState<Product | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [filter, setFilter] = useState<ProductFilter>({})
  const [totals, setTotals] = useState<StockOverview['totals'] | null>(null)
  const showDisabled = filter.includeDisabled ?? false
  const filtering = Boolean(filter.search?.trim() || filter.supplierId || filter.productTypeId)

  const reload = () =>
    productsApi.overview(filter).then(
      (overview) => {
        setProducts(overview.products)
        setTotals(overview.totals)
      },
      (err) => setError(errorMessage(err)),
    )

  async function act(action: () => Promise<unknown>) {
    setError(null)
    try {
      await action()
      await reload()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps -- reload when the toggle changes
  useEffect(() => void reload(), [filter])
  useEffect(() => {
    Promise.all([suppliersApi.list(), productTypesApi.list()]).then(
      ([suppliers, productTypes]) => setLists({ suppliers, productTypes }),
      (err) => setError(errorMessage(err)),
    )
  }, [])

  if (openId) {
    return (
      <ProductDetail
        productId={openId}
        onBack={() => {
          setOpenId(null)
          void reload()
        }}
      />
    )
  }

  return (
    <section className="stack">
      <h2>Products</h2>
      {lists && (
        <CreateProductForm
          // Only active entries can be picked for a new Product (an Admin's lists include Disabled ones).
          lists={{ suppliers: lists.suppliers.filter((s) => !s.disabled), productTypes: lists.productTypes.filter((t) => !t.disabled) }}
          onCreated={reload}
        />
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row filters">
        <label>
          Search
          <input
            type="search"
            placeholder="Name or Product Code"
            value={filter.search ?? ''}
            onChange={(e) => setFilter({ ...filter, search: e.target.value })}
          />
        </label>
        <label>
          Supplier
          <select value={filter.supplierId ?? ''} onChange={(e) => setFilter({ ...filter, supplierId: e.target.value || undefined })}>
            <option value="">All</option>
            {lists?.suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Product Type
          <select value={filter.productTypeId ?? ''} onChange={(e) => setFilter({ ...filter, productTypeId: e.target.value || undefined })}>
            <option value="">All</option>
            {lists?.productTypes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <label className="inline">
          <input type="checkbox" checked={showDisabled} onChange={(e) => setFilter({ ...filter, includeDisabled: e.target.checked })} /> Show Disabled
        </label>
      </div>
      {products && products.length === 0 && <p className="empty">
          {filtering ? 'No Products match.' : showDisabled ? 'No Products yet.' : 'No active Products. Tick Show Disabled to see the rest.'}
        </p>}
      {products && products.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Product Code</th>
              <th>Supplier</th>
              <th>Product Type</th>
              <th className="num">On Hand</th>
              <th className="num">Held Cost</th>
              <th className="num">Suggested Price</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id} className={p.disabled ? 'muted' : undefined}>
                <td>
                  <button className="link name" onClick={() => setOpenId(p.id)}>
                    {p.name}
                  </button>
                </td>
                <td>{p.productCode ?? '—'}</td>
                <td>{p.supplier.name}</td>
                <td>{p.productType.name}</td>
                <td className="num">{p.onHand}</td>
                <td className="num">{formatMoney(p.heldCost)}</td>
                <td className="num">{formatMoney(p.suggestedPrice)}</td>
                <td className="actions">
                  <button className="link" onClick={() => setEditing(p)}>
                    Edit
                  </button>
                  {p.disabled ? (
                    <button className="link" onClick={() => void act(() => productsApi.enable(p.id))}>
                      Enable
                    </button>
                  ) : (
                    <button className="link" onClick={() => void act(() => productsApi.disable(p.id))}>
                      Disable
                    </button>
                  )}
                  <button
                    className="link danger"
                    onClick={() => {
                      if (confirm(`Delete ${p.name}? This can't be undone.`)) void act(() => productsApi.delete(p.id))
                    }}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          {totals && (
            <tfoot>
              <tr>
                <td colSpan={4}>Total{filtering ? ' (filtered)' : ''}</td>
                <td className="num">{totals.onHand}</td>
                <td className="num">{formatMoney(totals.heldCost)}</td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          )}
        </table>
      )}
      {editing && lists && (
        <EditProductForm
          key={editing.id}
          product={editing}
          productTypes={lists.productTypes}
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

function CreateProductForm({ lists, onCreated }: { lists: Lists; onCreated: () => void }) {
  const empty = { name: '', productCode: '', supplierId: '', productTypeId: '' }
  const [form, setForm] = useState(empty)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    try {
      await productsApi.create({ ...form, productCode: form.productCode || null })
      setForm(empty)
      onCreated()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <form className="panel" onSubmit={onSubmit}>
      <h3>New Product</h3>
      <div className="row">
        <label>
          Name
          <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <label>
          Product Code <small>(optional)</small>
          <input value={form.productCode} onChange={(e) => setForm({ ...form, productCode: e.target.value })} />
        </label>
        <label>
          Supplier
          <select required value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })}>
            <option value="" disabled>
              Choose…
            </option>
            {lists.suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Product Type
          <select
            required
            value={form.productTypeId}
            onChange={(e) => setForm({ ...form, productTypeId: e.target.value })}
          >
            <option value="" disabled>
              Choose…
            </option>
            {lists.productTypes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <button type="submit">Create</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  )
}

function EditProductForm({
  product,
  productTypes,
  onDone,
  onCancel,
}: {
  product: Product
  productTypes: CatalogItem[]
  onDone: () => void
  onCancel: () => void
}) {
  const [name, setName] = useState(product.name)
  const [productCode, setProductCode] = useState(product.productCode ?? '')
  const [productTypeId, setProductTypeId] = useState(product.productType.id)
  const [error, setError] = useState<string | null>(null)
  // A Product Type Disabled after it was picked isn't in the list; keep it selectable.
  const typeOptions = productTypes.some((t) => t.id === product.productType.id)
    ? productTypes
    : [{ ...product.productType, disabled: true }, ...productTypes]

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    try {
      await productsApi.update(product.id, { name, productCode: productCode || null, productTypeId })
      onDone()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <form className="panel" onSubmit={onSubmit}>
      <h3>Edit {product.name}</h3>
      <div className="row">
        <label>
          Name
          <input required value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Product Code <small>(optional)</small>
          <input value={productCode} onChange={(e) => setProductCode(e.target.value)} />
        </label>
        <label>
          Supplier <small>(can't change)</small>
          <input value={product.supplier.name} disabled />
        </label>
        <label>
          Product Type
          <select value={productTypeId} onChange={(e) => setProductTypeId(e.target.value)}>
            {typeOptions.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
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
