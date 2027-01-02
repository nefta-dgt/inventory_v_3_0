import { useState } from 'react'
import type { FormEvent } from 'react'
import { CONDITIONS, conditionClass, conditionLabel, errorText, fmtDate, fmtTs, saveOpname, useAssets } from './data'
import type { Condition, StockOpname } from './data'
import { Field, inputClass } from './InitialBalanceFormPage'
import Modal from './Modal'

// Stock opname aset (referensi: branch inventory-assets).
type FormRow = Omit<StockOpname, 'id' | 'timestamp' | 'user_id' | 'sumber'> & { id?: number }

const emptyRow = (): FormRow => ({
  sku_id: '',
  so_date: new Date().toISOString().slice(0, 10),
  qty: 0,
  condition: 'Baik',
  location: '',
  pic: '',
  foto: [],
})

export default function StockOpnamePage() {
  const db = useAssets()
  const [q, setQ] = useState('')
  const [cond, setCond] = useState('')
  const [soDate, setSoDate] = useState('')
  const [form, setForm] = useState<FormRow | null>(null)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)

  const skuOf = (id: string) => db.sku.find((s) => s.sku_id === id)
  const dates = [...new Set(db.opname.map((r) => r.so_date))].sort().reverse()
  const t = q.trim().toLowerCase()
  const rows = db.opname
    .filter(
      (r) =>
        (!cond || r.condition === cond) &&
        (!soDate || r.so_date === soDate) &&
        [r.sku_id, skuOf(r.sku_id)?.item_name, r.location, r.pic].join(' ').toLowerCase().includes(t),
    )
    .sort((a, b) => b.so_date.localeCompare(a.so_date) || b.id - a.id)

  // Lokasi terakhir SKU dipakai sebagai isian awal.
  const pickSku = (sku_id: string) =>
    setForm((f) =>
      f
        ? {
            ...f,
            sku_id,
            location:
              f.location || [...db.opname].reverse().find((o) => o.sku_id === sku_id)?.location || '',
          }
        : f,
    )

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving || !form || !Number.isInteger(form.qty) || form.qty < 0 || !form.sku_id || !form.so_date || !form.location.trim() || !form.pic.trim()) return
    setSaving(true)
    setFailed(null)
    try {
      await saveOpname({ ...form, qty: Number(form.qty) })
      setForm(null)
    } catch (err) {
      setFailed(errorText(err))
    } finally {
      setSaving(false)
    }
  }
  const set = <K extends keyof FormRow>(k: K, v: FormRow[K]) => setForm((f) => (f ? { ...f, [k]: v } : f))

  const selectClass =
    'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-200'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Asset Stock Opname</h1>
        </div>
        <button
          type="button"
          onClick={() => {
            setForm(emptyRow())
            setFailed(null)
          }}
          className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-600"
        >
          + Stock Opname
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          type="search"
          placeholder="Search SKU / item / location / PIC..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className={`w-72 ${selectClass}`}
        />
        <select value={soDate} onChange={(e) => setSoDate(e.target.value)} className={selectClass}>
          <option value="">All SO dates</option>
          {dates.map((d) => (
            <option key={d} value={d}>
              {fmtDate(d)}
            </option>
          ))}
        </select>
        <select value={cond} onChange={(e) => setCond(e.target.value)} className={selectClass}>
          <option value="">All conditions</option>
          {CONDITIONS.map((c) => (
            <option key={c} value={c}>{conditionLabel[c]}</option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">SO Date</th>
              <th className="px-4 py-3">SKU ID</th>
              <th className="px-4 py-3">Item</th>
              <th className="px-4 py-3">Qty</th>
              <th className="px-4 py-3">Condition</th>
              <th className="px-4 py-3">Location</th>
              <th className="px-4 py-3">PIC</th>
              <th className="px-4 py-3">Source</th>
              <th className="px-4 py-3">Recorded</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => {
              const sku = skuOf(r.sku_id)
              return (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="whitespace-nowrap px-4 py-2.5">{fmtDate(r.so_date)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono font-semibold text-amber-700">{r.sku_id}</td>
                  <td className="px-4 py-2.5 text-slate-900">{sku?.item_name ?? '-'}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">
                    {r.qty} {sku?.unit}
                  </td>
                  <td className="px-4 py-2.5">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${conditionClass[r.condition]}`}>
                      {conditionLabel[r.condition]}
                    </span>
                  </td>
                  <td className="px-4 py-2.5">{r.location}</td>
                  <td className="px-4 py-2.5">{r.pic}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-500">
                    {r.sumber === 'initial_balance' ? 'Initial Balance' : 'Manual'}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-slate-400">{fmtTs(r.timestamp)}</td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setForm({ ...r })
                        setFailed(null)
                      }}
                      className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-100"
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              )
            })}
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
        <Modal
          title={form.id ? `Edit Stock Opname #${form.id}` : 'New Stock Opname'}
          onClose={() => setForm(null)}
          onSubmit={submit}
        >
          <Field label="SO Date" id="so_date">
            <input id="so_date" type="date" required className={inputClass()} value={form.so_date} onChange={(e) => set('so_date', e.target.value)} />
          </Field>
          <Field label="SKU" id="sku_id">
            <select id="sku_id" required className={inputClass()} value={form.sku_id} onChange={(e) => pickSku(e.target.value)}>
              <option value="">-- select SKU --</option>
              {db.sku.map((s) => (
                <option key={s.sku_id} value={s.sku_id}>
                  {s.sku_id} · {s.item_name}
                  {s.serial_number ? ` (${s.serial_number})` : ''}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Qty" id="qty">
              <input id="qty" type="number" min={0} required className={inputClass()} value={form.qty} onChange={(e) => set('qty', Number(e.target.value))} />
            </Field>
            <Field label="Condition" id="condition">
              <select id="condition" className={inputClass()} value={form.condition} onChange={(e) => set('condition', e.target.value as Condition)}>
                {CONDITIONS.map((c) => (
                  <option key={c} value={c}>{conditionLabel[c]}</option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Location" id="location">
            <input id="location" required maxLength={150} className={inputClass()} value={form.location} onChange={(e) => set('location', e.target.value)} />
          </Field>
          <Field label="PIC" id="pic">
            <input id="pic" required maxLength={100} className={inputClass()} value={form.pic} onChange={(e) => set('pic', e.target.value)} />
          </Field>
          {failed && <p role="alert" className="text-sm text-rose-600">{failed}</p>}
        </Modal>
      )}
    </div>
  )
}
