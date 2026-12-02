import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../../auth'
import { purchaseOrderTabs } from '../../menu'

function TabIcon({ path }: { path: string }) {
  if (path === '/purchase-request') {
    return (
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-4 w-4 shrink-0">
        <path strokeLinecap="round" strokeLinejoin="round" d="M6 5h10M6 10h10M6 15h10M3 5h.01M3 10h.01M3 15h.01" />
      </svg>
    )
  }
  if (path === '/vendor') {
    return (
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-4 w-4 shrink-0">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M13 7a3 3 0 11-6 0 3 3 0 016 0zM4 16a5 5 0 0110 0M16 11a2.5 2.5 0 100-5M17.5 16a3.5 3.5 0 00-2.5-3.35"
        />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-4 w-4 shrink-0">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M7 3.75h6A1.75 1.75 0 0114.75 5.5v10.75a1.75 1.75 0 01-1.75 1.75H7A1.75 1.75 0 015.25 16.25V5.5A1.75 1.75 0 017 3.75z"
      />
      <path strokeLinecap="round" strokeLinejoin="round" d="M8 8h4M8 11.5h4M8 15h2.5" />
    </svg>
  )
}

export default function PurchaseOrderLayout() {
  const { can } = useAuth()
  const visibleTabs = purchaseOrderTabs.filter((tab) => can(tab.permission))

  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-5">
        <h1 className="mb-2.5 text-xl font-bold tracking-tight text-slate-900">Procurement &amp; Purchasing</h1>
        <div className="mb-3 flex gap-5 border-b border-slate-200">
          <span className="-mb-px border-b-2 border-blue-600 px-1 pb-2.5 text-sm font-semibold text-blue-600">
            Purchase Order
          </span>
        </div>

        {visibleTabs.length > 0 && (
          <nav
            aria-label="Submenu Purchase Order"
            className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-3.5"
          >
            {visibleTabs.map((tab) => (
              <NavLink
                key={tab.path}
                to={tab.path}
                className={({ isActive }) =>
                  `inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm transition ${
                    isActive
                      ? 'bg-blue-50 font-semibold text-blue-600'
                      : 'font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <TabIcon path={tab.path} />
                <span>{tab.label}</span>
              </NavLink>
            ))}
          </nav>
        )}
      </div>

      <Outlet />
    </div>
  )
}
