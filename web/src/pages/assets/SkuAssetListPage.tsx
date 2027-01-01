import { useState } from 'react'
import type { FormEvent } from 'react'
import { errorText, fmtTs, saveSku, useAssets } from './data'
import type { SkuAsset } from './data'
import { Field, inputClass } from './InitialBalanceFormPage'
import Modal from './Modal'

// Daftar SKU aset (referensi: branch inventory-assets). SKU baru dibuat lewat Form Initial Balance.
export default function SkuAssetListPage() {
  const db = useAssets()
  const [q, setQ] = useState('')
  const [form, setForm] = useState<SkuAsset | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)

  const t = q.trim().toLowerCase()
  const rows = db.sku.filter((r) =>
    [r.sku_id, r.item_name, r.serial_number, r.merk, r.remarks].join(' ').toLowerCase().includes(t),
  )
  const katName = (k1: string | null) => db.kategori.find((k) => k.kode === k1)?.nama ?? k1 ?? '-'

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving || !form || !form.item_name?.trim() || !form.unit?.trim()) return
    setSaving(true)
    setFailed(null)
    try {
      await saveSku(form, file)
      setForm(null)
    } catch (err) {
      setFailed(errorText(err))
    } finally {
      setSaving(false)
    }
  }
  const set = (k: keyof SkuAsset, v: string) => setForm((f) => (f ? { ...f, [k]: v || null } : f))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Asset SKUs</h1>
          <p className="mt-1 text-sm text-slate-500">
            New SKUs are created through the Initial Balance form.
          </p>
        </div>
        <input
          type="search"
          placeholder="Search SKU / item / SN / brand..."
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
              <th className="px-4 py-3">Photo</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Item Name</th>
              <th className="px-4 py-3">Unit</th>
              <th className="px-4 py-3">Serial Number</th>
              <th className="px-4 py-3">Brand</th>
              <th className="px-4 py-3">Remarks</th>
              <th className="px-4 py-3">Created</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.sku_id} className="hover:bg-slate-50">
                <td className="whitespace-nowrap px-4 py-2.5 font-mono font-semibold text-amber-700">{r.sku_id}</td>
                <td className="px-4 py-2.5">
                  {r.foto ? <img src={r.foto} alt={`Photo ${r.item_name}`} className="h-8 w-8 rounded object-cover" /> : '-'}
                </td>
                <td className="px-4 py-2.5">
                  {katName(r.kategori_1)} <span className="text-slate-400">/ {r.kategori_2 ?? '-'}</span>
                </td>
                <td className="px-4 py-2.5 text-slate-900">{r.item_name}</td>
                <td className="px-4 py-2.5">{r.unit}</td>
                <td className="px-4 py-2.5">{r.serial_number ?? '-'}</td>
                <td className="px-4 py-2.5">{r.merk ?? '-'}</td>
                <td className="px-4 py-2.5 text-slate-600">{r.remarks ?? '-'}</td>
                <td className="whitespace-nowrap px-4 py-2.5 text-slate-400">{fmtTs(r.timestamp)}</td>
                <td className="px-4 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => {
                      setForm({ ...r })
                      setFile(null)
                      setFailed(null)
                    }}
                    className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-100"
                  >
                    Edit
                  </button>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={10} className="px-4 py-8 text-center text-slate-500">
                  No data
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {form && (
        <Modal title={`Edit ${form.sku_id}`} onClose={() => setForm(null)} onSubmit={submit}>
          <Field label="Item Name" id="item_name">
            <input id="item_name" required maxLength={150} className={inputClass()} value={form.item_name} onChange={(e) => set('item_name', e.target.value)} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Unit" id="unit">
              <input id="unit" required maxLength={20} className={inputClass()} value={form.unit} onChange={(e) => set('unit', e.target.value)} />
            </Field>
            <Field label="Brand" id="merk">
              <input id="merk" maxLength={100} className={inputClass()} value={form.merk ?? ''} onChange={(e) => set('merk', e.target.value)} />
            </Field>
          </div>
          <Field label="Serial Number" id="serial_number">
            <input id="serial_number" maxLength={100} className={inputClass()} value={form.serial_number ?? ''} onChange={(e) => set('serial_number', e.target.value)} />
          </Field>
          <Field label="Photo" id="foto">
            <div className="flex items-center gap-3">
              {form.foto && <img src={form.foto} alt="Asset photo" className="h-16 w-16 rounded-lg object-cover" />}
              <input
                id="foto"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="text-sm"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (!file) return
                  setFile(file)
                  set('foto', URL.createObjectURL(file))
                }}
              />
              {form.foto && (
                <button type="button" onClick={() => {
                    setFile(null)
                    set('foto', '')
                  }} className="text-xs font-medium text-rose-600">
                  Delete
                </button>
              )}
            </div>
          </Field>
          <Field label="Remarks" id="remarks">
            <textarea id="remarks" rows={3} className={inputClass()} value={form.remarks ?? ''} onChange={(e) => set('remarks', e.target.value)} />
          </Field>
          {failed && <p role="alert" className="text-sm text-rose-600">{failed}</p>}
        </Modal>
      )}
    </div>
  )
}
