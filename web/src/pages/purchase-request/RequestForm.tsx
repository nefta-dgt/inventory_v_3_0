import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { api } from '../../api'
import { departmentLabel, newItem } from './data'
import type { Draft, FormOptions, Item } from './data'
import { actions, border, btn, card, input } from './ui'

interface Props {
  title: string
  initial: Draft
  onSave: (draft: Draft) => Promise<void>
  onCancel: () => void
}

const columns = 'md:grid-cols-[minmax(6rem,1fr)_minmax(8rem,2fr)_5rem_5rem_minmax(7rem,1fr)_minmax(8rem,1fr)_minmax(7rem,1fr)_2.5rem]'

export default function RequestForm({ title, initial, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState(initial)
  const [tried, setTried] = useState(false)
  const [options, setOptions] = useState<FormOptions>({ skus: [], departments: [] })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    api<FormOptions>('/purchasing/purchase-requests/form-options')
      .then(setOptions)
      .catch((e: Error) => setError(e.message))
  }, [])

  const setItem = (id: string, patch: Partial<Item>) =>
    setDraft((d) => ({ ...d, items: d.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }))
  const removeItem = (id: string) => setDraft((d) => ({ ...d, items: d.items.filter((i) => i.id !== id) }))

  const invalid = (i: Item, key: keyof Item) =>
    key === 'name' || key === 'unit' || key === 'requestBy' || key === 'department' ? !i[key]?.trim() : key === 'qty' && !(Number(i.qty) > 0)
  const valid =
    !!draft.date &&
    draft.items.every((i) => !invalid(i, 'name') && !invalid(i, 'unit') && !invalid(i, 'qty') && !invalid(i, 'requestBy') && !invalid(i, 'department'))

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!valid) return setTried(true)
    if (saving) return
    setSaving(true)
    setError('')
    onSave(draft).catch((err: Error) => {
      setError(err.message)
      setSaving(false)
    })
  }

  const field = (item: Item, index: number, key: Exclude<keyof Item, 'id' | 'prdId'>, label: string, extra: object, wide = true) => (
    <label className={`${wide ? 'col-span-2' : ''} md:col-span-1`}>
      <span className="mb-1 block text-xs font-semibold text-slate-500 md:sr-only">{label} <span className="sr-only">baris {index + 1}</span></span>
      <input
        {...extra}
        value={item[key]}
        aria-invalid={tried && invalid(item, key)}
        onChange={(e) => {
          const value = e.target.value
          // SKU dikenal: isi nama dan satuan otomatis
          const found = key === 'sku' && options.skus.find((s) => s.sku_id === value)
          setItem(item.id, found ? { sku: value, name: found.sku_name, unit: found.uom ?? '' } : { [key]: value })
        }}
        className={`${input} ${border(tried && invalid(item, key))}`}
      />
    </label>
  )

  return (
    <form onSubmit={submit} noValidate className="space-y-4 pb-20 md:pb-0">
      <button type="button" onClick={onCancel} className={btn.plain}>← Kembali</button>
      <h1 className="text-xl font-semibold">{title}</h1>

      <div className={`${card} grid gap-3 md:grid-cols-3`}>
        <label className="text-xs font-semibold text-slate-500">
          Purchase Purpose
          <input
            placeholder="Opsional"
            value={draft.purpose}
            onChange={(e) => setDraft({ ...draft, purpose: e.target.value })}
            className={`${input} border-slate-300 mt-1 font-normal text-slate-900`}
          />
        </label>
        <label className="text-xs font-semibold text-slate-500">
          Tanggal *
          <input
            type="date"
            value={draft.date}
            aria-invalid={tried && !draft.date}
            onChange={(e) => setDraft({ ...draft, date: e.target.value })}
            className={`${input} ${border(tried && !draft.date)} mt-1 font-normal text-slate-900`}
          />
        </label>
        <label className="text-xs font-semibold text-slate-500">
          Catatan request
          <input
            placeholder="Opsional"
            value={draft.remarks}
            onChange={(e) => setDraft({ ...draft, remarks: e.target.value })}
            className={`${input} border-slate-300 mt-1 font-normal text-slate-900`}
          />
        </label>
      </div>

      <div className={card}>
        <div className="mb-3 flex justify-between text-sm">
          <b>Daftar barang ({draft.items.length})</b>
          <span className="text-slate-500">SKU boleh kosong</span>
        </div>
        <div aria-hidden="true" className={`mb-1 hidden gap-2 text-xs font-semibold text-slate-500 md:grid ${columns}`}>
          <span>SKU</span><span>Nama Barang *</span><span>Satuan *</span><span>Qty *</span><span>Request By *</span><span>Department *</span><span>Keterangan</span>
        </div>

        {draft.items.map((item, n) => (
          <div key={item.id} className={`mb-3 grid grid-cols-2 gap-2 rounded-xl border border-slate-200 p-3 md:mb-2 md:border-0 md:p-0 ${columns}`}>
            <div className="col-span-2 flex items-center justify-between text-sm font-semibold md:hidden">
              Barang {n + 1}
              {draft.items.length > 1 && (
                <button type="button" onClick={() => removeItem(item.id)} className={btn.danger}>Hapus</button>
              )}
            </div>
            {field(item, n, 'sku', 'SKU', { list: 'sku-list', placeholder: 'Opsional' })}
            {field(item, n, 'name', 'Nama Barang', { placeholder: 'Nama barang' })}
            {field(item, n, 'unit', 'Satuan', { placeholder: 'pcs' }, false)}
            {field(item, n, 'qty', 'Qty', { type: 'number', min: 0, step: 'any', inputMode: 'decimal', placeholder: '0' }, false)}
            {field(item, n, 'requestBy', 'Request By', { placeholder: 'Nama peminta' })}
            <label className="col-span-2 md:col-span-1">
              <span className="mb-1 block text-xs font-semibold text-slate-500 md:sr-only">Department <span className="sr-only">baris {n + 1}</span></span>
              <select
                value={item.department}
                aria-invalid={tried && !item.department}
                onChange={(e) => setItem(item.id, { department: e.target.value })}
                className={`${input} ${border(tried && !item.department)}`}
              >
                <option value="">Pilih department</option>
                {options.departments.map((d) => (
                  <option key={d} value={d}>{departmentLabel(d)}</option>
                ))}
              </select>
            </label>
            {field(item, n, 'remarks', 'Keterangan', { placeholder: 'Opsional' })}
            <button
              type="button"
              aria-label={`Hapus baris ${n + 1}`}
              disabled={draft.items.length === 1}
              onClick={() => removeItem(item.id)}
              className="hidden rounded-lg border border-red-200 text-red-700 hover:bg-red-50 disabled:opacity-30 md:block"
            >
              ✕
            </button>
          </div>
        ))}

        <datalist id="sku-list">
          {options.skus.map((s) => (
            <option key={s.sku_id} value={s.sku_id}>{s.sku_name}</option>
          ))}
        </datalist>
        <button
          type="button"
          onClick={() => setDraft((d) => ({ ...d, items: [...d.items, newItem()] }))}
          className={`${btn.plain} w-full border-dashed`}
        >
          + Tambah barang
        </button>
      </div>

      {tried && !valid && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">Lengkapi kolom yang ditandai.</p>
      )}

      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className={actions}>
        <button type="button" onClick={onCancel} className={btn.plain}>Batal</button>
        <button type="submit" disabled={saving} className={btn.primary}>{saving ? 'Menyimpan...' : 'Simpan Request'}</button>
      </div>
    </form>
  )
}
