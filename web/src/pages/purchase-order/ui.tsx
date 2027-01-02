import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { SearchSelect } from '../purchase-request/Dropdown'
import { border, btn as base, card, columnHead, input } from '../purchase-request/ui'
import { PAGE_SIZE } from './data'
import type { Choice, OrderStatus, PaymentStatus } from './data'

// Shared by every Purchasing page. Same look as Purchase Request, with the blue of this section.
export { border, card, columnHead, input }
export const btn = {
  ...base,
  primary: 'rounded-lg border border-blue-600 bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 md:py-2',
  small: 'rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-100 disabled:opacity-40',
}
export const fieldTitle = 'mb-1 block text-xs font-semibold text-slate-500'
export const th = 'whitespace-nowrap px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-500'
export const td = 'px-3 py-2.5 align-top'

const pill = 'inline-block h-fit shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold'
const COLORS = {
  amber: 'bg-amber-100 text-amber-800',
  blue: 'bg-blue-100 text-blue-800',
  green: 'bg-green-100 text-green-800',
  red: 'bg-red-100 text-red-800',
  gray: 'bg-slate-200 text-slate-700',
}
export const Pill = ({ color, children }: { color: keyof typeof COLORS; children: ReactNode }) => <span className={`${pill} ${COLORS[color]}`}>{children}</span>

export const ORDER_STATUS: Record<OrderStatus, [string, keyof typeof COLORS]> = {
  awaiting_receipt: ['Awaiting Receipt', 'blue'],
  received: ['Received', 'green'],
  cancelled: ['Cancelled', 'gray'],
}
export const PAYMENT_STATUS: Record<PaymentStatus, [string, keyof typeof COLORS]> = {
  unpaid: ['Unpaid', 'red'],
  partially_paid: ['Partially Paid', 'amber'],
  paid: ['Paid', 'green'],
}
export const StatusPill = ({ status }: { status: OrderStatus }) => <Pill color={ORDER_STATUS[status][1]}>{ORDER_STATUS[status][0]}</Pill>
// A cancelled PO has nothing to pay, so it has no payment status.
export const PaymentPill = ({ order }: { order: { status: OrderStatus; paymentStatus: PaymentStatus } }) =>
  order.status === 'cancelled' ? <span className="text-slate-400">—</span> : <Pill color={PAYMENT_STATUS[order.paymentStatus][1]}>{PAYMENT_STATUS[order.paymentStatus][0]}</Pill>

export const NoAccess = () => <p className={`${card} text-sm`}>You do not have access to this page.</p>
export const Empty = ({ children }: { children: ReactNode }) => (
  <p className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center text-sm text-slate-500">{children}</p>
)
export const ErrorNote = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{children}</p>
)

export function PageHead({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold leading-tight">{title}</h1>
        {description && <p className="text-sm text-slate-500">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  )
}

export function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold text-slate-500">{label}</dt>
      <dd className="break-words">{children || '—'}</dd>
    </div>
  )
}

// Loading text, a failed load, or a notice that the data on screen may be old
export function LoadState({ data, error }: { data: unknown; error?: Error }) {
  if (error) return <ErrorNote>{error.message}.{data ? ' Showing the last loaded data.' : ''}</ErrorNote>
  return data ? null : <p className="text-sm text-slate-500">Loading...</p>
}

export function Pager({ page, total, onPage }: { page: number; total: number; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  // The last page can disappear, for example after the last row on it was deleted.
  useEffect(() => {
    if (total > 0 && page > pages) onPage(pages)
  }, [page, pages, total, onPage])
  if (pages === 1) return null
  const first = (page - 1) * PAGE_SIZE
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-2 text-xs text-slate-500">
      <button type="button" disabled={page === 1} onClick={() => onPage(page - 1)} className={btn.small}>Previous</button>
      <span>{first + 1}–{Math.min(first + PAGE_SIZE, total)} of {total}</span>
      <button type="button" disabled={page >= pages} onClick={() => onPage(page + 1)} className={btn.small}>Next</button>
    </nav>
  )
}

// Calls onSearch shortly after typing stops
export function SearchBox({ placeholder, onSearch }: { placeholder: string; onSearch: (q: string) => void }) {
  const [text, setText] = useState('')
  const latest = useRef(onSearch)
  const first = useRef(true)
  useEffect(() => {
    latest.current = onSearch
  })
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const timer = setTimeout(() => latest.current(text.trim()), 300)
    return () => clearTimeout(timer)
  }, [text])
  return (
    <input type="search" aria-label={placeholder} placeholder={placeholder} maxLength={200} value={text} onChange={(e) => setText(e.target.value)} className={`${input} ${border(false)}`} />
  )
}

interface PickerProps {
  label: string
  value: string // id
  choices: Choice[]
  placeholder: string
  invalid?: boolean
  onChange: (id: string) => void
}

// A text field that finds one choice by name. The name is shown; the id is kept.
export function Picker({ label, value, choices, placeholder, invalid, onChange }: PickerProps) {
  // Two choices can have the same name, so those also show their id.
  const names = new Map<string, number>()
  for (const c of choices) names.set(c.label, (names.get(c.label) ?? 0) + 1)
  const textOf = (c: Choice) => (names.get(c.label)! > 1 ? `${c.label} (${c.id})` : c.label)
  const current = choices.find((c) => c.id === value)
  const [typed, setTyped] = useState<string>() // only while it does not match a choice
  return (
    <SearchSelect
      label={label}
      placeholder={placeholder}
      value={current ? textOf(current) : (typed ?? '')}
      options={choices.map((c) => ({ value: textOf(c), label: textOf(c), hint: c.hint }))}
      invalid={invalid}
      emptyText="No match."
      onChange={(text) => {
        const found = choices.find((c) => textOf(c) === text)
        setTyped(found ? undefined : text)
        onChange(found?.id ?? '')
      }}
    />
  )
}

// A panel that slides over the right side of the page
export function Drawer({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const id = useId()
  const panel = useRef<HTMLDialogElement>(null)
  // showModal keeps the keyboard focus inside the panel and returns it when the panel closes.
  useEffect(() => {
    const dialog = panel.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return (
    <dialog
      ref={panel}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-full max-w-md bg-white shadow-xl backdrop:bg-slate-900/30"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 id={id} className="font-semibold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="h-9 w-9 rounded-lg text-slate-500 hover:bg-slate-100">✕</button>
        </div>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">{children}</div>
      </div>
    </dialog>
  )
}
