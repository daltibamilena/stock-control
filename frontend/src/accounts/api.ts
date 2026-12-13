import { request } from '../shared/http'

export type Role = 'admin' | 'reseller'

export interface Account {
  id: string
  email: string
  name: string
  role: Role
  disabled: boolean
}

export interface NewAccount {
  email: string
  name: string
  password: string
  role: Role
}

export type AccountChanges = Partial<Pick<NewAccount, 'email' | 'name' | 'password'>>

export const accountsApi = {
  list: () => request<Account[]>('GET', '/accounts'),
  create: (input: NewAccount) => request<Account>('POST', '/accounts', input),
  update: (id: string, changes: AccountChanges) => request<Account>('PATCH', `/accounts/${id}`, changes),
  disableReseller: (id: string) => request<Account>('POST', `/accounts/${id}/disable`),
  enableReseller: (id: string) => request<Account>('POST', `/accounts/${id}/enable`),
}
