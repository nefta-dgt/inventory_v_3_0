import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { adminTabs, departmentLabel, mineTabs, unique } from './data'
import type { ItemStatus, PurchaseRequest, TabKey } from './data'
import { Select } from './Dropdown'
import { EMPTY_FILTERS as EMPTY, listRequests, PAGE_SIZE, useLive } from './requests'
import type { Filters } from './requests'
import { btn, card, columnHead, filterStatuses, formatDate, input, RequestPill, statusLabel } from './ui'

interface Props {
  isAdmin: boolean
  tab: TabKey
  onTab: (tab: TabKey) => void
  selectedId?: string // the request shown beside the list
  onPin: (prId: string) => void // called with the first request when none is selected (desktop)
  selected?: PurchaseRequest // its latest version, once loaded
  refresh: number // a new number reloads the list
  onClearSelected: () => void
  renderDetail?: (r: PurchaseRequest) => ReactNode // hanya desktop
  onOpen: (prId: string) => void
  onCreate?: () => void // without it, the button is hidden
}

const FIELDS: { key: keyof Filters; label: string; placeholder?: string; type?: string }[] = [
  { key: 'q', label: 'Keyword', placeholder: 'Number, item, PIC, object, or purpose' },
  { key: 'no', label: 'PR-id', placeholder: 'e.g. PR-000001' },
  { key: 'pic', label: 'PIC', placeholder: 'e.g. Budi' },
  { key: 'sku', label: 'SKU', placeholder: 'SKU code' },
]

export default function RequestList({ isAdmin, tab, onTab, selectedId, onPin, selected, refresh, onClearSelected, renderDetail, onOpen, onCreate }: Props) {
  const [filters, setFilters] = useState<Filters>(EMPTY) // yang sudah diterapkan
  const [draft, setDraft] = useState<Filters>(EMPTY) // isi popover
  const [open, setOpen] = useState(false)
  const [page, setPage] = useState(1)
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
    setPage(1)
    onClearSelected()
  }
  const tags = [...FIELDS, { key: 'status' as const, label: 'Status' }, { key: 'requester' as const, label: 'Requester' }, { key: 'from' as const, label: 'From' }, { key: 'to' as const, label: 'To' }].filter((f) => filters[f.key].trim())

  const title = isAdmin ? 'Purchase Request List' : 'My Purchase Requests'
  const tabs = isAdmin ? adminTabs : mineTabs
  const activeTab = tabs.find((t) => t.key === tab) ?? tabs[0]

  const { data, error, loading, reload } = useLive(JSON.stringify([isAdmin, activeTab.key, filters, page]), () =>
    listRequests(isAdmin, activeTab.key, filters, page),
  )
  useEffect(() => {
    if (refresh) void reload()
    // Only when something was changed; a new filter or page already loads by itself.
  }, [refresh])

  const shown = data?.requests ?? []
  const total = data?.total ?? 0
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const first = (page - 1) * PAGE_SIZE
  const firstId = shown[0]?.prId
  const pin = !!renderDetail && !selectedId && !loading && firstId
  useEffect(() => {
    if (pin) onPin(pin)
  }, [pin, onPin])

  // The last page can disappear when requests leave the tab.
  useEffect(() => {
    if (!loading && page > pages) setPage(pages)
  }, [loading, page, pages])
  const turn = (next: number) => {
    setPage(next)
    onClearSelected()
    if (!renderDetail) window.scrollTo(0, 0)
  }
  const pager = pages > 1 && (
    <nav aria-label="Pages" className="flex items-center justify-between gap-2 text-xs text-slate-500">
      <button type="button" disabled={page === 1} onClick={() => turn(page - 1)} className={`${btn.plain} !px-3 !py-1.5 disabled:opacity-40`}>Previous</button>
      <span>{first + 1}–{first + shown.length} of {total}</span>
      <button type="button" disabled={page >= pages} onClick={() => turn(page + 1)} className={`${btn.plain} !px-3 !py-1.5 disabled:opacity-40`}>Next</button>
    </nav>
  )

  // Desktop: screen height minus the header (3.5rem) and main padding (3rem); only the lists scroll.
  // Phone: the page scrolls normally, and the filter chips stick below the header.
  const active = selectedId ? (selected ?? shown.find((r) => r.prId === selectedId)) : shown[0]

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
              onClick={() => {
                onTab(t.key)
                setPage(1)
                onClearSelected()
              }}
              className={`shrink-0 rounded-lg border border-slate-300 px-3 py-2 text-sm md:py-1.5 ${t === activeTab ? 'bg-slate-200 font-semibold' : 'bg-white hover:bg-slate-100'}`}
            >
              {t.label} <span className="text-slate-500">{data?.counts[t.key] ?? ''}</span>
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
                    maxLength={200}
                    value={draft[f.key]}
                    onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })}
                    className={`${input} mt-1 border-slate-300 font-normal`}
                  />
                </label>
              ))}
              <div>
                <span aria-hidden="true" className="mb-1 block text-xs font-semibold text-slate-500">Status</span>
                <Select
                  label="Status"
                  placeholder="All statuses"
                  value={draft.status}
                  options={[{ value: '', label: 'All statuses' }, ...filterStatuses.map((s) => ({ value: s, label: statusLabel(s) }))]}
                  onChange={(status) => setDraft({ ...draft, status })}
                />
              </div>
              {isAdmin && (
                <div>
                  <span aria-hidden="true" className="mb-1 block text-xs font-semibold text-slate-500">Requester</span>
                  <Select
                    label="Requester"
                    placeholder="All requesters"
                    value={draft.requester}
                    options={[{ value: '', label: 'All requesters' }, ...(data?.requesters ?? []).map((u) => ({ value: u, label: u }))]}
                    onChange={(requester) => setDraft({ ...draft, requester })}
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

        {onCreate && (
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
                {t.label}: {t.key === 'status' ? statusLabel(filters.status as ItemStatus) : filters[t.key]}
                <button type="button" aria-label={`Remove filter ${t.label}`} onClick={() => apply({ ...filters, [t.key]: '' })} className="h-5 w-5 rounded text-slate-500 hover:bg-slate-300">
                  ✕
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {error.message}.{data && ' Showing the last loaded data.'}
        </p>
      )}
      {!data && !error && <p className="text-sm text-slate-500">Loading...</p>}
      {data && !loading && shown.length === 0 && <p className={`${card} text-sm text-slate-500`}>No matching requests.</p>}

      {renderDetail && (active || selectedId) && (
        <div className="grid min-h-0 flex-1 grid-cols-[18rem_minmax(0,1fr)] gap-4 xl:grid-cols-[24rem_minmax(0,1fr)]">
          <div className={`${card} flex min-h-0 flex-col overflow-hidden !p-0`}>
          <div className={columnHead}>
            <span>{title}</span>
            <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] text-slate-600">{total}</span>
          </div>
          <ul key={page} className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
            {shown.map((r) => {
              const on = r.prId === active?.prId
              return (
                <li key={r.prId}>
                  <button
                    type="button"
                    aria-current={on}
                    onClick={() => onOpen(r.prId)}
                    className={`block w-full rounded-lg px-3 py-2.5 text-left text-sm ${on ? 'bg-slate-200' : 'hover:bg-slate-100'}`}
                  >
                    <span className="flex justify-between gap-2">
                      <span className="min-w-0 truncate">
                        <b>{r.no}</b> · {unique(r.items.map((i) => departmentLabel(i.department)))}
                      </span>
                      <RequestPill items={r.items} />
                    </span>
                    <span className="block truncate">{r.purpose}</span>
                    <span className={`block truncate ${on ? 'text-slate-600' : 'text-slate-500'}`}>
                      {formatDate(r.createdAt)} · {unique(r.items.map((i) => i.pic))}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
          {pager && <div className="border-t border-slate-200 p-2">{pager}</div>}
          </div>
          <div className="flex min-h-0 flex-col">{active ? renderDetail(active) : <p className={`${card} text-sm text-slate-500`}>Loading...</p>}</div>
        </div>
      )}

      <div className="space-y-2.5 lg:hidden">
        {shown.map((r) => (
          <button key={r.prId} type="button" onClick={() => onOpen(r.prId)} className={`${card} block w-full text-left text-sm`}>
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
            <span className="block text-slate-500">{r.requester} · PIC: {unique(r.items.map((i) => i.pic))} · {formatDate(r.createdAt)}</span>
          </button>
        ))}
        {pager}
      </div>

      {onCreate && (
        <button type="button" onClick={onCreate} className={`${btn.primary} fixed bottom-4 right-4 rounded-full shadow-lg md:hidden`}>
          + New Request
        </button>
      )}
    </div>
  )
}
