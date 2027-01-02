import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth'
import { isMenuGroup } from '../menu'
import type { MenuEntry, MenuGroup, MenuLink } from '../menu'
import NotificationBell from '../NotificationBell'
import { menuForSection, sectionOfPath, sections, SWITCH_MENU_PERMISSION } from '../sections'
import { findActive, SectionSwitcher, SidebarIcon } from './shared'

// Layout bagian Inventory (mockup I2: icon rail gelap): dipakai semua halaman /inventory/* dan /maintenance.
// Seluruh tampilan gelap; menu berupa ikon besar di rail kiri. Grup menu membuka panel kecil di samping rail.
const SECTION = 'inventory' as const

const sectionMenu: MenuEntry[] = menuForSection(SECTION).map((e) =>
  isMenuGroup(e) ? { ...e, children: e.children.filter((l) => sectionOfPath(l.path)?.key === SECTION) } : e,
)
const sectionLinks: MenuLink[] = sectionMenu.flatMap((e) => (isMenuGroup(e) ? e.children : [e]))

// Label pendek di bawah ikon rail (ruang rail sempit).
const shortLabel: Record<string, string> = {
  'Goods Received': 'Receive',
  Inventory: 'Stock',
  Maintenance: 'Maint.',
}

const railItem = (active: boolean) =>
  `flex w-[60px] flex-col items-center gap-1 rounded-xl py-2 text-[10px] font-semibold transition [&_svg]:h-[22px] [&_svg]:w-[22px] ${
    active ? 'bg-emerald-900 text-emerald-300' : 'text-slate-400 hover:bg-slate-900 hover:text-slate-100'
  }`

function RailGroup({ group, active }: { group: MenuGroup; active: MenuLink | undefined }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()
  const hasActive = group.children.some((c) => c === active)

  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={group.label}
        title={group.label}
        className={railItem(hasActive)}
      >
        <SidebarIcon label={group.label} />
        {shortLabel[group.label] ?? group.label}
      </button>
      {open && (
        <div className="absolute left-full top-0 z-40 ml-2 min-w-52 rounded-xl border border-slate-800 bg-slate-900 p-1.5 shadow-xl">
          <div className="px-2.5 pb-1.5 pt-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            {group.label}
          </div>
          {group.children.map((l) => (
            <NavLink
              key={l.path}
              to={l.path}
              className={`block rounded-lg px-2.5 py-2 text-sm ${
                l === active ? 'bg-emerald-500 font-semibold text-emerald-950' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              {l.label}
            </NavLink>
          ))}
        </div>
      )}
    </div>
  )
}

export default function InventoryLayout() {
  const { user, logout, can } = useAuth()
  const { pathname } = useLocation()
  const canSwitch = can(SWITCH_MENU_PERMISSION)
  const section = sections.find((s) => s.key === SECTION)

  const active = findActive(sectionLinks, pathname)
  const activeGroup = sectionMenu.find((e): e is MenuGroup => isMenuGroup(e) && e.children.some((c) => c === active))
  const initials = (user?.name ?? 'U').slice(0, 2).toUpperCase()

  return (
    <div className="flex min-h-screen bg-[#0b1220] text-slate-200">
      <aside className="sticky top-0 flex h-screen w-[72px] shrink-0 flex-col items-center gap-1.5 border-r border-slate-800 bg-slate-950 py-3.5">
        <div className="mb-3 grid h-[38px] w-[38px] place-items-center rounded-[10px] bg-emerald-500 text-xs font-extrabold text-emerald-950">
          IN
        </div>
        <nav aria-label="Inventory menu" className="flex flex-col items-center gap-1.5">
          {sectionMenu.map((entry) => {
            if (isMenuGroup(entry)) {
              const children = entry.children.filter((l) => can(l.permission))
              if (children.length === 0) return null
              return <RailGroup key={entry.label} group={{ ...entry, children }} active={active} />
            }
            if (!can(entry.permission)) return null
            return (
              <NavLink key={entry.path} to={entry.path} title={entry.label} className={railItem(entry === active)}>
                <SidebarIcon label={entry.label} />
                {shortLabel[entry.label] ?? entry.label}
              </NavLink>
            )
          })}
        </nav>

        <div className="group relative mt-auto">
          <button
            type="button"
            aria-label="Account"
            className="grid h-9 w-9 place-items-center rounded-full bg-emerald-900 text-xs font-bold text-emerald-300"
          >
            {initials}
          </button>
          <div className="absolute bottom-0 left-full z-40 ml-2 hidden min-w-48 rounded-xl border border-slate-800 bg-slate-900 p-3 shadow-xl group-hover:block group-focus-within:block">
            <div className="text-sm font-semibold text-white">{user?.name}</div>
            <div className="mb-2 text-xs text-slate-400">{user?.role ?? 'no role'}</div>
            <button
              type="button"
              onClick={logout}
              className="w-full rounded-lg border border-slate-700 px-3 py-1.5 text-sm font-medium text-slate-200 hover:bg-slate-800"
            >
              Sign out
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-[60px] items-center gap-4 border-b border-slate-800 bg-[#0b1220]/90 px-6 backdrop-blur">
          <div className="min-w-0">
            {activeGroup && <div className="text-[11px] font-medium text-slate-500">{activeGroup.label}</div>}
            <h1 className="truncate text-lg font-semibold text-white">{active?.label ?? 'Inventory'}</h1>
          </div>
          {canSwitch && <SectionSwitcher current={section} variant="dark" />}
          <div className="ml-auto [&>div>button]:border-slate-700 [&>div>button]:text-slate-300 [&>div>button:hover]:bg-slate-800">
            <NotificationBell />
          </div>
        </header>

        <main className="min-w-0 flex-1 p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
