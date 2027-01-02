import type { Item, ItemStatus } from './data'

const button = 'rounded-lg border px-4 py-2.5 text-sm font-medium md:py-2'
export const btn = {
  primary: `${button} border-slate-600 bg-slate-600 text-white hover:bg-slate-700`,
  plain: `${button} border-slate-300 bg-white hover:bg-slate-100`,
  danger: `${button} border-red-200 bg-white text-red-700 hover:bg-red-50`,
}
// Judul kolom: strip abu-abu di puncak kartu
export const columnHead =
  'flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500'
export const card = 'rounded-xl border border-slate-200 bg-white p-4'
// text-base di handphone mencegah zoom otomatis saat input difokuskan
export const input =
  'w-full min-w-0 rounded-lg border bg-white px-3 py-2.5 text-base outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900 md:py-2 md:text-sm'
export const border = (bad: boolean) => (bad ? 'border-red-600 bg-red-50' : 'border-slate-300')
// Bar aksi: menempel di bawah layar pada handphone
export const actions =
  'fixed inset-x-0 bottom-0 flex gap-2 border-t border-slate-200 bg-white p-3 *:flex-1 md:static md:justify-end md:border-0 md:bg-transparent md:p-0 md:*:flex-none'

const STATUS: Record<ItemStatus, [label: string, color: string]> = {
  pending: ['Pending', 'bg-amber-100 text-amber-800'],
  on_purchasing: ['On Purchasing', 'bg-blue-100 text-blue-800'],
  ordered: ['Ordered', 'bg-indigo-100 text-indigo-800'],
  received: ['Received', 'bg-violet-100 text-violet-800'],
  completed: ['Completed', 'bg-green-100 text-green-800'],
  rejected: ['Rejected', 'bg-red-100 text-red-800'],
  cancelled: ['Cancelled', 'bg-slate-200 text-slate-700'],
  closed: ['Closed', 'bg-slate-200 text-slate-700'],
}

export const statusLabel = (status: ItemStatus) => STATUS[status][0]
// Statuses that can occur before the Purchasing and Goods Received modules are ready
export const filterStatuses: ItemStatus[] = ['pending', 'on_purchasing', 'rejected', 'cancelled', 'closed']

const pill = 'h-fit shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold'

export function StatusPill({ status }: { status: ItemStatus }) {
  const [label, color] = STATUS[status]
  return <span className={`${pill} ${color}`}>{label}</span>
}

// Ringkasan PR: satu status bila semua barang sama, selain itu jumlah statusnya.
export function RequestPill({ items }: { items: Item[] }) {
  const statuses = [...new Set(items.map((i) => i.status))]
  if (statuses.length === 1) return <StatusPill status={statuses[0]} />
  return <span className={`${pill} bg-slate-200 text-slate-600`}>{statuses.length} statuses</span>
}

// Local date of an ISO time
export const formatDate = (time: string) =>
  new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
