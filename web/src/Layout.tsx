import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './auth'
import { isMenuGroup, menu, menuLinks } from './menu'
import type { MenuGroup, MenuLink } from './menu'
import NotificationBell from './NotificationBell'

const STORAGE_KEY = 'sidebar-mini'

function readMini(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function writeMini(v: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, v ? '1' : '0')
  } catch {
    // abaikan: hanya kenyamanan
  }
}

const icon = 'h-[18px] w-[18px] shrink-0'
const svgProps = {
  viewBox: '0 0 20 20',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className: icon,
}

function SidebarIcon({ label }: { label: string }) {
  const d: Record<string, string> = {
    'Purchase Request':
      'M6 3.75h8A1.75 1.75 0 0115.75 5.5v10.75a1.75 1.75 0 01-1.75 1.75H6a1.75 1.75 0 01-1.75-1.75V5.5A1.75 1.75 0 016 3.75zM7.5 8h5M7.5 11.5h5M7.5 15h3',
    'Purchase Order':
      'M3 4h2l1.6 8.2a1 1 0 001 .8h7a1 1 0 001-.76L17 7H6M8 16.5a.75.75 0 100-1.5.75.75 0 000 1.5zM14 16.5a.75.75 0 100-1.5.75.75 0 000 1.5z',
    'Goods Received':
      'M3 6.5h10v8H3zM13 9h3l1.5 2.5v3H13M6 16a1.2 1.2 0 100-2.4A1.2 1.2 0 006 16zM14.5 16a1.2 1.2 0 100-2.4 1.2 1.2 0 000 2.4z',
    Inventory: 'M3.5 6.5L10 3l6.5 3.5v7L10 17l-6.5-3.5v-7zM3.5 6.5L10 10m0 0l6.5-3.5M10 10v7',
    Maintenance:
      'M12.5 4.5a3.5 3.5 0 00-4.6 4.6L4 13l3 3 3.9-3.9a3.5 3.5 0 004.6-4.6l-2 2-1.5-1.5 2-2z',
  }
  return (
    <svg {...svgProps} aria-hidden="true">
      <path d={d[label] ?? d.Maintenance} />
    </svg>
  )
}

const rowClass = (active: boolean) =>
  `flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition ${
    active
      ? 'bg-blue-50 font-semibold text-blue-600'
      : 'font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900'
  }`

// Link yang paling cocok dengan path saat ini (path terpanjang), supaya
// /purchasing/purchase-order/new tetap menyorot "Purchase Order List".
function findActive(pathname: string): MenuLink | undefined {
  return menuLinks
    .filter((l) => pathname === l.path || pathname.startsWith(l.path + '/'))
    .sort((a, b) => b.path.length - a.path.length)[0]
}

function Group({
  group,
  active,
  mini,
  open,
  onToggle,
  closeMobile,
}: {
  group: MenuGroup
  active: MenuLink | undefined
  mini: boolean
  open: boolean
  onToggle: () => void
  closeMobile: () => void
}) {
  const hasActive = group.children.some((c) => c === active)
  return (
    <div className="group relative">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className={`${rowClass(false)} ${hasActive ? '!text-blue-600 font-semibold' : ''} ${mini ? 'md:justify-center md:px-0' : ''}`}
      >
        <SidebarIcon label={group.label} />
        <span className={`flex-1 ${mini ? 'md:hidden' : ''}`}>{group.label}</span>
        <svg
          viewBox="0 0 14 14"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-90' : ''} ${mini ? 'md:hidden' : ''}`}
          aria-hidden="true"
        >
          <path d="M5 3l4 4-4 4" />
        </svg>
      </button>

      <div
        className={`${open ? 'block' : 'hidden'} ml-[21px] mt-0.5 space-y-0.5 border-l border-slate-200 pl-2.5 ${
          mini
            ? 'md:absolute md:left-full md:top-0 md:z-40 md:ml-0 md:hidden md:min-w-48 md:rounded-xl md:border md:bg-white md:p-1.5 md:shadow-lg md:group-hover:block'
            : ''
        }`}
      >
        {group.children.map((l) => (
          <NavLink
            key={l.path}
            to={l.path}
            onClick={closeMobile}
            className={() => `${rowClass(l === active)} !py-1.5 !text-[13px]`}
          >
            {l.label}
          </NavLink>
        ))}
      </div>
    </div>
  )
}

export default function Layout() {
  const { user, logout, can } = useAuth()
  const { pathname } = useLocation()
  const [drawer, setDrawer] = useState(false)
  const [mini, setMini] = useState(readMini)
  const [toggled, setToggled] = useState<Record<string, boolean>>({})
  const closeMobile = () => setDrawer(false)

  const active = findActive(pathname)
  const activeGroup = menu.find((e): e is MenuGroup => isMenuGroup(e) && e.children.some((c) => c === active))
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
          aria-label="Buka menu"
          aria-expanded={drawer}
          onClick={() => setDrawer((o) => !o)}
          className="rounded-lg border border-slate-300 px-2.5 py-1 text-lg leading-none hover:bg-slate-100 md:hidden"
        >
          ☰
        </button>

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
            aria-label={mini ? 'Lebarkan menu' : 'Ciutkan menu'}
            className={`mb-2 hidden items-center gap-2.5 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100 md:flex ${mini ? 'md:justify-center md:px-0' : ''}`}
          >
            <span className="text-lg leading-none">☰</span>
            <span className={miniHide}>Ciutkan menu</span>
          </button>

          <nav aria-label="Menu utama" className="space-y-1">
            <div
              className={`px-3 pb-1.5 pt-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 ${miniHide}`}
            >
              Menu Utama
            </div>
            {menu.map((entry) => {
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
                <div className="truncate text-[11px] text-slate-500">{user?.role ?? 'tanpa role'}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              className={`mt-2 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 ${miniHide}`}
            >
              Keluar
            </button>
            {mini && (
              <div className="absolute bottom-0 left-full z-40 hidden min-w-48 rounded-xl border border-slate-200 bg-white p-3 shadow-lg md:group-hover:block">
                <div className="text-sm font-semibold text-slate-900">{user?.name}</div>
                <div className="mb-2 text-xs text-slate-500">{user?.role ?? 'tanpa role'}</div>
                <button
                  type="button"
                  onClick={logout}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  Keluar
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
