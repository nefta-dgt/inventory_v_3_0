import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { adminTabs, departmentLabel, inTab, mineTabs, unique } from './data'
import type { PurchaseRequest, TabKey } from './data'
import { Select } from './Dropdown'
import { btn, card, columnHead, formatDate, input, RequestPill } from './ui'

interface Props {
  requests: PurchaseRequest[]
  isAdmin: boolean
  tab: TabKey
  onTab: (tab: TabKey) => void
  selected?: string
  renderDetail?: (r: PurchaseRequest) => ReactNode // hanya desktop
  onOpen: (no: string) => void
  onCreate: () => void
}

const EMPTY = { q: '', id: '', requestBy: '', sku: '', creator: '', from: '', to: '' }
type Filters = typeof EMPTY
const FIELDS: { key: keyof Filters; label: string; placeholder?: string; type?: string }[] = [
  { key: 'q', label: 'Keyword', placeholder: 'Number, requester, SKU, or item name' },
  { key: 'id', label: 'PR-id', placeholder: 'e.g. PR-000001' },
  { key: 'requestBy', label: 'Request By', placeholder: 'e.g. Budi' },
  { key: 'sku', label: 'SKU', placeholder: 'SKU code' },
]
const has = (text: string, q: string) => text.toLowerCase().includes(q.trim().toLowerCase())

export default function RequestList({ requests, isAdmin, tab, onTab, selected, renderDetail, onOpen, onCreate }: Props) {
  const [filters, setFilters] = useState<Filters>(EMPTY) // yang sudah diterapkan
  const [draft, setDraft] = useState<Filters>(EMPTY) // isi popover
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  const apply = (next: Filters) => {
    setFilters(next)
    setDraft(next)
  }
  const tags = [...FIELDS, { key: 'creator' as const, label: 'Created By' }, { key: 'from' as const, label: 'From' }, { key: 'to' as const, label: 'To' }].filter((f) => filters[f.key].trim())

  const title = isAdmin ? 'Purchase Request List' : 'My Purchase Requests'
  const tabs = isAdmin ? adminTabs : mineTabs
  const activeTab = tabs.find((t) => t.key === tab) ?? tabs[0]

  const rows = requests.filter(
    (r) =>
      inTab(r, activeTab) &&
      has([r.no, r.user, r.purpose, r.remarks, ...r.items.flatMap((i) => [i.sku, i.name, i.remarks, i.requestBy, i.department])].join(' '), filters.q) &&
      has(r.no, filters.id) &&
      (!filters.requestBy.trim() || r.items.some((i) => has(i.requestBy, filters.requestBy))) &&
      (!filters.sku.trim() || r.items.some((i) => has(i.sku, filters.sku))) &&
      (!filters.creator || r.user === filters.creator) &&
      (!filters.from || r.date >= filters.from) &&
      (!filters.to || r.date <= filters.to),
  )

  // Desktop: tinggi layar dikurangi header (3.5rem) dan padding main (3rem), hanya tabel yang scroll.
  // Handphone: halaman scroll biasa, chip filter menempel di bawah header.
  const active = rows.find((r) => r.no === selected) ?? rows[0]

  return (
    <div className="flex flex-col gap-4 pb-20 md:pb-0 lg:h-[calc(100dvh-6.5rem)]">
      {/* Desktop: satu baris (tab, cari, buat); judul ada di breadcrumb dan kepala daftar.
          Handphone: judul dan cari di atas, tab di baris berikutnya. */}
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="min-w-0 flex-1 text-xl font-semibold leading-tight md:sr-only">{title}</h1>
        <div className="order-last flex w-full gap-2 overflow-x-auto p-0.5 md:order-none md:w-auto md:min-w-0 md:flex-1">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              aria-pressed={t === activeTab}
              onClick={() => onTab(t.key)}
              className={`shrink-0 rounded-lg border border-slate-300 px-3 py-2 text-sm md:py-1.5 ${t === activeTab ? 'bg-slate-200 font-semibold' : 'bg-white hover:bg-slate-100'}`}
            >
              {t.label} <span className="text-slate-500">{requests.filter((r) => inTab(r, t)).length}</span>
            </button>
          ))}
        </div>

        <div ref={box} className="relative">
          <button
            type="button"
            aria-label="Search and filter"
            aria-expanded={open}
            onClick={() => {
              setDraft(filters)
              setOpen(!open)
            }}
            className={`relative grid h-[38px] w-[38px] place-items-center rounded-lg border border-slate-300 ${open ? 'bg-slate-200' : 'bg-white hover:bg-slate-100'}`}
          >
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] fill-none stroke-current" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-4-4" />
            </svg>
            {tags.length > 0 && (
              <span className="absolute -right-1.5 -top-1.5 min-w-[18px] rounded-full bg-slate-700 px-1 text-center text-[10px] font-bold leading-[18px] text-white">
                {tags.length}
              </span>
            )}
          </button>

          {open && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                apply(draft)
                setOpen(false)
              }}
              className={`${card} absolute right-0 top-11 z-20 w-80 max-w-[calc(100vw-2rem)] space-y-3 shadow-lg`}
            >
              {FIELDS.map((f) => (
                <label key={f.key} className="block text-xs font-semibold text-slate-500">
                  {f.label}
                  <input
                    autoFocus={f.key === 'q'}
                    placeholder={f.placeholder}
                    value={draft[f.key]}
                    onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })}
                    className={`${input} mt-1 border-slate-300 font-normal`}
                  />
                </label>
              ))}
              {isAdmin && (
                <div>
                  <span aria-hidden="true" className="mb-1 block text-xs font-semibold text-slate-500">Created By</span>
                  <Select
                    label="Created By"
                    placeholder="All creators"
                    value={draft.creator}
                    options={[{ value: '', label: 'All creators' }, ...[...new Set(requests.map((r) => r.user))].sort().map((u) => ({ value: u, label: u }))]}
                    onChange={(creator) => setDraft({ ...draft, creator })}
                  />
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                {(['from', 'to'] as const).map((k) => (
                  <label key={k} className="block text-xs font-semibold text-slate-500">
                    {k === 'from' ? 'From date' : 'To'}
                    <input type="date" value={draft[k]} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} className={`${input} mt-1 border-slate-300 font-normal`} />
                  </label>
                ))}
              </div>
              <div className="flex items-center justify-between">
                <button type="button" onClick={() => setDraft(EMPTY)} className="text-sm text-slate-500 underline">
                  Reset
                </button>
                <button type="submit" className={btn.primary}>
                  Apply
                </button>
              </div>
            </form>
          )}
        </div>

        {!isAdmin && (
          <button type="button" onClick={onCreate} className={`${btn.primary} hidden md:block`}>
            + New Request
          </button>
        )}
      </div>

      {tags.length > 0 && (
        <div className="sticky top-14 z-[5] -mx-1 bg-slate-50 px-1 py-1 md:static md:py-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            Active filters:
            {tags.map((t) => (
              <span key={t.key} className="inline-flex h-[26px] items-center gap-1 rounded-md bg-slate-200 pl-2.5 pr-1 text-slate-900">
                {t.label}: {filters[t.key]}
                <button type="button" aria-label={`Remove filter ${t.label}`} onClick={() => apply({ ...filters, [t.key]: '' })} className="h-5 w-5 rounded text-slate-500 hover:bg-slate-300">
                  ✕
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      {rows.length === 0 && <p className={`${card} text-sm text-slate-500`}>No matching requests.</p>}

      {renderDetail && active && (
        <div className="grid min-h-0 flex-1 grid-cols-[18rem_minmax(0,1fr)] gap-4 xl:grid-cols-[24rem_minmax(0,1fr)]">
          <div className={`${card} flex min-h-0 flex-col overflow-hidden !p-0`}>
          <div className={columnHead}>
            <span>{title}</span>
            <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] text-slate-600">{rows.length}</span>
          </div>
          <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
            {rows.map((r) => {
              const on = r === active
              return (
                <li key={r.no}>
                  <button
                    type="button"
                    aria-current={on}
                    onClick={() => onOpen(r.no)}
                    className={`block w-full rounded-lg px-3 py-2.5 text-left text-sm ${on ? 'bg-slate-200' : 'hover:bg-slate-100'}`}
                  >
                    <span className="flex justify-between gap-2">
                      <span className="min-w-0 truncate">
                        <b>{r.no}</b> · {unique(r.items.map((i) => departmentLabel(i.department)))}
                      </span>
                      <RequestPill items={r.items} />
                    </span>
                    <span className="block truncate">{r.purpose || '—'}</span>
                    <span className={`block truncate ${on ? 'text-slate-600' : 'text-slate-500'}`}>
                      {formatDate(r.date)} · {unique(r.items.map((i) => i.requestBy))}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
          </div>
          <div className="flex min-h-0 flex-col">{renderDetail(active)}</div>
        </div>
      )}

      <div className="space-y-2.5 lg:hidden">
        {rows.map((r) => (
          <button key={r.no} type="button" onClick={() => onOpen(r.no)} className={`${card} block w-full text-left text-sm`}>
            <span className="flex justify-between gap-2">
              <span className="min-w-0 truncate">
                <b>{r.no}</b> · {unique(r.items.map((i) => departmentLabel(i.department)))}
              </span>
              <RequestPill items={r.items} />
            </span>
            <span className="block">
              {r.items[0].name}
              {r.items.length > 1 && <span className="text-slate-500"> +{r.items.length - 1} more</span>}
            </span>
            {r.items[0].remarks && <span className="block">Remarks: {r.items[0].remarks}</span>}
            <span className="block text-slate-500">{r.user} · {unique(r.items.map((i) => i.requestBy))} · {formatDate(r.date)}</span>
          </button>
        ))}
      </div>

      {!isAdmin && (
        <button type="button" onClick={onCreate} className={`${btn.primary} fixed bottom-4 right-4 rounded-full shadow-lg md:hidden`}>
          + New Request
        </button>
      )}
    </div>
  )
}
