import { createContext, useEffect, useState, type ReactNode } from 'react'
import { api, ApiError, type Account } from './api'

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
    api.me().then(setAccount, (err: unknown) => {
      if (err instanceof ApiError && err.status === 401) setAccount(null)
      else throw err
    })
  }, [])

  const value: AuthState = {
    account,
    login: async (email, password) => setAccount(await api.login(email, password)),
    logout: async () => {
      await api.logout()
      setAccount(null)
    },
  }
  return <AuthContext value={value}>{children}</AuthContext>
}
