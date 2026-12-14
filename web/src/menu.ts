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
  { label: 'Purchase Order List', path: '/purchasing/purchase-order', permission: 'purchase_order:view' },
  { label: 'Vendor', path: '/purchasing/vendor', permission: 'master_data:view' },
]

export const menu: MenuEntry[] = [
  {
    label: 'Purchase Request',
    children: [
      { label: 'List PR', path: '/purchasing/purchase-request', permission: 'purchase_request:view' },
      { label: 'Report PR', path: '/purchasing/purchase-request/report', permission: 'purchase_request:view' },
    ],
  },
  {
    label: 'Purchase Order',
    children: purchaseOrderTabs,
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
      { label: 'Form Initial Balance', path: '/assets/initial-balance', permission: 'asset:create' },
      { label: 'Riwayat', path: '/assets/initial-balance/history', permission: 'asset:view' },
    ],
  },
  { label: 'SKU Aset', path: '/assets/sku', permission: 'asset:view' },
  { label: 'Stock Opname Aset', path: '/assets/stock-opname', permission: 'asset:view' },
]

// Semua link (diratakan), dipakai App.tsx untuk membuat Route dan untuk redirect index.
export const menuLinks: MenuLink[] = menu.flatMap((entry) => (isMenuGroup(entry) ? entry.children : [entry]))
