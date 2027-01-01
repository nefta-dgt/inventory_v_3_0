import { NavLink, Outlet } from 'react-router-dom'

// Top bar halaman Stok (layout Inventory, tema gelap). Izin sementara: semua tab memakai stock:view
// lewat menu rail; izin per tab belum ditentukan.
const tabs = [
  { label: 'SKU', path: '/inventory/stock', end: true },
  { label: 'Stock', path: '/inventory/stock/levels', end: false },
  { label: 'Stock Opname', path: '/inventory/stock/opname', end: false },
]

export default function StockLayout() {
  return (
    <div className="w-full">
      <nav aria-label="Stock submenu" className="mb-5 flex gap-1.5 border-b border-slate-800 pb-3.5">
        {tabs.map((t) => (
          <NavLink
            key={t.path}
            to={t.path}
            end={t.end}
            className={({ isActive }) =>
              `rounded-lg px-3.5 py-1.5 text-sm transition ${
                isActive
                  ? 'bg-emerald-900 font-semibold text-emerald-300'
                  : 'font-medium text-slate-400 hover:bg-slate-900 hover:text-slate-100'
              }`
            }
          >
            {t.label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  )
}
