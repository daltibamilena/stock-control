import { useAuth } from './use-auth'
import { HomePage } from './HomePage'
import { LoginPage } from './LoginPage'

export default function App() {
  const { account } = useAuth()
  if (account === undefined) return null
  return account ? <HomePage account={account} /> : <LoginPage />
}
