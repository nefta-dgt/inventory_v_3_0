// Komponen yang dipakai bersama oleh PurchasingLayout dan InventoryLayout.
// Tampilan utama (header, sidebar, warna) ada di file layout masing-masing.
import { useEffect, useRef, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'
import type { MenuGroup, MenuLink } from '../menu'
import { firstLinkOf, sections, writeChosenSection } from '../sections'
import type { Section } from '../sections'

// Tombol "Ganti bagian" di header. Hanya dirender untuk user dengan izin inventory:switch_menu.
export function SectionSwitcher({
  current,
  variant = 'light',
}: {
  current: Section | undefined
  variant?: 'light' | 'dark'
}) {
  const { can } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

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

  const go = (s: Section) => {
    const target = firstLinkOf(s.key, can)
    setOpen(false)
    if (!target) return
    writeChosenSection(s.key)
    navigate(target.path)
  }

  const dot = (color: string) => (
    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} aria-hidden="true" />
  )

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-sm font-medium ${
          variant === 'dark'
            ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
        }`}
      >
        {current && (
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold"
            style={{ background: `${current.color}1a`, color: current.color }}
          >
            {dot(current.color)}
            {current.label}
          </span>
        )}
        <span className="hidden sm:inline">Switch section</span>
        <span aria-hidden="true" className="text-xs">▾</span>
      </button>
      {open && (
        <div
          role="menu"
          className="absolute left-0 top-full z-40 mt-2 w-60 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
        >
          {sections
            .filter((s) => firstLinkOf(s.key, can))
            .map((s) => (
              <button
                key={s.key}
                type="button"
                role="menuitem"
                onClick={() => go(s)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-slate-100 ${
                  s.key === current?.key ? 'bg-slate-50 font-semibold' : ''
                }`}
              >
                {dot(s.color)}
                <span className="flex-1">{s.label}</span>
                {s.key === current?.key && <span className="text-slate-400">✓</span>}
              </button>
            ))}
          <div className="my-1.5 border-t border-slate-200" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              navigate('/menu')
            }}
            className="w-full rounded-lg px-2.5 py-2 text-left text-sm text-slate-500 hover:bg-slate-100"
          >
            Back to section selection
          </button>
        </div>
      )}
    </div>
  )
}

const STORAGE_KEY = 'sidebar-mini'

export function readMini(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function writeMini(v: boolean) {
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

export function SidebarIcon({ label }: { label: string }) {
  const d: Record<string, string> = {
    'Purchase Request':
      'M6 3.75h8A1.75 1.75 0 0115.75 5.5v10.75a1.75 1.75 0 01-1.75 1.75H6a1.75 1.75 0 01-1.75-1.75V5.5A1.75 1.75 0 016 3.75zM7.5 8h5M7.5 11.5h5M7.5 15h3',
    'Purchase Order':
      'M3 4h2l1.6 8.2a1 1 0 001 .8h7a1 1 0 001-.76L17 7H6M8 16.5a.75.75 0 100-1.5.75.75 0 000 1.5zM14 16.5a.75.75 0 100-1.5.75.75 0 000 1.5z',
    'Master Data': 'M4 5.5c0-1.1 2.7-2 6-2s6 .9 6 2-2.7 2-6 2-6-.9-6-2zM4 5.5v9c0 1.1 2.7 2 6 2s6-.9 6-2v-9M4 10c0 1.1 2.7 2 6 2s6-.9 6-2',
    'Goods Received':
      'M3 6.5h10v8H3zM13 9h3l1.5 2.5v3H13M6 16a1.2 1.2 0 100-2.4A1.2 1.2 0 006 16zM14.5 16a1.2 1.2 0 100-2.4 1.2 1.2 0 000 2.4z',
    Inventory: 'M3.5 6.5L10 3l6.5 3.5v7L10 17l-6.5-3.5v-7zM3.5 6.5L10 10m0 0l6.5-3.5M10 10v7',
    'Initial Balance': 'M5 3.75h7l3 3v9.5a1 1 0 01-1 1H5a1 1 0 01-1-1V4.75a1 1 0 011-1zM7 10h6M7 13h6M10 7.5v5',
    'SKU Assets': 'M4 4.5h5.5l6.5 6.5-5 5-6.5-6.5V4.5zM7 7.5h.01',
    'Asset Stock Opname': 'M5.5 4h9a1 1 0 011 1v11a1 1 0 01-1 1h-9a1 1 0 01-1-1V5a1 1 0 011-1zM7.5 8l1 1 2-2M7.5 12.5l1 1 2-2M12 8.5h1.5M12 13h1.5',
    Maintenance:
      'M12.5 4.5a3.5 3.5 0 00-4.6 4.6L4 13l3 3 3.9-3.9a3.5 3.5 0 004.6-4.6l-2 2-1.5-1.5 2-2z',
  }
  return (
    <svg {...svgProps} aria-hidden="true">
      <path d={d[label] ?? d.Maintenance} />
    </svg>
  )
}

export const rowClass = (active: boolean) =>
  `flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition ${
    active
      ? 'bg-blue-50 font-semibold text-blue-600'
      : 'font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900'
  }`

// Link yang paling cocok dengan path saat ini (path terpanjang), supaya
// /purchasing/purchase-order/:poId tetap menyorot "Purchase Order List".
export function findActive(links: MenuLink[], pathname: string): MenuLink | undefined {
  return links
    .filter((l) => pathname === l.path || pathname.startsWith(l.path + '/'))
    .sort((a, b) => b.path.length - a.path.length)[0]
}

export function Group({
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

