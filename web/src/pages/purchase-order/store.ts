import { api } from '../../api'
import type { MasterKind, MasterRow } from '../purchasing-master/data'
import type { FormOptions, LogEntry, Note, Order, OrderDraft, OrderHeader, OrderStatus, OrderSummary, Payment, PaymentStatus, RequestGroup } from './data'

// Everything the pages need from /api/purchasing. Names from the API are translated here only.

const BASE = '/purchasing'
const get = <T,>(path: string, params: Record<string, string | number> = {}) => {
  const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '').map(([k, v]) => [k, String(v)]))
  return api<T>(`${BASE}${path}${query.size ? `?${query}` : ''}`)
}
const send = <T,>(method: string, path: string, body?: unknown) => api<T>(`${BASE}${path}`, { method, body })
const at = (...parts: string[]) => parts.map((p) => `/${encodeURIComponent(p)}`).join('')

interface Page<T> {
  rows: T[]
  total: number
}
const pageOf = <A, T>({ rows, total }: Page<A>, fromApi: (row: A) => T): Page<T> => ({ rows: rows.map(fromApi), total })

// ---- PO Request List ----

interface ApiGroup {
  pr_id: string
  pr_no: string
  requester: string
  purchase_purpose: string
  items: {
    prd_id: string
    sku_id: string | null
    item_name: string
    qty: number
    unit: string
    pic: string
    department: string
    object: string
    decided_at: string
    unavailable: Note | null
    cancellations: (Note & { po_id: string })[]
  }[]
}

const groupFromApi = (g: ApiGroup): RequestGroup => ({
  prId: g.pr_id,
  prNo: g.pr_no,
  requester: g.requester,
  purpose: g.purchase_purpose,
  items: g.items.map((i) => ({
    prdId: i.prd_id,
    sku: i.sku_id ?? '',
    name: i.item_name,
    qty: i.qty,
    unit: i.unit,
    pic: i.pic,
    department: i.department,
    object: i.object,
    decidedAt: i.decided_at,
    unavailable: i.unavailable,
    cancellations: i.cancellations.map(({ po_id, ...note }) => ({ ...note, poId: po_id })),
  })),
})

// selected: items already in the form. missing: those of them that can no longer be ordered.
export async function listRequestItems({ q, page, selected }: { q: string; page: number; selected: string[] }) {
  const result = await get<Page<ApiGroup> & { missing: string[] }>('/request-items', { q, page, selected: selected.join() })
  return { ...pageOf(result, groupFromApi), missing: result.missing }
}

// Without a reason, the item can be ordered again.
export const setUnavailable = (prdId: string, reason: string | null) =>
  send('POST', `/request-items${at(prdId)}/${reason === null ? 'available' : 'unavailable'}`, reason === null ? undefined : { reason })

export async function formOptions(): Promise<FormOptions> {
  const o = await get<{
    vendors: { vendor_id: string; vendor_name: string }[]
    owners: { owner_id: string; name: string }[]
    ship_tos: { ship_to_id: string; address_name: string; address: string }[]
    cost_of_accounting: { coa_id: string; name: string; category_2: string; category_3: string }[]
    skus: { sku_id: string; sku_name: string }[]
  }>('/purchase-orders/form-options')
  return {
    vendors: o.vendors.map((v) => ({ id: v.vendor_id, label: v.vendor_name, hint: v.vendor_id })),
    owners: o.owners.map((w) => ({ id: w.owner_id, label: w.name })),
    shipTos: o.ship_tos.map((s) => ({ id: s.ship_to_id, label: s.address_name, hint: s.address })),
    coas: o.cost_of_accounting.map((c) => ({ id: c.coa_id, label: c.name, hint: `${c.coa_id} · ${c.category_2} / ${c.category_3}` })),
    skus: o.skus.map((s) => ({ id: s.sku_id, label: s.sku_id, hint: s.sku_name })),
  }
}

// ---- Purchase orders ----

interface ApiHeader {
  vendor_id: string
  owner_id: string
  ship_to_id: string
  order_date: string
  currency: string
  exchange_rate: number
  purchase_type: string
  payment_method: string
  remarks: string | null
}

interface ApiSummary extends ApiHeader {
  po_id: string
  vendor_name: string
  owner_name: string
  ship_to_name: string
  pr_nos: string[]
  status: OrderStatus
  payment_status: PaymentStatus
  due: number
  paid: number
  outstanding: number
}

interface ApiPayment {
  payment_id: string
  po_id: string
  vendor_name: string
  currency: string
  cj_id: string
  amount: number
  payment_date: string
  remarks: string | null
  created_by: string
  created_at: string
  cancelled: Note | null
}

interface ApiOrder extends ApiSummary {
  ship_to_address: string
  vendor: Record<'address' | 'contact_name' | 'phone' | 'email', string | null>
  owner: { address: string; phone: string; npwp: string }
  created_by: string
  created_at: string
  version: string
  items: {
    pod_id: string
    prd_id: string
    pr_no: string
    sku_id: string | null
    coa_id: string
    coa_name: string
    item_name: string
    qty: number
    unit: string
    unit_price: number
    remarks: string | null
    cancelled: Note | null
  }[]
  other_fees: { fee_id: string; coa_id: string; coa_name: string; amount: number; inc_cogs: boolean }[]
  payments: ApiPayment[]
  log: (Omit<LogEntry, 'id' | 'subject'> & { log_id: number; subject: string | null })[]
}

const headerFromApi = (h: ApiHeader): OrderHeader => ({
  vendorId: h.vendor_id,
  ownerId: h.owner_id,
  shipToId: h.ship_to_id,
  orderDate: h.order_date,
  currency: h.currency,
  rate: h.exchange_rate,
  type: h.purchase_type,
  method: h.payment_method,
  remarks: h.remarks ?? '',
})

const summaryFromApi = (o: ApiSummary): OrderSummary => ({
  ...headerFromApi(o),
  poId: o.po_id,
  vendorName: o.vendor_name,
  ownerName: o.owner_name,
  shipToName: o.ship_to_name,
  prNos: o.pr_nos,
  status: o.status,
  paymentStatus: o.payment_status,
  due: o.due,
  paid: o.paid,
  outstanding: o.outstanding,
})

const paymentFromApi = (p: ApiPayment): Payment => ({
  paymentId: p.payment_id,
  poId: p.po_id,
  vendorName: p.vendor_name,
  currency: p.currency,
  cjId: p.cj_id,
  amount: p.amount,
  date: p.payment_date,
  remarks: p.remarks ?? '',
  by: p.created_by,
  at: p.created_at,
  cancelled: p.cancelled,
})

const orderFromApi = (o: ApiOrder): Order => ({
  ...summaryFromApi(o),
  shipToAddress: o.ship_to_address,
  vendor: { address: o.vendor.address ?? '', contact: o.vendor.contact_name ?? '', phone: o.vendor.phone ?? '', email: o.vendor.email ?? '' },
  owner: o.owner,
  createdBy: o.created_by,
  createdAt: o.created_at,
  version: o.version,
  items: o.items.map((i) => ({
    podId: i.pod_id,
    prdId: i.prd_id,
    prNo: i.pr_no,
    sku: i.sku_id ?? '',
    coaId: i.coa_id,
    coaName: i.coa_name,
    name: i.item_name,
    qty: i.qty,
    unit: i.unit,
    unitPrice: i.unit_price,
    remarks: i.remarks ?? '',
    cancelled: i.cancelled,
  })),
  fees: o.other_fees.map((f) => ({ feeId: f.fee_id, coaId: f.coa_id, coaName: f.coa_name, amount: f.amount, incCogs: f.inc_cogs })),
  payments: o.payments.map(paymentFromApi),
  log: o.log.map(({ log_id, subject, ...entry }) => ({ ...entry, id: log_id, subject: subject ?? '' })),
})

const draftToApi = (d: OrderDraft) => ({
  vendor_id: d.vendorId,
  owner_id: d.ownerId,
  ship_to_id: d.shipToId,
  order_date: d.orderDate,
  currency: d.currency,
  exchange_rate: Number(d.rate),
  purchase_type: d.type,
  payment_method: d.method,
  remarks: d.remarks,
  items: d.items.map((i) => ({
    // An item that is already in the PO, or a new one as it was when it was added to the form
    ...(i.podId ? { pod_id: i.podId } : { prd_id: i.prdId, decided_at: i.decidedAt }),
    sku_id: i.sku || null,
    coa_id: i.coaId,
    item_name: i.name,
    qty: Number(i.qty),
    unit: i.unit,
    unit_price: Number(i.price),
    remarks: i.remarks,
  })),
  other_fees: d.fees.map((f) => ({ coa_id: f.coaId, amount: Number(f.amount), inc_cogs: f.incCogs })),
})

export interface OrderFilters {
  q: string
  status: string
  paymentStatus: string
  type: string
  from: string
  to: string
}

export const listOrders = async ({ paymentStatus, type, ...rest }: OrderFilters, page: number) =>
  pageOf(await get<Page<ApiSummary>>('/purchase-orders', { ...rest, payment_status: paymentStatus, purchase_type: type, page }), summaryFromApi)

export const getOrder = async (poId: string) => orderFromApi(await get<ApiOrder>(`/purchase-orders${at(poId)}`))

export const createOrder = async (d: OrderDraft) => (await send<ApiOrder>('POST', '/purchase-orders', draftToApi(d))).po_id

// version: the version the user is looking at. The API refuses the change if the PO has changed since.
export const updateOrder = (poId: string, version: string, d: OrderDraft) => send('PUT', `/purchase-orders${at(poId)}`, { ...draftToApi(d), version })

// podId: one item. Without it, every active item, so the whole PO.
export const cancelOrder = async (poId: string, version: string, reason: string, podId?: string) =>
  orderFromApi(await send<ApiOrder>('POST', `/purchase-orders${at(poId)}${podId ? `/items${at(podId)}` : ''}/cancel`, { version, reason }))

// ---- Payments ----

export const listOutstanding = async (q: string, page: number) => pageOf(await get<Page<ApiSummary>>('/payments/outstanding', { q, page }), summaryFromApi)

export const listPayments = async (q: string, page: number) => pageOf(await get<Page<ApiPayment>>('/payments', { q, page }), paymentFromApi)

export const createPayment = (p: { poId: string; cjId: string; amount: number; date: string; remarks: string }) =>
  send('POST', '/payments', { po_id: p.poId, cj_id: p.cjId, amount: p.amount, payment_date: p.date, remarks: p.remarks })

export const cancelPayment = (paymentId: string, reason: string) => send('POST', `/payments${at(paymentId)}/cancel`, { reason })

// ---- Report ----

export interface ReportRow {
  key: string
  date: string
  poId: string
  prNo: string // empty for another fee
  vendorName: string
  ownerName: string
  type: string
  coaName: string
  name: string
  qty: number | null
  unit: string
  price: number | null
  total: number
  currency: string
  rate: number
  totalIdr: number
}

interface ApiReportRow {
  key: string
  order_date: string
  po_id: string
  pr_no: string | null
  vendor_name: string
  owner_name: string
  purchase_type: string
  coa_name: string
  item_name: string
  qty: number | null
  unit: string | null
  unit_price: number | null
  total: number
  currency: string
  exchange_rate: number
  total_idr: number
}

export async function getReport(from: string, to: string): Promise<ReportRow[]> {
  const { rows } = await get<{ rows: ApiReportRow[] }>('/reports/purchase-orders', { from, to })
  return rows.map((r) => ({
    key: r.key,
    date: r.order_date,
    poId: r.po_id,
    prNo: r.pr_no ?? '',
    vendorName: r.vendor_name,
    ownerName: r.owner_name,
    type: r.purchase_type,
    coaName: r.coa_name,
    name: r.item_name,
    qty: r.qty,
    unit: r.unit ?? '',
    price: r.unit_price,
    total: r.total,
    currency: r.currency,
    rate: r.exchange_rate,
    totalIdr: r.total_idr,
  }))
}

// ---- Master data ----

// Form field -> name in the API
const MASTER_API: Record<MasterKind, { id: string; fields: Record<string, string> }> = {
  vendors: { id: 'vendor_id', fields: { name: 'vendor_name', type: 'type', contact: 'contact_name', phone: 'phone', email: 'email', address: 'address', remarks: 'remarks' } },
  owners: { id: 'owner_id', fields: { name: 'name', npwp: 'npwp', phone: 'phone', address: 'address' } },
  'ship-tos': { id: 'ship_to_id', fields: { name: 'address_name', type: 'type', address: 'address' } },
  'cost-of-accounting': { id: 'coa_id', fields: { name: 'name', category1: 'category_1', category2: 'category_2', category3: 'category_3', remarks: 'remarks' } },
}

type ApiMaster = Record<string, string | null> & { is_active: boolean; used: boolean }

export async function listMaster(kind: MasterKind, q: string, status: string, page: number) {
  const { id, fields } = MASTER_API[kind]
  return pageOf(await get<Page<ApiMaster>>(at(kind), { q, status, page }), (m): MasterRow => ({
    id: m[id] ?? '',
    isActive: m.is_active,
    used: m.used,
    values: Object.fromEntries(Object.entries(fields).map(([key, column]) => [key, m[column] ?? ''])),
  }))
}

// id: the row to change. Without it, a new row; typedId is the code the user gives it.
export function saveMaster(kind: MasterKind, values: Record<string, string>, id?: string, typedId?: string) {
  const api = MASTER_API[kind]
  const body = Object.fromEntries(Object.entries(values).map(([key, value]) => [api.fields[key], value]))
  return id ? send('PATCH', at(kind, id), body) : send('POST', at(kind), typedId ? { ...body, [api.id]: typedId } : body)
}

export const setMasterActive = (kind: MasterKind, id: string, isActive: boolean) => send('PATCH', at(kind, id), { is_active: isActive })

export const deleteMaster = (kind: MasterKind, id: string) => send('DELETE', at(kind, id))
