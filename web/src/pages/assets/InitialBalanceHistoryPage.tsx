import { useState } from 'react'
import { conditionClass, fmtDate, fmtTs, useAssets } from './data'

// Riwayat Form Initial Balance (referensi: branch inventory-assets). Frontend saja, data contoh.
export default function InitialBalanceHistoryPage() {
  const db = useAssets()
  const [q, setQ] = useState('')
  const [preview, setPreview] = useState<string | null>(null)

  const namaKat = (k1: string, k2?: string) => {
    const a = db.kategori.find((k) => k.kode === k1)
    if (k2 === undefined) return a?.nama ?? k1
    return a?.sub.find((s) => s.kode === k2)?.nama ?? k2
  }

  const rows = db.opname
    .filter((o) => o.sumber === 'initial_balance')
    .map((o) => ({ ...o, sku: db.sku.find((s) => s.sku_id === o.sku_id) }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
  const t = q.trim().toLowerCase()
  const filtered = rows.filter((r) =>
    [r.sku_id, r.sku?.item_name, r.location, r.pic, r.condition, namaKat(r.sku?.kategori_1 ?? '')]
      .join(' ')
      .toLowerCase()
      .includes(t),
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Riwayat Initial Balance</h1>
          <p className="mt-1 text-sm text-slate-500">Data contoh, belum tersambung ke API.</p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="search"
            placeholder="Cari SKU, barang, lokasi, PIC..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="w-72 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-200"
          />
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">{filtered.length}</span>
        </div>
      </div>

      {filtered.length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
          {rows.length ? 'Tidak ditemukan' : 'Belum ada data'}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {filtered.map((r) => (
          <article key={r.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-sm font-semibold text-amber-700">{r.sku_id}</span>
              <span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${conditionClass[r.condition]}`}>
                {r.condition}
              </span>
            </div>
            <h3 className="mt-1.5 font-semibold text-slate-900">{r.sku?.item_name ?? '-'}</h3>
            <div className="text-xs text-slate-500">
              {namaKat(r.sku?.kategori_1 ?? '')} › {namaKat(r.sku?.kategori_1 ?? '', r.sku?.kategori_2 ?? '')}
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
              <Meta label="Qty" value={`${r.qty} ${r.sku?.unit ?? ''}`} />
              <Meta label="Tanggal" value={fmtDate(r.so_date)} />
              <Meta label="Lokasi" value={r.location} />
              <Meta label="PIC" value={r.pic} />
            </dl>
            {r.foto.length > 0 && (
              <div className="mt-3 flex gap-2">
                {r.foto.map((src) => (
                  <button key={src} type="button" onClick={() => setPreview(src)}>
                    <img src={src} alt="Foto" className="h-12 w-12 rounded-md object-cover" />
                  </button>
                ))}
              </div>
            )}
            <div className="mt-3 border-t border-slate-100 pt-2 text-xs text-slate-400">{fmtTs(r.created_at)}</div>
          </article>
        ))}
      </div>

      {preview && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/70 p-6" onClick={() => setPreview(null)}>
          <img src={preview} alt="Foto" className="max-h-full max-w-full rounded-lg" />
        </div>
      )}
    </div>
  )
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="truncate text-slate-800">{value}</dd>
    </div>
  )
}
