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
export const th = 'px-2 py-2 text-left text-xs font-semibold text-slate-500'
export const td = 'border-t border-slate-100 px-2 py-3 align-top'
// Bar aksi: menempel di bawah layar pada handphone
export const actions =
  'fixed inset-x-0 bottom-0 flex gap-2 border-t border-slate-200 bg-white p-3 *:flex-1 md:static md:justify-end md:border-0 md:bg-transparent md:p-0 md:*:flex-none'

// Untuk saat ini hanya ada status 'received'
export function StatusPill({ status }: { status: string }) {
  return <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-green-800">{status}</span>
}

export const formatDate = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
