import React from 'react'
import ReactDOM from 'react-dom/client'
import './index.css'

const root = ReactDOM.createRoot(document.getElementById('root'))
const localAdmin = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)
  && new URLSearchParams(window.location.search).get('admin') === '1'

if (import.meta.env.VITE_REAL_ACCOUNTS === '1') {
  import('./components/accounts/AccountGate.jsx').then(({ AccountGate }) => {
    root.render(<React.StrictMode><AccountGate /></React.StrictMode>)
  })
} else if (localAdmin) {
  import('./components/admin/LocalAdmin.jsx').then(({ LocalAdmin }) => {
    root.render(<React.StrictMode><LocalAdmin /></React.StrictMode>)
  })
} else {
  import('./ClientApp.jsx').then(({ ClientApp }) => {
    root.render(<React.StrictMode><ClientApp /></React.StrictMode>)
  })
}
