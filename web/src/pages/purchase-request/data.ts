// Status is kept per item because one PR can serve several departments.
// The API currently sends submitted, forwarded, and rejected; the rest follow with PO and goods received.
export type ItemStatus = 'submitted' | 'forwarded' | 'ordered' | 'partial' | 'received' | 'handed_over' | 'rejected'

export interface Item {
  id: string // kunci baris di form
  prdId?: string // kosong untuk baris baru
  sku: string // boleh kosong
  name: string
  unit: string
  qty: string
  remarks: string
  requestBy: string
  department: string
  status: ItemStatus
  rejectReason: string
}

export interface PurchaseRequest {
  prId: string
  no: string
  user: string // akun yang membuat request
  isOwner: boolean
  date: string // YYYY-MM-DD
  purpose: string
  remarks: string
  items: Item[]
}

export type Draft = Pick<PurchaseRequest, 'date' | 'purpose' | 'remarks' | 'items'>

export type Decision = { action: 'forward' } | { action: 'reject'; reason: string }

export interface FormOptions {
  skus: { sku_id: string; sku_name: string; uom: string | null }[]
  departments: string[]
}

export interface ApiRequest {
  pr_id: string
  pr_no: string
  created_by: string
  is_owner: boolean
  date: string
  purchase_purpose: string | null
  remarks: string | null
  lines: { prd_id: string; sku_id: string | null; item_description: string; qty: number; unit: string; remarks: string | null; request_by: string; requested_department: string; status: ItemStatus; reject_reason: string | null }[]
}

export const fromApi = (r: ApiRequest): PurchaseRequest => ({
  prId: r.pr_id,
  no: r.pr_no,
  user: r.created_by,
  isOwner: r.is_owner,
  date: r.date,
  purpose: r.purchase_purpose ?? '',
  remarks: r.remarks ?? '',
  items: r.lines.map((l) => ({
    id: l.prd_id,
    prdId: l.prd_id,
    sku: l.sku_id ?? '',
    name: l.item_description,
    unit: l.unit,
    qty: String(l.qty),
    remarks: l.remarks ?? '',
    requestBy: l.request_by,
    department: l.requested_department,
    status: l.status,
    rejectReason: l.reject_reason ?? '',
  })),
})

export const toApi = (d: Draft) => ({
  date: d.date,
  purchase_purpose: d.purpose,
  remarks: d.remarks,
  lines: d.items.map((i) => ({
    prd_id: i.prdId,
    sku_id: i.sku.trim(),
    item_description: i.name,
    qty: Number(i.qty),
    unit: i.unit,
    remarks: i.remarks,
    request_by: i.requestBy,
    requested_department: i.department,
  })),
})

export const departmentLabel = (d: string) => d.charAt(0).toUpperCase() + d.slice(1)

export const newItem = (): Item => ({ id: Math.random().toString(36).slice(2), sku: '', name: '', unit: '', qty: '', remarks: '', requestBy: '', department: '', status: 'submitted', rejectReason: '' })

// Daftar unik nilai dari semua baris, untuk ringkasan PR
export const unique = (values: string[]) => [...new Set(values)].join(', ')

export type TabKey = 'all' | 'active' | 'done' | 'review' | 'purchasing' | 'incoming' | 'handover'
interface Tab {
  key: TabKey
  label: string
  statuses?: ItemStatus[] // kosong = semua
}

export const mineTabs: Tab[] = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active', statuses: ['submitted', 'forwarded', 'ordered', 'partial', 'received'] },
  { key: 'done', label: 'Completed', statuses: ['handed_over', 'rejected'] },
]
export const adminTabs: Tab[] = [
  { key: 'review', label: 'To Review', statuses: ['submitted'] },
  { key: 'purchasing', label: 'With Purchasing', statuses: ['forwarded'] },
  { key: 'incoming', label: 'Awaiting Goods', statuses: ['ordered', 'partial'] },
  { key: 'handover', label: 'Ready for Handover', statuses: ['received'] },
  { key: 'all', label: 'All' },
]
// PR masuk tab bila salah satu barangnya cocok.
// Completed is the exception: every item must be finished, otherwise the PR is still active.
export const inTab = ({ items }: PurchaseRequest, { key, statuses }: Tab) => {
  if (!statuses) return true
  const matches = (i: Item) => statuses.includes(i.status)
  return key === 'done' ? items.every(matches) : items.some(matches)
}

// Request terkunci begitu salah satu barangnya diproses admin.
export const isEditable = (r: PurchaseRequest) => r.isOwner && r.items.every((i) => i.status === 'submitted')
