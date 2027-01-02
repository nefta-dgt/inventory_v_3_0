// Status is kept per item. ordered is derived from PO data. received and completed are derived from goods received
// data: both mean the full quantity has arrived, received without a PO and completed with one.
export type ItemStatus = 'pending' | 'on_purchasing' | 'ordered' | 'received' | 'completed' | 'rejected' | 'cancelled' | 'closed'

// What the user fills in for one item
export interface ItemDraft {
  id: string // row key in the form
  sku: string // optional
  name: string
  unit: string
  qty: string
  pic: string
  department: string
  object: string
}

export interface Item extends ItemDraft {
  status: ItemStatus
  decidedBy: string
  decidedAt: string // ISO time; for an accepted item this is the forwarded date
  purchaseBy: string
  rejectReason: string
  closedBy: string
  closedAt: string
  closeReason: string
  // From the Purchase Order module. Prices are never sent here.
  poId: string // the active PO
  cancellations: { poId: string; reason: string; at: string }[] // earlier POs that were cancelled
  unavailable: { reason: string; at: string } | null // Purchasing cannot get the item
}

export interface PurchaseRequest {
  prId: string
  no: string
  requester: string
  isOwner: boolean
  createdAt: string // ISO time
  purpose: string
  version: string // changes with every change to the request
  items: Item[]
}

export interface Draft {
  purpose: string
  items: ItemDraft[]
}

export interface FormOptions {
  skus: { sku_id: string; sku_name: string; uom: string | null }[]
  employees: string[] // suggestions for PIC; any other name can be typed
  departments: string[]
}

// The requester can add items and change the purpose until the PR Admin has decided on any item.
export const isOpenForChanges = ({ items }: PurchaseRequest) =>
  items.some((i) => i.status === 'pending') && items.every((i) => i.status === 'pending' || i.status === 'cancelled')

export const departmentLabel = (d: string) => d.charAt(0).toUpperCase() + d.slice(1)

export const newItem = (): ItemDraft => ({ id: crypto.randomUUID?.() ?? Math.random().toString(36).slice(2), sku: '', name: '', unit: '', qty: '', pic: '', department: '', object: '' })

// Unique values across all items, for the request summary
export const unique = (values: string[]) => [...new Set(values)].join(', ')

// Which requests belong to a tab is decided by the API.
export type TabKey = 'all' | 'active' | 'finished' | 'review' | 'purchasing'
interface Tab {
  key: TabKey
  label: string
}

export const mineTabs: Tab[] = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'finished', label: 'Finished' },
]
export const adminTabs: Tab[] = [
  { key: 'review', label: 'To Review' },
  { key: 'purchasing', label: 'On Purchasing' },
  { key: 'finished', label: 'Finished' },
  { key: 'all', label: 'All' },
]
