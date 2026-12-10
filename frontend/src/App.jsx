import { Navigate, NavLink, Route, Routes } from 'react-router-dom'
import { useStore } from './data/store'
import InitialBalanceForm from './pages/InitialBalanceForm'
import InitialBalanceHistory from './pages/InitialBalanceHistory'

// Sementara hanya Form Initial Balance + riwayatnya yang ditampilkan.
// Halaman lain (Dashboard, SKU, Initial Assets, Received, Usage, Stock Opname)
// masih ada di src/pages, tinggal didaftarkan lagi di sini.
export default function App() {
  const store = useStore()
  return (
    <div className="layout">
      <header className="topbar">
        <span className="topbar-title">Initial Balance</span>
      </header>

      <aside className="sidebar">
        <div className="brand">Inventaris Aset<small>PT Nefta Pompa Betonindo</small></div>
        <nav>
          <NavLink to="/initial-balance" end><span className="nav-ic">＋</span>Form Initial Balance</NavLink>
          <NavLink to="/initial-balance/riwayat"><span className="nav-ic">≡</span>Riwayat</NavLink>
        </nav>
      </aside>

      <main className="content">
        <div className="tabs">
          <NavLink to="/initial-balance" end>Form</NavLink>
          <NavLink to="/initial-balance/riwayat">Riwayat</NavLink>
        </div>
        {store.error && <div className="alert">Gagal memuat data dari API: {store.error}</div>}
        {store.loading ? <div className="skeleton-wrap">{[1, 2, 3].map(i => <div key={i} className="skeleton" />)}</div> : (
          <div className="page">
            <Routes>
              <Route path="/initial-balance" element={<InitialBalanceForm store={store} />} />
              <Route path="/initial-balance/riwayat" element={<InitialBalanceHistory store={store} />} />
              <Route path="*" element={<Navigate to="/initial-balance" replace />} />
            </Routes>
          </div>
        )}
      </main>
    </div>
  )
}
