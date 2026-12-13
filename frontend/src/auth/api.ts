import type { Account } from '../accounts/api'
import { request } from '../shared/http'

export const authApi = {
  me: () => request<Account>('GET', '/auth/me'),
  login: (email: string, password: string) => request<Account>('POST', '/auth/login', { email, password }),
  logout: () => request<void>('POST', '/auth/logout'),
}
