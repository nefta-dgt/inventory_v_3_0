import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { STATUS_LABEL } from './data'
import type { PurchaseRequest, Status } from './data'
import { btn, card, columnHead, formatDate, input, StatusPill } from './ui'

interface Props {
  requests: PurchaseRequest[]
  isAdmin: boolean
  selected?: string
  renderDetail?: (r: PurchaseRequest) => ReactNode // hanya desktop
  onOpen: (no: string) => void
  onCreate: () => void
}

const EMPTY = { q: '', id: '', pic: '', sku: '', creator: '', from: '', to: '' }
type Filters = typeof EMPTY
const FIELDS: { key: keyof Filters; label: string; placeholder?: string; type?: string }[] = [
  { key: 'q', label: 'Kata kunci', placeholder: 'Nomor, PIC, SKU, atau nama barang' },
  { key: 'id', label: 'PR-id', placeholder: 'mis. PR-10' },
  { key: 'pic', label: 'PIC', placeholder: 'mis. Budi' },
  { key: 'sku', label: 'SKU', placeholder: 'mis. BRG-0001' },
]
const DOT: Record<Status, string> = { pending: 'bg-amber-500', approved: 'bg-green-600', declined: 'bg-red-600', cancelled: 'bg-slate-400' }
const has = (text: string, q: string) => text.toLowerCase().includes(q.trim().toLowerCase())

// Pengganti <select>: daftar pilihan bawaan sistem tidak bisa diberi gaya
function CreatorSelect({ value, options, onChange }: { value: string; options: string[]; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <span className="block text-xs font-semibold text-slate-500">Pembuat</span>
      <button type="button" aria-label="Pembuat" aria-expanded={open} onClick={() => setOpen(!open)} className={`${input} mt-1 flex items-center justify-between gap-2 border-slate-300 text-left`}>
        <span className="truncate">{value || 'Semua pembuat'}</span>
        <svg viewBox="0 0 24 24" className={`h-4 w-4 shrink-0 fill-none stroke-slate-500 ${open ? 'rotate-180' : ''}`} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {open && (
        <ul className="absolute inset-x-0 top-full z-10 mt-1 max-h-52 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 text-sm shadow-lg">
          {['', ...options].map((o) => (
            <li key={o}>
              <button
                type="button"
                aria-pressed={value === o}
                // Safari/macOS tidak memfokuskan tombol saat diklik; cegah daftar tertutup sebelum klik terbaca
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChange(o)
                  setOpen(false)
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left ${value === o ? 'bg-slate-200 font-medium' : 'hover:bg-slate-100'}`}
              >
                <span className="truncate">{o || 'Semua pembuat'}</span>
                {value === o && <span aria-hidden>✓</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function RequestList({ requests, isAdmin, selected, renderDetail, onOpen, onCreate }: Props) {
  const [filters, setFilters] = useState<Filters>(EMPTY) // yang sudah diterapkan
  const [draft, setDraft] = useState<Filters>(EMPTY) // isi popover
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState<Status | 'semua'>('semua')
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
  const tags = [...FIELDS, { key: 'creator' as const, label: 'Pembuat' }, { key: 'from' as const, label: 'Dari' }, { key: 'to' as const, label: 'Sampai' }].filter((f) => filters[f.key].trim())
  const pendingCount = requests.filter((r) => r.status === 'pending').length

  const rows = requests.filter(
    (r) =>
      (filter === 'semua' || r.status === filter) &&
      has([r.no, r.user, r.pic, r.warehouse, r.purpose, ...r.items.flatMap((i) => [i.sku, i.name, i.remarks, ...i.objects])].join(' '), filters.q) &&
      has(r.no, filters.id) &&
      has(r.pic, filters.pic) &&
      (!filters.sku.trim() || r.items.some((i) => has(i.sku, filters.sku))) &&
      (!filters.creator || r.user === filters.creator) &&
      (!filters.from || r.date >= filters.from) &&
      (!filters.to || r.date <= filters.to),
  )

  // Desktop: tinggi layar dikurangi header (3.5rem) dan padding main (3rem), hanya tabel yang scroll.
  // Handphone: halaman scroll biasa, chip filter menempel di bawah header.
  const active = rows.find((r) => r.no === selected) ?? rows[0]

  return (
    <div className="flex flex-col gap-4 pb-20 md:h-[calc(100dvh-6.5rem)] md:pb-0">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold leading-tight">Purchase Request</h1>
          <p className="text-sm text-slate-500">
            {!isAdmin ? (
              `${pendingCount} request Anda masih pending`
            ) : pendingCount > 0 ? (
              <>
                <b className="font-semibold text-amber-700">{pendingCount} permintaan</b> menunggu persetujuan
              </>
            ) : (
              'Tidak ada permintaan yang menunggu persetujuan'
            )}
          </p>
        </div>

        <div ref={box} className="relative">
          <button
            type="button"
            aria-label="Cari dan filter"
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
                <CreatorSelect
                  value={draft.creator}
                  options={[...new Set(requests.map((r) => r.user))].sort()}
                  onChange={(creator) => setDraft({ ...draft, creator })}
                />
              )}
              <div className="grid grid-cols-2 gap-2">
                {(['from', 'to'] as const).map((k) => (
                  <label key={k} className="block text-xs font-semibold text-slate-500">
                    {k === 'from' ? 'Dari tanggal' : 'Sampai'}
                    <input type="date" value={draft[k]} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} className={`${input} mt-1 border-slate-300 font-normal`} />
                  </label>
                ))}
              </div>
              <div className="flex items-center justify-between">
                <button type="button" onClick={() => setDraft(EMPTY)} className="text-sm text-slate-500 underline">
                  Reset
                </button>
                <button type="submit" className={btn.primary}>
                  Terapkan
                </button>
              </div>
            </form>
          )}
        </div>

        <button type="button" onClick={onCreate} className={`${btn.primary} hidden md:block`}>
          + Buat Request
        </button>
      </div>

      <div className="sticky top-14 z-[5] -mx-1 space-y-2 bg-slate-50 px-1 py-1 md:static">
        <div className="flex gap-2 overflow-x-auto">
          {(['semua', 'pending', 'approved', 'declined', 'cancelled'] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={filter === s}
              onClick={() => setFilter(s)}
              className={`flex shrink-0 items-center rounded-full border px-3.5 py-1.5 text-sm ${
                filter === s ? 'border-slate-400 bg-slate-200 font-medium' : 'border-slate-300 bg-white hover:bg-slate-100'
              }`}
            >
              {s !== 'semua' && <span className={`mr-1.5 inline-block h-2 w-2 rounded-full ${DOT[s]}`} />}
              {s === 'semua' ? 'Semua' : STATUS_LABEL[s]} {requests.filter((r) => s === 'semua' || r.status === s).length}
            </button>
          ))}
        </div>
        {tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            Filter aktif:
            {tags.map((t) => (
              <span key={t.key} className="inline-flex h-[26px] items-center gap-1 rounded-md bg-slate-200 pl-2.5 pr-1 text-slate-900">
                {t.label}: {filters[t.key]}
                <button type="button" aria-label={`Hapus filter ${t.label}`} onClick={() => apply({ ...filters, [t.key]: '' })} className="h-5 w-5 rounded text-slate-500 hover:bg-slate-300">
                  ✕
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {rows.length === 0 && <p className={`${card} text-sm text-slate-500`}>Tidak ada request yang cocok.</p>}

      {renderDetail && active && (
        <div className="grid min-h-0 flex-1 grid-cols-[18rem_minmax(0,1fr)] gap-4 xl:grid-cols-[24rem_minmax(0,1fr)]">
          <div className={`${card} flex min-h-0 flex-col overflow-hidden !p-0`}>
          <div className={columnHead}>
            <span>Purchase Request List</span>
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
                        <b>{r.no}</b> · {r.warehouse}
                      </span>
                      <StatusPill status={r.status} />
                    </span>
                    <span className="block truncate">{r.purpose || '—'}</span>
                    <span className={`block truncate ${on ? 'text-slate-600' : 'text-slate-500'}`}>
                      {formatDate(r.date)} · {r.pic}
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

      <div className="space-y-2.5 md:hidden">
        {rows.map((r) => (
          <button key={r.no} type="button" onClick={() => onOpen(r.no)} className={`${card} block w-full text-left text-sm`}>
            <span className="flex justify-between gap-2">
              <span className="min-w-0 truncate">
                <b>{r.no}</b> · {r.warehouse}
              </span>
              <StatusPill status={r.status} />
            </span>
            <span className="block">
              {r.items[0].name}
              {r.items.length > 1 && <span className="text-slate-500"> +{r.items.length - 1} lainnya</span>}
            </span>
            {r.items[0].remarks && <span className="block">Ket: {r.items[0].remarks}</span>}
            <span className="block text-slate-500">{r.user} · {r.pic} · {formatDate(r.date)}</span>
          </button>
        ))}
      </div>

      <button type="button" onClick={onCreate} className={`${btn.primary} fixed bottom-4 right-4 rounded-full shadow-lg md:hidden`}>
        + Buat Request
      </button>
    </div>
  )
}
