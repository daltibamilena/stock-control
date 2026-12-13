import { HomePage } from './HomePage'
import { LoginPage } from './auth/LoginPage'
import { useAuth } from './auth/use-auth'

export default function App() {
  const { account } = useAuth()
  if (account === undefined) return null
  return account ? <HomePage account={account} /> : <LoginPage />
}
