// Bagian (section) aplikasi. Dipakai halaman pilih bagian, tombol Ganti bagian,
// dan untuk memfilter sidebar menurut bagian yang aktif.
import { menu, isMenuGroup } from './menu'
import type { MenuEntry, MenuLink } from './menu'

// Izin untuk membuka halaman pilih bagian dan tombol Ganti bagian.
// Kunci ini juga perlu ditambahkan ke PERM di API saat tahap backend.
export const SWITCH_MENU_PERMISSION = 'inventory:switch_menu'

export type SectionKey = 'purchase-request' | 'purchasing' | 'goods-received' | 'inventory' | 'assets'

export interface Section {
  key: SectionKey
  label: string
  description: string
  // Awalan path milik bagian ini.
  prefixes: string[]
  // Warna utama (hex), dipakai kartu dan penanda bagian.
  color: string
}

export const sections: Section[] = [
  {
    key: 'purchase-request',
    label: 'Purchase Request',
    description: 'Request items and track their status.',
    prefixes: ['/purchase-request', '/purchase-request-list'],
    color: '#8b5cf6',
  },
  {
    key: 'purchasing',
    label: 'Purchasing',
    description: 'Purchase Orders and Vendors.',
    prefixes: ['/purchasing'],
    color: '#3b82f6',
  },
  {
    key: 'goods-received',
    label: 'Goods Received',
    description: 'Record deliveries and delivery notes.',
    prefixes: ['/goods-received'],
    color: '#06b6d4',
  },
  {
    key: 'inventory',
    label: 'Inventory',
    description: 'Stock and maintenance.',
    prefixes: ['/inventory', '/maintenance'],
    color: '#10b981',
  },
  {
    key: 'assets',
    label: 'Assets',
    description: 'Asset SKUs, Initial Balance, and asset Stock Opname.',
    prefixes: ['/assets'],
    color: '#f59e0b',
  },
]

export function sectionOfPath(path: string): Section | undefined {
  return sections.find((s) => s.prefixes.some((p) => path === p || path.startsWith(p + '/')))
}

function entryLinks(entry: MenuEntry): MenuLink[] {
  return isMenuGroup(entry) ? entry.children : [entry]
}

// Entri menu milik suatu bagian. Grup ikut bila salah satu link-nya milik bagian itu.
export function menuForSection(key: SectionKey): MenuEntry[] {
  return menu.filter((e) => entryLinks(e).some((l) => sectionOfPath(l.path)?.key === key))
}

// Link pertama di bagian itu yang boleh dibuka user.
export function firstLinkOf(key: SectionKey, can: (perm: string) => boolean): MenuLink | undefined {
  return menuForSection(key)
    .flatMap(entryLinks)
    .find((l) => sectionOfPath(l.path)?.key === key && can(l.permission))
}

// Bagian yang dipilih selama sesi browser ini. Dihapus saat login/logout
// supaya setiap login menampilkan halaman pilih bagian lagi.
const STORAGE_KEY = 'active-section'

export function readChosenSection(): SectionKey | null {
  try {
    const v = sessionStorage.getItem(STORAGE_KEY)
    return sections.some((s) => s.key === v) ? (v as SectionKey) : null
  } catch {
    return null
  }
}

export function writeChosenSection(key: SectionKey | null) {
  try {
    if (key) sessionStorage.setItem(STORAGE_KEY, key)
    else sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // abaikan: hanya kenyamanan
  }
}
