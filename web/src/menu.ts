// Menu sidebar. `permission` dipakai untuk menampilkan/menyembunyikan menu saja;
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

// Tab di dalam halaman Purchase Order (dipakai PurchaseOrderLayout).
export const purchaseOrderTabs: MenuLink[] = [
  { label: 'Purchase Order List', path: '/purchase-order', permission: 'purchase_order:view' },
  { label: 'Vendor', path: '/vendor', permission: 'master_data:view' },
]

export const menu: MenuEntry[] = [
  {
    label: 'Purchase Request',
    children: [
      { label: 'List PR', path: '/purchase-request', permission: 'purchase_request:view' },
      { label: 'Report PR', path: '/purchase-request/report', permission: 'purchase_request:view' },
    ],
  },
  {
    label: 'Purchase Order',
    children: purchaseOrderTabs,
  },
  {
    label: 'Goods Received',
    children: [
      { label: 'Goods Received Notes', path: '/goods-received/notes', permission: 'goods_received:view' },
      { label: 'Goods Received', path: '/goods-received', permission: 'goods_received:view' },
      { label: 'GRC Report', path: '/goods-received/report', permission: 'goods_received:view' },
    ],
  },
  { label: 'Inventory', path: '/inventory', permission: 'stock:view' },
  { label: 'Maintenance', path: '/maintenance', permission: 'expenses_maintenance:view' },
]

// Semua link (diratakan), dipakai App.tsx untuk membuat Route dan untuk redirect index.
export const menuLinks: MenuLink[] = menu.flatMap((entry) => (isMenuGroup(entry) ? entry.children : [entry]))
