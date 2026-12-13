export type Role = 'admin' | 'reseller'

export interface Account {
  id: string
  email: string
  name: string
  role: Role
  disabled: boolean
}

export function errorMessage(err: unknown): string {
  return err instanceof ApiError ? err.message : 'Something went wrong. Try again.'
}

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** The Reseller an Admin is acting for; sent on every request so Inventory calls reach their stock. */
let actingFor: string | null = null
export function setActingFor(resellerId: string | null) {
  actingFor = resellerId
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (actingFor) headers['X-Act-For'] = actingFor
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { message?: unknown } | null
    const raw = data?.message
    const message = Array.isArray(raw) ? raw.join('. ') : typeof raw === 'string' ? raw : res.statusText
    throw new ApiError(res.status, message)
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T)
}

export interface NewAccount {
  email: string
  name: string
  password: string
  role: Role
}

export type AccountChanges = Partial<Pick<NewAccount, 'email' | 'name' | 'password'>>

/** An entry of a shared list Admins keep: a Supplier or a Product Type. */
export interface CatalogItem {
  id: string
  name: string
  disabled: boolean
}

export type Supplier = CatalogItem
export type ProductType = CatalogItem

/** The same operations for every shared list, at its API path. */
export function catalogApi(path: '/suppliers' | '/product-types') {
  return {
    list: () => request<CatalogItem[]>('GET', path),
    create: (name: string) => request<CatalogItem>('POST', path, { name }),
    rename: (id: string, name: string) => request<CatalogItem>('PATCH', `${path}/${id}`, { name }),
    disable: (id: string) => request<CatalogItem>('POST', `${path}/${id}/disable`),
    enable: (id: string) => request<CatalogItem>('POST', `${path}/${id}/enable`),
    delete: (id: string) => request<void>('DELETE', `${path}/${id}`),
  }
}
export type CatalogApi = ReturnType<typeof catalogApi>

export interface Product {
  id: string
  name: string
  productCode: string | null
  supplier: { id: string; name: string }
  productType: { id: string; name: string }
  disabled: boolean
  onHand: number
  /** What the units still held cost: On Hand × Unit Cost over its Purchases. */
  heldCost: string
  /** From the latest Purchase; null before the first. */
  suggestedPrice: Money | null
}

/** R$ as an exact decimal string, e.g. "89.90". */
export type Money = string

export interface Purchase {
  id: string
  product: { id: string; name: string }
  quantity: number
  /** YYYY-MM-DD */
  purchasedOn: string
  unitCost: Money
  suggestedPrice: Money
  onHand: number
}

export type NewPurchase = Pick<Purchase, 'quantity' | 'purchasedOn' | 'unitCost' | 'suggestedPrice'>

export const EXIT_REASONS = {
  sold: 'Sold',
  personal_use_or_gift: 'Personal use or gift',
  damaged_or_lost: 'Damaged or lost',
  returned_to_supplier: 'Returned to Supplier',
} as const
export type ExitReason = keyof typeof EXIT_REASONS

export interface StockExit {
  id: string
  product: { id: string; name: string }
  purchase: { id: string; purchasedOn: string; unitCost: Money }
  quantity: number
  exitedOn: string
  reason: ExitReason
}

export interface NewStockExit {
  purchaseId: string
  quantity: number
  exitedOn: string
  reason: ExitReason
}

export interface StockExitFilter {
  productId?: string
  reason?: ExitReason
  from?: string
  to?: string
}

export interface NewProduct {
  name: string
  productCode: string | null
  supplierId: string
  productTypeId: string
}

/** A Product's Supplier never changes, so it isn't here. */
export type ProductChanges = Partial<Pick<NewProduct, 'name' | 'productCode' | 'productTypeId'>>

export const api = {
  me: () => request<Account>('GET', '/auth/me'),
  login: (email: string, password: string) =>
    request<Account>('POST', '/auth/login', { email, password }),
  logout: () => request<void>('POST', '/auth/logout'),

  listAccounts: () => request<Account[]>('GET', '/accounts'),
  createAccount: (input: NewAccount) => request<Account>('POST', '/accounts', input),
  updateAccount: (id: string, changes: AccountChanges) =>
    request<Account>('PATCH', `/accounts/${id}`, changes),
  disableReseller: (id: string) => request<Account>('POST', `/accounts/${id}/disable`),
  enableReseller: (id: string) => request<Account>('POST', `/accounts/${id}/enable`),

  suppliers: catalogApi('/suppliers'),
  productTypes: catalogApi('/product-types'),

  listProducts: (includeDisabled = false) =>
    request<Product[]>('GET', includeDisabled ? '/products?includeDisabled=true' : '/products'),
  /** The filtered Products plus their totals. */
  stockOverview: (filter: ProductFilter) => {
    const params = new URLSearchParams(Object.entries(filter).filter(([, v]) => v !== undefined && v !== '' && v !== false).map(([k, v]) => [k, String(v)]))
    return request<StockOverview>('GET', `/products/overview?${params}`)
  },
  disableProduct: (id: string) => request<Product>('POST', `/products/${id}/disable`),
  enableProduct: (id: string) => request<Product>('POST', `/products/${id}/enable`),
  deleteProduct: (id: string) => request<void>('DELETE', `/products/${id}`),
  createProduct: (input: NewProduct) => request<Product>('POST', '/products', input),
  updateProduct: (id: string, changes: ProductChanges) => request<Product>('PATCH', `/products/${id}`, changes),
  getProduct: (id: string) => request<Product>('GET', `/products/${id}`),

  listPurchases: () => request<Purchase[]>('GET', '/purchases'),
  updatePurchase: (id: string, changes: Partial<NewPurchase>) => request<Purchase>('PATCH', `/purchases/${id}`, changes),
  deletePurchase: (id: string) => request<void>('DELETE', `/purchases/${id}`),
  listProductPurchases: (productId: string) => request<Purchase[]>('GET', `/products/${productId}/purchases`),
  recordPurchase: (productId: string, input: NewPurchase) =>
    request<Purchase>('POST', `/products/${productId}/purchases`, input),

  listStockExits: (filter: StockExitFilter = {}) => {
    const query = new URLSearchParams(Object.entries(filter).filter(([, v]) => v) as [string, string][])
    return request<StockExit[]>('GET', `/stock-exits${query.size ? `?${query}` : ''}`)
  },
  recordStockExit: (input: NewStockExit) => request<StockExit>('POST', '/stock-exits', input),
  /** One Stock Exit per part, all recorded or none. */
  recordSplitStockExit: (input: { exitedOn: string; reason: ExitReason; parts: { purchaseId: string; quantity: number }[] }) =>
    request<StockExit[]>('POST', '/stock-exits/split', input),
  updateStockExit: (id: string, changes: Partial<Omit<NewStockExit, 'purchaseId'>>) =>
    request<StockExit>('PATCH', `/stock-exits/${id}`, changes),
  deleteStockExit: (id: string) => request<void>('DELETE', `/stock-exits/${id}`),
}

export interface ProductFilter {
  search?: string
  supplierId?: string
  productTypeId?: string
  includeDisabled?: boolean
}

export interface StockOverview {
  products: Product[]
  totals: { onHand: number; heldCost: string }
}
