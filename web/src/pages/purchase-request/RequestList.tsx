import { useState } from 'react'
import type { ReactNode } from 'react'
import { STATUS_LABEL } from './data'
import type { PurchaseRequest, Status } from './data'
import { btn, card, formatDate, input, StatusPill } from './ui'

interface Props {
  requests: PurchaseRequest[]
  selected?: string
  renderDetail?: (r: PurchaseRequest) => ReactNode // hanya desktop
  onOpen: (no: string) => void
  onCreate: () => void
}

export default function RequestList({ requests, selected, renderDetail, onOpen, onCreate }: Props) {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Status | 'semua'>('semua')

  const rows = requests.filter(
    (r) =>
      (filter === 'semua' || r.status === filter) &&
      [r.no, r.user, r.pic, r.warehouse, ...r.items.flatMap((i) => [i.sku, i.name, i.remarks])].join(' ').toLowerCase().includes(search.trim().toLowerCase()),
  )

  // Desktop: tinggi layar dikurangi header (3.5rem) dan padding main (3rem), hanya tabel yang scroll.
  // Handphone: halaman scroll biasa, kotak filter menempel di bawah header.
  const active = rows.find((r) => r.no === selected) ?? rows[0]

  return (
    <div className="flex flex-col gap-4 pb-20 md:h-[calc(100dvh-6.5rem)] md:pb-0">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Purchase Request</h1>
        <button type="button" onClick={onCreate} className={`${btn.primary} hidden md:block`}>
          + Buat Request
        </button>
      </div>

      <div className={`${card} sticky top-14 z-[5] space-y-3 md:static`}>
        <input
          aria-label="Cari"
          placeholder="Cari nomor, PIC, SKU, atau nama barang"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={`${input} border-slate-300`}
        />
        <div className="flex gap-2 overflow-x-auto">
          {(['semua', 'pending', 'approved', 'declined', 'cancelled'] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={filter === s}
              onClick={() => setFilter(s)}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm ${
                filter === s ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 hover:bg-slate-100'
              }`}
            >
              {s === 'semua' ? 'Semua' : STATUS_LABEL[s]} {requests.filter((r) => s === 'semua' || r.status === s).length}
            </button>
          ))}
        </div>
      </div>

      {rows.length === 0 && <p className={`${card} text-sm text-slate-500`}>Tidak ada request yang cocok.</p>}

      {renderDetail && active && (
        <div className="grid min-h-0 flex-1 grid-cols-[18rem_minmax(0,1fr)] gap-4 xl:grid-cols-[24rem_minmax(0,1fr)]">
          <ul className={`${card} space-y-1 overflow-y-auto !p-2`}>
            {rows.map((r) => {
              const on = r === active
              return (
                <li key={r.no}>
                  <button
                    type="button"
                    aria-current={on}
                    onClick={() => onOpen(r.no)}
                    className={`block w-full rounded-lg px-3 py-2.5 text-left text-sm ${on ? 'bg-slate-900 text-white' : 'hover:bg-slate-100'}`}
                  >
                    <span className="flex justify-between gap-2">
                      <span className="min-w-0 truncate">
                        <b>{r.no}</b> · {r.warehouse}
                      </span>
                      <StatusPill status={r.status} />
                    </span>
                    <span className={`block ${on ? 'text-slate-300' : 'text-slate-500'}`}>
                      {r.pic} · {formatDate(r.date)} · {r.items.length} barang
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
          <div className="min-h-0 overflow-y-auto">{renderDetail(active)}</div>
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
