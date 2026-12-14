import { useState } from 'react'
import { conditionClass, fmtDate, fmtTs, useAssets } from './data'

// Riwayat Form Initial Balance (referensi: branch inventory-assets).
export default function InitialBalanceHistoryPage() {
  const db = useAssets()
  const [q, setQ] = useState('')
  const [preview, setPreview] = useState<string | null>(null)

  const namaKat = (k1: string, k2?: string) => {
    const a = db.kategori.find((k) => k.kode === k1)
    if (k2 === undefined) return a?.nama ?? k1
    return a?.sub.find((s) => s.kode === k2)?.nama ?? k2
  }

  // Baris dari initial_assets; kondisi dan foto dari stock opname awalnya.
  const rows = db.initial
    .map((i) => {
      const so = db.opname.find((o) => o.sku_id === i.sku_id && o.sumber === 'initial_balance')
      return { ...i, condition: so?.condition, foto: so?.foto ?? [], sku: db.sku.find((s) => s.sku_id === i.sku_id) }
    })
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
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
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <input
            type="search"
            placeholder="Cari SKU, barang, lokasi, PIC..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="w-full min-w-0 rounded-lg sm:w-72 border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-200"
          />
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">{filtered.length}</span>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full whitespace-nowrap text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              {['SKU ID', 'Nama Barang', 'Kategori', 'Qty', 'Kondisi', 'Tanggal', 'Lokasi', 'PIC', 'Foto', 'Dibuat'].map((h) => (
                <th key={h} className="px-4 py-3">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((r) => (
              <tr key={r.sku_id} className="hover:bg-slate-50">
                <td className="px-4 py-2.5 font-mono font-semibold text-amber-700">{r.sku_id}</td>
                <td className="px-4 py-2.5 text-slate-900">{r.sku?.item_name ?? '-'}</td>
                <td className="px-4 py-2.5">
                  {namaKat(r.sku?.kategori_1 ?? '')} › {namaKat(r.sku?.kategori_1 ?? '', r.sku?.kategori_2 ?? '')}
                </td>
                <td className="px-4 py-2.5">
                  {r.qty} {r.sku?.unit}
                </td>
                <td className="px-4 py-2.5">
                  {r.condition ? (
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${conditionClass[r.condition]}`}>
                      {r.condition}
                    </span>
                  ) : (
                    '-'
                  )}
                </td>
                <td className="px-4 py-2.5">{fmtDate(r.date)}</td>
                <td className="px-4 py-2.5">{r.location}</td>
                <td className="px-4 py-2.5">{r.pic}</td>
                <td className="px-4 py-2.5">
                  {r.foto.length === 0 ? (
                    '-'
                  ) : (
                    <div className="flex gap-1.5">
                      {r.foto.map((src) => (
                        <button key={src} type="button" onClick={() => setPreview(src)}>
                          <img src={src} alt="Foto" className="h-8 w-8 rounded object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                </td>
                <td className="px-4 py-2.5 text-slate-500">{fmtTs(r.timestamp)}</td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={10} className="px-4 py-8 text-center text-slate-500">
                  {rows.length ? 'Tidak ditemukan' : 'Belum ada data'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {preview && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/70 p-6" onClick={() => setPreview(null)}>
          <img src={preview} alt="Foto" className="max-h-full max-w-full rounded-lg" />
        </div>
      )}
    </div>
  )
}
