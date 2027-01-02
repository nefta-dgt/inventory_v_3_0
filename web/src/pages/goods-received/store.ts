import { api } from '../../api'
import type { NewReceipt, Receipt, Vendor, WaitingItem } from './data'

// Everything the pages need from /api/goods-received.

const BASE = '/goods-received'

interface Page<T> {
  rows: T[]
  total: number
}

interface ApiItem {
  prd_id: string
  pr_no: string
  requester: string
  item_name: string
  qty: number
  received: number
  unit: string
  decided_at: string
  po_id: string | null
  vendor_id: string | null
  vendor_name: string | null
  unavailable: string | null
}

interface ApiReceipt {
  gr_id: string
  vendor_name: string | null
  received_date: string
  delivery_note_no: string | null
  remarks: string | null
  created_by: string
  created_at: string
  voided: { by: string; at: string; reason: string } | null
  items: { grd_id: string; pr_no: string; po_id: string | null; item_name: string; qty: number; unit: string; remarks: string | null }[]
  photos: { photo_id: string }[]
}

const receiptFromApi = (r: ApiReceipt): Receipt => ({
  grId: r.gr_id,
  vendorName: r.vendor_name ?? '',
  receivedDate: r.received_date,
  deliveryNoteNo: r.delivery_note_no ?? '',
  remarks: r.remarks ?? '',
  createdBy: r.created_by,
  createdAt: r.created_at,
  voided: r.voided,
  items: r.items.map((i) => ({ grdId: i.grd_id, prNo: i.pr_no, poId: i.po_id ?? '', name: i.item_name, qty: i.qty, unit: i.unit, remarks: i.remarks ?? '' })),
  photos: r.photos.map((p) => ({ photoId: p.photo_id, url: `/api${BASE}/photos/${p.photo_id}` })),
})

// selected: items in the form. missing: those of them that can no longer be received.
export async function listWaiting({ q, page, selected }: { q: string; page: number; selected: string[] }) {
  const query = new URLSearchParams({ q, page: String(page), selected: selected.join() })
  const result = await api<Page<ApiItem> & { missing: string[] }>(`${BASE}/items?${query}`)
  const rows = result.rows.map(
    (i): WaitingItem => ({
      prdId: i.prd_id,
      prNo: i.pr_no,
      requester: i.requester,
      name: i.item_name,
      qty: i.qty,
      received: i.received,
      unit: i.unit,
      decidedAt: i.decided_at,
      poId: i.po_id ?? '',
      vendorId: i.vendor_id ?? '',
      vendorName: i.vendor_name ?? '',
      unavailable: i.unavailable ?? '',
    }),
  )
  return { ...result, rows }
}

export async function listVendors(): Promise<Vendor[]> {
  const vendors = await api<{ vendor_id: string; vendor_name: string }[]>(`${BASE}/vendors`)
  return vendors.map((v) => ({ id: v.vendor_id, name: v.vendor_name }))
}

export interface ReceiptFilters {
  q: string
  status: '' | 'active' | 'voided'
  from: string
  to: string
}

export async function listReceipts(filters: ReceiptFilters, page: number): Promise<Page<Receipt>> {
  const { rows, total } = await api<Page<ApiReceipt>>(`${BASE}?${new URLSearchParams({ ...filters, page: String(page) })}`)
  return { rows: rows.map(receiptFromApi), total }
}

const path = (grId: string) => `${BASE}/${encodeURIComponent(grId)}`

function withPhotos(photos: Blob[]) {
  const form = new FormData()
  photos.forEach((p) => form.append('photos', p))
  return form
}

export const getReceipt = async (grId: string) => receiptFromApi(await api<ApiReceipt>(path(grId)))

// The record and its photos are saved together, or not at all.
export async function createReceipt(d: NewReceipt, photos: Blob[]): Promise<Receipt> {
  const body = withPhotos(photos)
  body.set(
    'data',
    JSON.stringify({
      vendor_id: d.vendorId,
      received_date: d.receivedDate,
      delivery_note_no: d.deliveryNoteNo,
      remarks: d.remarks,
      items: d.items.map((i) => ({ prd_id: i.prdId, decided_at: i.decidedAt, received_before: i.receivedBefore, qty: i.qty, remarks: i.remarks })),
    }),
  )
  return receiptFromApi(await api<ApiReceipt>(BASE, { method: 'POST', body }))
}

export const addPhotos = (grId: string, photos: Blob[]) => api(`${path(grId)}/photos`, { method: 'POST', body: withPhotos(photos) })
export const voidReceipt = (grId: string, reason: string) => api(`${path(grId)}/void`, { method: 'POST', body: { reason } })
