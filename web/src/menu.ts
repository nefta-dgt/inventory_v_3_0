// Menu utama sidebar. `permission` dipakai untuk menampilkan/menyembunyikan menu saja;
// pengaman sebenarnya ada di API (requirePermission).
export interface MenuLink {
  label: string
  path: string
  permission: string
}

export interface MenuGroup {
  label: string
  children: MenuLink[]
}

export type MenuEntry = MenuLink | MenuGroup

export function isMenuGroup(entry: MenuEntry): entry is MenuGroup {
  return 'children' in entry
}

export const purchaseOrderTabs: MenuLink[] = [
  { label: 'Purchase Request List', path: '/purchase-request', permission: 'purchase_request:view' },
  { label: 'Purchase Order List', path: '/purchase-order', permission: 'purchase_order:view' },
  { label: 'Vendor', path: '/vendor', permission: 'master_data:view' },
]

export const menu: MenuEntry[] = [
  {
    label: 'Purchase Order',
    children: purchaseOrderTabs,
  },
  { label: 'Inventory', path: '/inventory', permission: 'stock:view' },
  { label: 'Maintenance', path: '/maintenance', permission: 'expenses_maintenance:view' },
]

// Semua link (diratakan), dipakai App.tsx untuk membuat Route dan untuk redirect index.
export const menuLinks: MenuLink[] = menu.flatMap((entry) => (isMenuGroup(entry) ? entry.children : [entry]))
