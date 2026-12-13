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

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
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

export interface Supplier {
  id: string
  name: string
  disabled: boolean
}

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

  listSuppliers: () => request<Supplier[]>('GET', '/suppliers'),
  createSupplier: (name: string) => request<Supplier>('POST', '/suppliers', { name }),
  renameSupplier: (id: string, name: string) => request<Supplier>('PATCH', `/suppliers/${id}`, { name }),
  disableSupplier: (id: string) => request<Supplier>('POST', `/suppliers/${id}/disable`),
  enableSupplier: (id: string) => request<Supplier>('POST', `/suppliers/${id}/enable`),
  deleteSupplier: (id: string) => request<void>('DELETE', `/suppliers/${id}`),
}
