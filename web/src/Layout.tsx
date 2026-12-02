import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './auth'
import { isMenuGroup, menu } from './menu'
import type { MenuLink } from './menu'
import NotificationBell from './NotificationBell'

const linkStyle = (isActive: boolean) =>
  `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition ${
    isActive
      ? 'bg-blue-50 font-semibold text-blue-600'
      : 'font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900'
  }`

function SidebarIcon({ label }: { label: string }) {
  if (label === 'Purchase Order') {
    return (
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-4 w-4 shrink-0">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M6 3.75h8A1.75 1.75 0 0115.75 5.5v10.75a1.75 1.75 0 01-1.75 1.75H6a1.75 1.75 0 01-1.75-1.75V5.5A1.75 1.75 0 016 3.75zM7.5 8h5M7.5 11.5h5M7.5 15h3"
        />
      </svg>
    )
  }
  if (label === 'Inventory') {
    return (
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-4 w-4 shrink-0">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M3.5 6.5L10 3l6.5 3.5v7L10 17l-6.5-3.5v-7zM3.5 6.5L10 10m0 0l6.5-3.5M10 10v7"
        />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-4 w-4 shrink-0">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12.5 4.5a3.5 3.5 0 00-4.6 4.6L4 13l3 3 3.9-3.9a3.5 3.5 0 004.6-4.6l-2 2-1.5-1.5 2-2z"
      />
    </svg>
  )
}

const linkClass = ({ isActive }: { isActive: boolean }) => linkStyle(isActive)

function MenuGroupLink({
  label,
  links,
  closeMobile,
}: {
  label: string
  links: MenuLink[]
  closeMobile: () => void
}) {
  const location = useLocation()
  const isActive = links.some((l) => location.pathname.startsWith(l.path))
  const target = links.find((l) => l.label === 'Purchase Order List') ?? links[0]

  return (
    <NavLink to={target.path} onClick={closeMobile} className={() => linkStyle(isActive)}>
      <SidebarIcon label={label} />
      <span>{label}</span>
    </NavLink>
  )
}

export default function Layout() {
  const { user, logout, can } = useAuth()
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Buka menu"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
            className="rounded-lg border border-slate-300 px-2.5 py-1 text-lg leading-none hover:bg-slate-100 md:hidden"
          >
            ☰
          </button>
          <div className="flex items-center gap-2.5">
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-xs font-extrabold text-white shadow-sm">
              IN
            </div>
            <div className="leading-tight">
              <div className="text-sm font-bold tracking-tight text-slate-900">Inventory v3.0</div>
              <div className="hidden text-[11px] font-medium text-slate-500 sm:block">PT Nefta Pompa Betonindo</div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <NotificationBell />
          <div className="hidden items-center gap-2.5 rounded-full border border-slate-200 bg-white py-1 pl-1.5 pr-3 sm:flex">
            <div className="grid h-7 w-7 place-items-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-600">
              {(user?.name ?? 'U').slice(0, 2).toUpperCase()}
            </div>
            <div className="text-left text-xs leading-tight">
              <div className="font-semibold text-slate-900">{user?.name}</div>
              <div className="text-[11px] text-slate-500">{user?.role ?? 'tanpa role'}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 sm:text-sm"
          >
            Keluar
          </button>
        </div>
      </header>

      <div className="flex flex-1">
        {open && (
          <div
            className="fixed inset-0 top-14 z-10 bg-slate-900/20 md:hidden"
            onClick={close}
            aria-hidden="true"
          />
        )}

        <aside
          className={`fixed bottom-0 left-0 top-14 z-20 w-60 shrink-0 overflow-y-auto border-r border-slate-200 bg-white p-3 md:static md:block ${
            open ? 'block' : 'hidden'
          }`}
        >
          <nav aria-label="Menu utama" className="space-y-1">
            <div className="px-3 pb-1.5 pt-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Menu Utama
            </div>
            {menu.map((entry) => {
              if (isMenuGroup(entry)) {
                const links = entry.children.filter((l) => can(l.permission))
                if (links.length === 0) return null
                return <MenuGroupLink key={entry.label} label={entry.label} links={links} closeMobile={close} />
              }
              if (!can(entry.permission)) return null
              return (
                <NavLink key={entry.path} to={entry.path} onClick={close} className={linkClass}>
                  <SidebarIcon label={entry.label} />
                  <span>{entry.label}</span>
                </NavLink>
              )
            })}
          </nav>
        </aside>

        <main className="min-w-0 flex-1 p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
