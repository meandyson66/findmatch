import App from './App.jsx'
import { AppProvider } from './context/AppContext.jsx'

export function ClientApp({ account }) {
  return <AppProvider account={account}><App /></AppProvider>
}
