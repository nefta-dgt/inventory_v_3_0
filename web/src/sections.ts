// Bagian (section) aplikasi. Dipakai halaman pilih bagian, tombol Ganti bagian,
// dan untuk memfilter sidebar menurut bagian yang aktif.
import { menu, isMenuGroup } from './menu'
import type { MenuEntry, MenuLink } from './menu'

// Izin untuk membuka halaman pilih bagian dan tombol Ganti bagian.
// Kunci ini juga perlu ditambahkan ke PERM di API saat tahap backend.
export const SWITCH_MENU_PERMISSION = 'inventory:switch_menu'

export type SectionKey = 'purchasing' | 'inventory' | 'assets'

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
    key: 'purchasing',
    label: 'Purchasing',
    description: 'Purchase Request, Purchase Order, dan Vendor.',
    prefixes: ['/purchasing'],
    color: '#3b82f6',
  },
  {
    key: 'inventory',
    label: 'Inventory',
    description: 'Goods Received, stok, dan maintenance.',
    prefixes: ['/inventory', '/maintenance'],
    color: '#10b981',
  },
  {
    key: 'assets',
    label: 'Assets',
    description: 'SKU aset, Initial Balance, dan Stock Opname aset.',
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
