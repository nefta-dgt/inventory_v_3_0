import { useState } from 'react'
import type { FormEvent } from 'react'
import { fmtTs, saveSku, useAssets } from './data'
import type { SkuAsset } from './data'
import { Field, inputClass } from './InitialBalanceFormPage'
import Modal from './Modal'

// Daftar SKU aset (referensi: branch inventory-assets). SKU baru dibuat lewat Form Initial Balance.
// Frontend saja, data contoh.
export default function SkuAssetListPage() {
  const db = useAssets()
  const [q, setQ] = useState('')
  const [form, setForm] = useState<SkuAsset | null>(null)

  const t = q.trim().toLowerCase()
  const rows = db.sku.filter((r) =>
    [r.sku_id, r.item_name, r.serial_number, r.merk, r.remarks].join(' ').toLowerCase().includes(t),
  )
  const katName = (k1: string) => db.kategori.find((k) => k.kode === k1)?.nama ?? k1

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!form || !form.item_name.trim() || !form.unit.trim()) return
    saveSku(form)
    setForm(null)
  }
  const set = (k: keyof SkuAsset, v: string) => setForm((f) => (f ? { ...f, [k]: v || null } : f))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">SKU Aset</h1>
          <p className="mt-1 text-sm text-slate-500">
            SKU baru dibuat lewat Form Initial Balance. Data contoh, belum tersambung ke API.
          </p>
        </div>
        <input
          type="search"
          placeholder="Cari SKU / barang / SN / merk..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="w-72 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-200"
        />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">SKU ID</th>
              <th className="px-4 py-3">Kategori</th>
              <th className="px-4 py-3">Nama Barang</th>
              <th className="px-4 py-3">Unit</th>
              <th className="px-4 py-3">Serial Number</th>
              <th className="px-4 py-3">Merk</th>
              <th className="px-4 py-3">Keterangan</th>
              <th className="px-4 py-3">Dibuat</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.sku_id} className="hover:bg-slate-50">
                <td className="whitespace-nowrap px-4 py-2.5 font-mono font-semibold text-amber-700">{r.sku_id}</td>
                <td className="px-4 py-2.5">
                  {katName(r.kategori_1)} <span className="text-slate-400">/ {r.kategori_2}</span>
                </td>
                <td className="px-4 py-2.5 text-slate-900">{r.item_name}</td>
                <td className="px-4 py-2.5">{r.unit}</td>
                <td className="px-4 py-2.5">{r.serial_number ?? '-'}</td>
                <td className="px-4 py-2.5">{r.merk ?? '-'}</td>
                <td className="px-4 py-2.5 text-slate-600">{r.remarks ?? '-'}</td>
                <td className="whitespace-nowrap px-4 py-2.5 text-slate-400">{fmtTs(r.created_at)}</td>
                <td className="px-4 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => setForm({ ...r })}
                    className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-100"
                  >
                    Ubah
                  </button>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                  Tidak ada data
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {form && (
        <Modal title={`Ubah ${form.sku_id}`} onClose={() => setForm(null)} onSubmit={submit}>
          <Field label="Nama Barang" id="item_name">
            <input id="item_name" required className={inputClass()} value={form.item_name} onChange={(e) => set('item_name', e.target.value)} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Unit" id="unit">
              <input id="unit" required className={inputClass()} value={form.unit} onChange={(e) => set('unit', e.target.value)} />
            </Field>
            <Field label="Merk" id="merk">
              <input id="merk" className={inputClass()} value={form.merk ?? ''} onChange={(e) => set('merk', e.target.value)} />
            </Field>
          </div>
          <Field label="Serial Number" id="serial_number">
            <input id="serial_number" className={inputClass()} value={form.serial_number ?? ''} onChange={(e) => set('serial_number', e.target.value)} />
          </Field>
          <Field label="Keterangan" id="remarks">
            <textarea id="remarks" rows={3} className={inputClass()} value={form.remarks ?? ''} onChange={(e) => set('remarks', e.target.value)} />
          </Field>
        </Modal>
      )}
    </div>
  )
}
