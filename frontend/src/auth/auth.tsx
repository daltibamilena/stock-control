import { createContext, useEffect, useState, type ReactNode } from 'react'
import type { Account } from '../accounts/api'
import { authApi } from './api'
import { ApiError } from '../shared/http'

export interface AuthState {
  /** `undefined` while loading, `null` when signed out. */
  account: Account | null | undefined
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

// eslint-disable-next-line react/only-export-components -- shared with use-auth.ts
export const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Account | null | undefined>(undefined)

  useEffect(() => {
    authApi.me().then(setAccount, (err: unknown) => {
      if (err instanceof ApiError && err.status === 401) setAccount(null)
      else throw err
    })
  }, [])

  const value: AuthState = {
    account,
    login: async (email, password) => setAccount(await authApi.login(email, password)),
    logout: async () => {
      await authApi.logout()
      setAccount(null)
    },
  }
  return <AuthContext value={value}>{children}</AuthContext>
}
