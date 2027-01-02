// GRC: one goods received record, which is one delivery. Prices are never shown in this module.

export const PAGE_SIZE = 20
export const MAX_ITEMS = 100
export const MAX_PHOTOS = 5

// An item accepted by the PR Admin that has not fully arrived yet
export interface WaitingItem {
  prdId: string
  prNo: string
  requester: string
  name: string
  qty: number // of the purchase request
  received: number // total of earlier GRCs
  unit: string
  decidedAt: string // ISO time the PR Admin accepted it
  poId: string // empty without an active PO
  vendorId: string // vendor of that PO
  vendorName: string
  unavailable: string // reason given by Purchasing; empty if not marked
}

export interface Vendor {
  id: string
  name: string
}

export interface ReceiptItem {
  grdId: string
  prNo: string
  poId: string
  name: string
  qty: number
  unit: string
  remarks: string
}

export interface Receipt {
  grId: string
  vendorName: string
  receivedDate: string // yyyy-mm-dd
  deliveryNoteNo: string
  remarks: string
  createdBy: string
  createdAt: string // ISO time
  voided: { by: string; at: string; reason: string } | null
  items: ReceiptItem[]
  photos: { photoId: string; url: string }[]
}

// One item in the form
export interface Line {
  item: WaitingItem // as it was when it was chosen
  qty: string
  remarks: string
}

export interface Draft {
  receivedDate: string
  vendor: string // name, as typed; not used when the vendor comes from a PO
  deliveryNoteNo: string
  remarks: string
  lines: Line[]
  photos: NewPhoto[]
}

export interface NewPhoto {
  id: string
  file: Blob
  url: string // object URL for the preview
}

export interface NewReceipt {
  vendorId: string | null
  receivedDate: string
  deliveryNoteNo: string | null
  remarks: string | null
  items: { prdId: string; decidedAt: string; receivedBefore: number; qty: number; remarks: string | null }[]
}

// Quantities have at most 3 decimals; rounding removes floating point noise such as 0.30000000000000004.
export const round = (n: number) => Math.round(n * 1000) / 1000
export const remaining = (i: Pick<WaitingItem, 'qty' | 'received'>) => round(i.qty - i.received)
export const formatQty = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 3 })

// The received date is checked against the date in Jakarta (WIB), wherever the browser is.
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date())

export const formatDay = (day: string) =>
  new Date(`${day}T00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
export const formatTime = (time: string) =>
  new Date(time).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

export const emptyDraft = (): Draft => ({ receivedDate: today(), vendor: '', deliveryNoteNo: '', remarks: '', lines: [], photos: [] })

// The one vendor of the chosen items that are in a PO. Items without a PO fit any vendor.
export const poVendor = (lines: Line[]) => lines.find((l) => l.item.poId)?.item

export function qtyError(line: Line): string {
  const text = line.qty.trim()
  if (!text) return 'Enter the quantity received'
  if (!/^\d+(\.\d{1,3})?$/.test(text)) return 'Use numbers only, with a dot and at most 3 decimals'
  if (Number(text) <= 0) return 'Must be greater than 0'
  if (Number(text) > remaining(line.item)) return `Only ${formatQty(remaining(line.item))} ${line.item.unit} left to receive`
  return ''
}

export interface DraftErrors {
  date: string
  vendor: string
  lines: string[]
}

export function checkDraft(draft: Draft, vendors: Vendor[]): DraftErrors {
  const { receivedDate, vendor, lines } = draft
  const typed = vendor.trim()
  return {
    date: !receivedDate ? 'Enter the date received' : receivedDate > today() ? 'Cannot be in the future' : receivedDate < '2000-01-01' ? 'Not a valid date' : '',
    vendor: typed && !poVendor(lines) && !findVendor(typed, vendors) ? 'Choose a vendor from the list, or leave it empty' : '',
    lines: lines.map(qtyError),
  }
}

export const hasErrors = (e: DraftErrors) => !!(e.date || e.vendor || e.lines.some(Boolean))

// Two vendors can have the same name, so those also show their id.
export const vendorText = (v: Vendor, vendors: Vendor[]) => (vendors.filter((x) => x.name === v.name).length > 1 ? `${v.name} (${v.id})` : v.name)
export const findVendor = (typed: string, vendors: Vendor[]) => vendors.find((v) => vendorText(v, vendors).toLowerCase() === typed.trim().toLowerCase())
