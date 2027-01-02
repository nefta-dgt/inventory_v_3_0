// Types and calculations of the Purchase Order module.
// Rules: docs/dokumentasi/purchase-order/purchase-order_architecture.id.md

export const PURCHASE_TYPES = ['rental', 'maintenance', 'manufacture'] as const
export const PAYMENT_METHODS = ['Cash', 'Bank Transfer', 'Credit Term', 'Company Card'] as const
export const CURRENCIES = ['IDR', 'USD', 'EUR', 'SGD', 'CNY', 'JPY'] as const

export type OrderStatus = 'awaiting_receipt' | 'received' | 'cancelled'
export type PaymentStatus = 'unpaid' | 'partially_paid' | 'paid'

// Who did something, when, and why
export interface Note {
  reason: string
  by: string
  at: string // ISO time
}

// An accepted purchase request item without an active PO
export interface RequestItem {
  prdId: string
  sku: string
  name: string
  qty: number
  unit: string
  pic: string
  department: string
  object: string
  decidedAt: string // when the PR Admin accepted it
  unavailable: Note | null
  cancellations: (Note & { poId: string })[] // earlier POs that were cancelled
}

export interface RequestGroup {
  prId: string
  prNo: string
  requester: string
  purpose: string
  items: RequestItem[]
}

export interface OrderItem {
  podId: string
  prdId: string
  prNo: string
  sku: string
  coaId: string
  coaName: string
  name: string
  qty: number
  unit: string
  unitPrice: number
  remarks: string
  cancelled: Note | null
}

export interface Fee {
  feeId: string
  coaId: string
  coaName: string
  amount: number // negative for a discount
  incCogs: boolean
}

export interface Payment {
  paymentId: string
  poId: string
  vendorName: string
  currency: string
  cjId: string
  amount: number
  date: string // yyyy-mm-dd
  remarks: string
  by: string
  at: string
  cancelled: Note | null
}

// Other fees are logged as a whole list.
export type LogValue = string | number | null | { coa_name: string; amount: number; inc_cogs: boolean }[]

export interface LogEntry {
  id: number
  action: 'create' | 'edit' | 'cancel' | 'payment' | 'cancel_payment'
  subject: string // the item or CJ ID, or empty when the PO itself changed
  changes: Record<string, { old: LogValue; new: LogValue }> // by column name
  by: string
  at: string
}

export interface OrderHeader {
  vendorId: string
  ownerId: string
  shipToId: string
  orderDate: string // yyyy-mm-dd
  currency: string
  rate: number
  type: string
  method: string
  remarks: string
}

export interface OrderSummary extends OrderHeader {
  poId: string
  vendorName: string
  ownerName: string
  shipToName: string
  prNos: string[]
  status: OrderStatus
  paymentStatus: PaymentStatus
  due: number
  paid: number
  outstanding: number
}

export interface Order extends OrderSummary {
  shipToAddress: string
  vendor: { address: string; contact: string; phone: string; email: string }
  owner: { address: string; phone: string; npwp: string }
  createdBy: string
  createdAt: string
  version: string // changes with every change to the PO
  items: OrderItem[]
  fees: Fee[]
  payments: Payment[]
  log: LogEntry[]
}

export interface Choice {
  id: string
  label: string
  hint?: string
}

export interface FormOptions {
  vendors: Choice[]
  owners: Choice[]
  shipTos: Choice[]
  coas: Choice[]
  skus: Choice[]
}

// ---- The form. Numbers stay text while they are typed. ----

export interface ItemDraft {
  prdId: string
  podId?: string // only for an item that is already in the PO
  prNo: string
  requested: string // what the requester asked for, e.g. "20 pcs"
  object: string
  decidedAt: string
  sku: string
  name: string
  qty: string
  unit: string
  price: string
  coaId: string
  remarks: string
}

export interface FeeDraft {
  key: string
  coaId: string
  amount: string
  incCogs: boolean
}

export interface OrderDraft {
  vendorId: string
  ownerId: string
  shipToId: string
  orderDate: string
  currency: string
  rate: string
  type: string
  method: string
  remarks: string
  items: ItemDraft[]
  fees: FeeDraft[]
}

export const MAX_ITEMS = 100
export const MAX_FEES = 20
export const PAGE_SIZE = 20

// Today in the user's own time zone
export const today = () => new Date().toLocaleDateString('en-CA')

export const newDraft = (): OrderDraft => ({
  vendorId: '', ownerId: '', shipToId: '', orderDate: today(), currency: 'IDR', rate: '1', type: '', method: '', remarks: '', items: [], fees: [],
})

export const newFee = (): FeeDraft => ({
  key: crypto.randomUUID?.() ?? Math.random().toString(36).slice(2), coaId: '', amount: '', incCogs: false,
})

export const fromRequest = (group: RequestGroup, i: RequestItem): ItemDraft => ({
  prdId: i.prdId, prNo: group.prNo, requested: `${i.qty} ${i.unit}`, object: i.object, decidedAt: i.decidedAt,
  sku: i.sku, name: i.name, qty: String(i.qty), unit: i.unit, price: '', coaId: '', remarks: '',
})

export const fromOrder = (o: Order): OrderDraft => ({
  vendorId: o.vendorId, ownerId: o.ownerId, shipToId: o.shipToId, orderDate: o.orderDate, currency: o.currency, rate: String(o.rate),
  type: o.type, method: o.method, remarks: o.remarks,
  items: o.items.filter((i) => !i.cancelled).map((i) => ({
    prdId: i.prdId, podId: i.podId, prNo: i.prNo, requested: '', object: '', decidedAt: '',
    sku: i.sku, name: i.name, qty: String(i.qty), unit: i.unit, price: String(i.unitPrice), coaId: i.coaId, remarks: i.remarks,
  })),
  fees: o.fees.map((f) => ({ key: f.feeId, coaId: f.coaId, amount: String(f.amount), incCogs: f.incCogs })),
})

export const round2 = (n: number) => Math.sign(n) * (Math.round((Math.abs(n) + Number.EPSILON) * 100) / 100)
export const lineTotal = (qty: number, price: number) => round2(qty * price)
export const sum = (values: number[]) => round2(values.reduce((a, b) => a + b, 0))

const isNumber = (text: string, decimals: number, whole: number) => new RegExp(`^-?\\d{1,${whole}}(\\.\\d{1,${decimals}})?$`).test(text)

// Keys of the fields that are missing or wrong, e.g. "vendorId", "item:<prdId>:qty", "fee:<key>:amount".
// The limits match the columns in the database.
export function invalidFields(d: OrderDraft): Set<string> {
  const bad = new Set<string>()
  for (const key of ['vendorId', 'ownerId', 'shipToId', 'orderDate', 'currency', 'type', 'method'] as const) if (!d[key]) bad.add(key)
  if (!isNumber(d.rate, 6, 12) || Number(d.rate) <= 0) bad.add('rate')
  if (d.items.length === 0) bad.add('items')
  for (const i of d.items) {
    const at = (field: string) => `item:${i.prdId}:${field}`
    if (!i.name.trim()) bad.add(at('name'))
    if (!i.unit.trim()) bad.add(at('unit'))
    if (!i.coaId) bad.add(at('coaId'))
    if (!isNumber(i.qty, 3, 11) || Number(i.qty) <= 0) bad.add(at('qty'))
    if (!isNumber(i.price, 4, 14) || Number(i.price) < 0) bad.add(at('price'))
  }
  for (const f of d.fees) {
    if (!f.coaId) bad.add(`fee:${f.key}:coaId`)
    if (!isNumber(f.amount, 2, 16) || Number(f.amount) === 0) bad.add(`fee:${f.key}:amount`)
  }
  return bad
}

export const draftTotals = (d: OrderDraft) => {
  const items = sum(d.items.map((i) => lineTotal(Number(i.qty) || 0, Number(i.price) || 0)))
  const fees = sum(d.fees.map((f) => Number(f.amount) || 0))
  return { items, fees, due: round2(items + fees) }
}

export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

const money = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const formatMoney = (value: number, currency = '') => `${money.format(value)}${currency && ` ${currency}`}`
// Every decimal that can be saved
export const formatExact = (value: number) => new Intl.NumberFormat('id-ID', { maximumFractionDigits: 6 }).format(value)
export const formatQty = (value: number) => new Intl.NumberFormat('id-ID', { maximumFractionDigits: 3 }).format(value)
// Works for both a date (yyyy-mm-dd) and an ISO time
export const formatDate = (value: string) =>
  new Date(value.length === 10 ? `${value}T00:00` : value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
