import { request } from '../../shared/http'

/** Someone a Reseller sells to. Names aren't unique. */
export interface Customer {
  id: string
  name: string
  phone: string | null
  notes: string | null
  disabled: boolean
}

export interface NewCustomer {
  name: string
  phone?: string | null
  notes?: string | null
}

export const customersApi = {
  list: (includeDisabled = false) =>
    request<Customer[]>('GET', includeDisabled ? '/customers?includeDisabled=true' : '/customers'),
  create: (input: NewCustomer) => request<Customer>('POST', '/customers', input),
  update: (id: string, changes: Partial<NewCustomer>) => request<Customer>('PATCH', `/customers/${id}`, changes),
  disable: (id: string) => request<Customer>('POST', `/customers/${id}/disable`),
  enable: (id: string) => request<Customer>('POST', `/customers/${id}/enable`),
  delete: (id: string) => request<void>('DELETE', `/customers/${id}`),
}
