import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth'
import { isMenuGroup } from '../menu'
import type { MenuGroup, MenuLink } from '../menu'
import NotificationBell from '../NotificationBell'
import { menuForSection, sectionOfPath, sections, SWITCH_MENU_PERMISSION } from '../sections'
import { findActive, Group, readMini, rowClass, SectionSwitcher, SidebarIcon, writeMini } from './shared'

// Layout terang: dipakai bagian Purchasing (/purchasing/*), Purchase Request (/purchase-request*),
// dan Goods Received (/goods-received*).
// File ini sengaja terpisah dari layout bagian lain supaya tampilannya bisa diubah sendiri.
export default function PurchasingLayout({ sectionKey }: { sectionKey: 'purchasing' | 'purchase-request' | 'goods-received' }) {
  // Menu bagian ini saja. Grup dipangkas ke link milik bagian ini.
  const sectionMenu = menuForSection(sectionKey).map((e) =>
    isMenuGroup(e) ? { ...e, children: e.children.filter((l) => sectionOfPath(l.path)?.key === sectionKey) } : e,
  )
  const sectionLinks: MenuLink[] = sectionMenu.flatMap((e) => (isMenuGroup(e) ? e.children : [e]))

  const { user, logout, can } = useAuth()
  const { pathname } = useLocation()
  const [drawer, setDrawer] = useState(false)
  const [mini, setMini] = useState(readMini)
  const [toggled, setToggled] = useState<Record<string, boolean>>({})
  const closeMobile = () => setDrawer(false)

  const canSwitch = can(SWITCH_MENU_PERMISSION)
  const section = sections.find((s) => s.key === sectionKey)

  const active = findActive(sectionLinks, pathname)
  const activeGroup = sectionMenu.find((e): e is MenuGroup => isMenuGroup(e) && e.children.some((c) => c === active))
  const crumb = active ? (activeGroup ? `${activeGroup.label} / ${active.label}` : active.label) : ''

  const toggleMini = () =>
    setMini((m) => {
      writeMini(!m)
      return !m
    })

  const initials = (user?.name ?? 'U').slice(0, 2).toUpperCase()
  const miniHide = mini ? 'md:hidden' : ''

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-5">
        <button
          type="button"
          aria-label="Open menu"
          aria-expanded={drawer}
          onClick={() => setDrawer((o) => !o)}
          className="rounded-lg border border-slate-300 px-2.5 py-1 text-lg leading-none hover:bg-slate-100 md:hidden"
        >
          ☰
        </button>

        {canSwitch && <SectionSwitcher current={section} />}

        {crumb && (
          <nav aria-label="Breadcrumb" className="hidden min-w-0 truncate text-sm text-slate-500 md:block">
            {activeGroup && <span>{activeGroup.label} / </span>}
            <span className="font-medium text-slate-900">{active?.label}</span>
          </nav>
        )}

        <div className="ml-auto flex items-center gap-4">
          <NotificationBell />
          <div className="flex items-center gap-2.5 border-l border-slate-200 pl-4">
            <div className="text-right leading-tight">
              <div className="text-sm font-bold tracking-tight text-slate-900">Inventory v3.0</div>
              <div className="hidden text-[11px] font-medium text-slate-500 sm:block">PT Nefta Pompa Betonindo</div>
            </div>
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-xs font-extrabold text-white shadow-sm">
              IN
            </div>
          </div>
        </div>
      </header>

      <div className="flex flex-1">
        {drawer && (
          <div className="fixed inset-0 top-14 z-10 bg-slate-900/25 md:hidden" onClick={closeMobile} aria-hidden="true" />
        )}

        <aside
          className={`fixed bottom-0 left-0 top-14 z-20 flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white p-3 transition-transform md:sticky md:bottom-auto md:h-[calc(100vh-3.5rem)] md:translate-x-0 md:transition-[width] ${
            drawer ? 'translate-x-0' : '-translate-x-full'
          } ${mini ? 'md:w-16 md:p-2 md:overflow-visible' : 'md:w-60'} overflow-y-auto`}
        >
          <button
            type="button"
            onClick={toggleMini}
            aria-label={mini ? 'Expand menu' : 'Collapse menu'}
            className={`mb-2 hidden items-center gap-2.5 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100 md:flex ${mini ? 'md:justify-center md:px-0' : ''}`}
          >
            <span className="text-lg leading-none">☰</span>
            <span className={miniHide}>Collapse menu</span>
          </button>

          <nav aria-label="Main menu" className="space-y-1">
            <div
              className={`px-3 pb-1.5 pt-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 ${miniHide}`}
            >
              Main Menu
            </div>
            {sectionMenu.map((entry) => {
              if (isMenuGroup(entry)) {
                const children = entry.children.filter((l) => can(l.permission))
                if (children.length === 0) return null
                const group = { ...entry, children }
                const hasActive = children.some((c) => c === active)
                return (
                  <Group
                    key={entry.label}
                    group={group}
                    active={active}
                    mini={mini}
                    open={toggled[entry.label] ?? hasActive}
                    onToggle={() =>
                      setToggled((t) => ({ ...t, [entry.label]: !(t[entry.label] ?? hasActive) }))
                    }
                    closeMobile={closeMobile}
                  />
                )
              }
              if (!can(entry.permission)) return null
              return (
                <NavLink
                  key={entry.path}
                  to={entry.path}
                  onClick={closeMobile}
                  className={() => `${rowClass(entry === active)} ${mini ? 'md:justify-center md:px-0' : ''}`}
                >
                  <SidebarIcon label={entry.label} />
                  <span className={miniHide}>{entry.label}</span>
                </NavLink>
              )
            })}
          </nav>

          <div className="group relative mt-auto border-t border-slate-200 pt-3">
            <div className={`flex items-center gap-2.5 px-1 ${mini ? 'md:justify-center md:px-0' : ''}`}>
              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-600">
                {initials}
              </div>
              <div className={`min-w-0 text-left text-xs leading-tight ${miniHide}`}>
                <div className="truncate font-semibold text-slate-900">{user?.name}</div>
                <div className="truncate text-[11px] text-slate-500">{user?.role ?? 'no role'}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              className={`mt-2 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 ${miniHide}`}
            >
              Sign out
            </button>
            {mini && (
              <div className="absolute bottom-0 left-full z-40 hidden min-w-48 rounded-xl border border-slate-200 bg-white p-3 shadow-lg md:group-hover:block">
                <div className="text-sm font-semibold text-slate-900">{user?.name}</div>
                <div className="mb-2 text-xs text-slate-500">{user?.role ?? 'no role'}</div>
                <button
                  type="button"
                  onClick={logout}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  Sign out
                </button>
              </div>
            )}
          </div>
        </aside>

        <main className="min-w-0 flex-1 p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
