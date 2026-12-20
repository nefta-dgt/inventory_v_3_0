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
}

export interface PurchaseRequest {
  prId: string
  no: string
  user: string // akun yang membuat request
  isOwner: boolean
  date: string // YYYY-MM-DD
  purpose: string
  remarks: string
  status: string // untuk saat ini selalu 'received'
  items: Item[]
}

export type Draft = Pick<PurchaseRequest, 'date' | 'purpose' | 'remarks' | 'items'>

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
  status: string
  lines: { prd_id: string; sku_id: string | null; item_description: string; qty: number; unit: string; remarks: string | null; request_by: string; requested_department: string }[]
}

export const fromApi = (r: ApiRequest): PurchaseRequest => ({
  prId: r.pr_id,
  no: r.pr_no,
  user: r.created_by,
  isOwner: r.is_owner,
  date: r.date,
  purpose: r.purchase_purpose ?? '',
  remarks: r.remarks ?? '',
  status: r.status,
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

export const newItem = (): Item => ({ id: Math.random().toString(36).slice(2), sku: '', name: '', unit: '', qty: '', remarks: '', requestBy: '', department: '' })

// Daftar unik nilai dari semua baris, untuk ringkasan PR
export const unique = (values: string[]) => [...new Set(values)].join(', ')
