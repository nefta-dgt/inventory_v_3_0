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

export const menu: MenuEntry[] = [
  {
    label: 'Purchase Request',
    children: [
      { label: 'My Requests', path: '/purchase-request', permission: 'purchase_request:view' },
      { label: 'Purchase Request List', path: '/purchase-request-list', permission: 'purchase_request:view_all' },
    ],
  },
  {
    label: 'Purchase Order',
    children: [
      { label: 'PO Request List', path: '/purchasing/request-list', permission: 'purchase_order:view' },
      { label: 'Purchase Order List', path: '/purchasing/purchase-order', permission: 'purchase_order:view' },
      { label: 'PO Payment', path: '/purchasing/payment', permission: 'purchase_order:payment' },
      { label: 'PO Report', path: '/purchasing/report', permission: 'purchase_order:report' },
    ],
  },
  {
    label: 'Master Data',
    children: [
      { label: 'Vendor', path: '/purchasing/vendor', permission: 'purchasing_master:manage' },
      { label: 'Owner', path: '/purchasing/owner', permission: 'purchasing_master:manage' },
      { label: 'Ship To', path: '/purchasing/ship-to', permission: 'purchasing_master:manage' },
      { label: 'Cost of Accounting', path: '/purchasing/cost-of-accounting', permission: 'purchasing_master:manage' },
    ],
  },
  {
    label: 'Goods Received',
    children: [
      { label: 'Goods Received Notes', path: '/inventory/goods-received/notes', permission: 'goods_received:view' },
      { label: 'Goods Received', path: '/inventory/goods-received', permission: 'goods_received:view' },
      { label: 'GRC Report', path: '/inventory/goods-received/report', permission: 'goods_received:view' },
    ],
  },
  { label: 'Inventory', path: '/inventory/stock', permission: 'stock:view' },
  { label: 'Maintenance', path: '/maintenance', permission: 'expenses_maintenance:view' },
  // Section assets. Kunci izin asset:* belum ada di PERM API (ditambahkan saat tahap backend).
  {
    label: 'Initial Balance',
    children: [
      { label: 'Initial Stock', path: '/assets/initial-balance', permission: 'asset:create' },
      { label: 'Assets Movement', path: '/assets/initial-balance/history', permission: 'asset:view' },
    ],
  },
  { label: 'SKU Assets', path: '/assets/sku', permission: 'asset:view' },
]

// Semua link (diratakan), dipakai App.tsx untuk membuat Route dan untuk redirect index.
export const menuLinks: MenuLink[] = menu.flatMap((entry) => (isMenuGroup(entry) ? entry.children : [entry]))
