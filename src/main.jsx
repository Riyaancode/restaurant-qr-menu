import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { LangProvider } from './lib/i18n'
import { configured } from './lib/supabase'
import Menu from './pages/Menu'
import OrderStatus from './pages/OrderStatus'
import Kitchen from './pages/Kitchen'
import Admin from './pages/Admin'
import './styles.css'

function Home() {
  return (
    <div className="center-msg">
      <h1>QR Menu</h1>
      <p className="muted">Customers open this app by scanning the QR on their table.</p>
      <p><Link className="btn" to="/kitchen">Kitchen screen</Link> <Link className="btn alt" to="/admin">Admin</Link></p>
    </div>
  )
}

function App() {
  if (!configured) return <div className="center-msg">Supabase is not set up yet. Copy .env.example to .env and add your keys (see README).</div>
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/t/:token" element={<Menu />} />
      <Route path="/order/:id" element={<OrderStatus />} />
      <Route path="/kitchen" element={<Kitchen />} />
      <Route path="/admin" element={<Admin />} />
      <Route path="*" element={<div className="center-msg">Page not found</div>} />
    </Routes>
  )
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <LangProvider><App /></LangProvider>
    </BrowserRouter>
  </StrictMode>,
)
