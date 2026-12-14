import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth'
import { isMenuGroup } from '../menu'
import type { MenuLink } from '../menu'
import NotificationBell from '../NotificationBell'
import { useAssets } from '../pages/assets/data'
import { menuForSection, sectionOfPath, sections, SWITCH_MENU_PERMISSION } from '../sections'
import { findActive, SectionSwitcher } from './shared'

// Layout bagian Assets: dipakai semua halaman /assets/*.
// Tanpa sidebar: semua menu bagian ini tampil sebagai tab di top bar.
const SECTION = 'assets' as const

// Semua link milik bagian ini, grup diratakan.
const sectionLinks: MenuLink[] = menuForSection(SECTION)
  .flatMap((e) => (isMenuGroup(e) ? e.children : [e]))
  .filter((l) => sectionOfPath(l.path)?.key === SECTION)

// Label pendek untuk layar HP supaya semua tab muat dalam satu baris.
const SHORT_LABEL: Record<string, string> = {
  'Form Initial Balance': 'Form',
  'Stock Opname Aset': 'Opname',
}

export default function AssetsLayout() {
  const { user, logout, can } = useAuth()
  const { pathname } = useLocation()
  const { error, loading } = useAssets()
  const [account, setAccount] = useState(false)

  const canSwitch = can(SWITCH_MENU_PERMISSION)
  const section = sections.find((s) => s.key === SECTION)
  const active = findActive(sectionLinks, pathname)
  const initials = (user?.name ?? 'U').slice(0, 2).toUpperCase()

  return (
    <div className="flex min-h-screen flex-col">
      <div className="sticky top-0 z-30 bg-white">
        <header className="relative z-10 flex h-14 items-center gap-3 border-b border-slate-200 px-4 sm:px-5">
          {canSwitch && <SectionSwitcher current={section} />}

          <div className="ml-auto flex items-center gap-3 sm:gap-4">
            <NotificationBell />
            <div className="flex items-center gap-2.5 border-l border-slate-200 pl-3 sm:pl-4">
              <div className="text-right leading-tight">
                <div className="text-sm font-bold tracking-tight text-slate-900">Inventory v3.0</div>
                <div className="hidden text-[11px] font-medium text-slate-500 sm:block">PT Nefta Pompa Betonindo</div>
              </div>
              <div className="hidden h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 text-xs font-extrabold text-white shadow-sm sm:grid">
                IN
              </div>
            </div>

            <div className="relative">
              <button
                type="button"
                aria-label="Menu akun"
                aria-expanded={account}
                onClick={() => setAccount((o) => !o)}
                className="grid h-9 w-9 place-items-center rounded-full bg-amber-50 text-xs font-bold text-amber-700 hover:bg-amber-100"
              >
                {initials}
              </button>
              {account && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setAccount(false)} aria-hidden="true" />
                  <div className="absolute right-0 top-full z-40 mt-2 w-52 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
                    <div className="truncate text-sm font-semibold text-slate-900">{user?.name}</div>
                    <div className="mb-2 truncate text-xs text-slate-500">{user?.role ?? 'tanpa role'}</div>
                    <button
                      type="button"
                      onClick={logout}
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                    >
                      Keluar
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <nav aria-label="Menu utama" className="flex overflow-x-auto border-b border-slate-200 sm:px-3">
          {sectionLinks
            .filter((l) => can(l.permission))
            .map((l) => (
              <NavLink
                key={l.path}
                to={l.path}
                aria-current={l === active ? 'page' : undefined}
                className={() =>
                  `flex min-h-12 flex-1 items-center justify-center whitespace-nowrap border-b-[3px] px-2 text-sm font-semibold sm:flex-none sm:px-5 ${
                    l === active
                      ? 'border-amber-500 text-amber-700'
                      : 'border-transparent text-slate-500 hover:text-slate-900'
                  }`
                }
              >
                <span className="sm:hidden">{SHORT_LABEL[l.label] ?? l.label}</span>
                <span className="hidden sm:inline">{l.label}</span>
              </NavLink>
            ))}
        </nav>
      </div>

      <main className="min-w-0 flex-1 p-4 sm:p-6">
        {loading && <p className="mb-3 text-sm text-slate-500">Memuat data...</p>}
        {error && (
          <p role="alert" className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
            Gagal memuat data aset: {error}
          </p>
        )}
        <Outlet />
      </main>
    </div>
  )
}
