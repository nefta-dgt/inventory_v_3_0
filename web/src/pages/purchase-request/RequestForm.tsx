import { useState } from 'react'
import type { FormEvent } from 'react'
import { newItem, SKU, UNITS, WAREHOUSES } from './data'
import type { Item, PurchaseRequest } from './data'
import { actions, border, btn, card, input } from './ui'

export type Draft = Pick<PurchaseRequest, 'date' | 'pic' | 'warehouse' | 'purpose' | 'note' | 'items'>

interface Props {
  title: string
  initial: Draft
  onSave: (draft: Draft) => void
  onCancel: () => void
}

const columns = 'md:grid-cols-[9rem_minmax(10rem,2fr)_6rem_6rem_minmax(8rem,1fr)_minmax(8rem,1fr)_2.5rem]'

export default function RequestForm({ title, initial, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState(initial)
  const [tried, setTried] = useState(false)

  const setItem = (id: string, patch: Partial<Item>) =>
    setDraft((d) => ({ ...d, items: d.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }))
  const removeItem = (id: string) => setDraft((d) => ({ ...d, items: d.items.filter((i) => i.id !== id) }))

  const invalid = (i: Item, key: Exclude<keyof Item, 'objects'>) =>
    key === 'name' || key === 'unit' ? !i[key].trim() : key === 'qty' && !(Number(i.qty) > 0)
  const valid =
    !!draft.pic.trim() &&
    !!draft.date &&
    !!draft.warehouse &&
    draft.items.every((i) => !invalid(i, 'name') && !invalid(i, 'unit') && !invalid(i, 'qty'))

  function submit(e: FormEvent) {
    e.preventDefault()
    if (valid) onSave(draft)
    else setTried(true)
  }

  const field = (item: Item, index: number, key: Exclude<keyof Item, 'id' | 'objects'>, label: string, extra: object, wide = true) => (
    <label className={`${wide ? 'col-span-2' : ''} md:col-span-1`}>
      <span className="mb-1 block text-xs font-semibold text-slate-500 md:sr-only">{label} <span className="sr-only">baris {index + 1}</span></span>
      <input
        {...extra}
        value={item[key]}
        aria-invalid={tried && invalid(item, key)}
        onChange={(e) => {
          const value = e.target.value
          // SKU dikenal: isi nama dan satuan otomatis
          setItem(item.id, key === 'sku' && SKU[value] ? { sku: value, ...SKU[value] } : { [key]: value })
        }}
        className={`${input} ${border(tried && invalid(item, key))}`}
      />
    </label>
  )

  return (
    <form onSubmit={submit} noValidate className="space-y-4 pb-20 md:pb-0">
      <button type="button" onClick={onCancel} className={btn.plain}>← Kembali</button>
      <h1 className="text-xl font-semibold">{title}</h1>

      <div className={`${card} grid gap-3 md:grid-cols-2 xl:grid-cols-5`}>
        <label className="text-xs font-semibold text-slate-500">
          Tujuan Pengadaan
          <input
            value={draft.purpose}
            placeholder="Opsional"
            onChange={(e) => setDraft({ ...draft, purpose: e.target.value })}
            className={`${input} border-slate-300 mt-1 font-normal text-slate-900`}
          />
        </label>
        <label className="text-xs font-semibold text-slate-500">
          PIC Request *
          <input
            value={draft.pic}
            placeholder="Nama peminta"
            aria-invalid={tried && !draft.pic.trim()}
            onChange={(e) => setDraft({ ...draft, pic: e.target.value })}
            className={`${input} ${border(tried && !draft.pic.trim())} mt-1 font-normal text-slate-900`}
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
          Gudang Tujuan *
          <select
            value={draft.warehouse}
            aria-invalid={tried && !draft.warehouse}
            onChange={(e) => setDraft({ ...draft, warehouse: e.target.value })}
            className={`${input} ${border(tried && !draft.warehouse)} mt-1 font-normal text-slate-900`}
          >
            <option value="">Pilih gudang</option>
            {WAREHOUSES.map((w) => (
              <option key={w}>{w}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-semibold text-slate-500">
          Catatan request
          <input
            value={draft.note}
            placeholder="Opsional"
            onChange={(e) => setDraft({ ...draft, note: e.target.value })}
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
          <span>SKU</span><span>Nama Barang *</span><span>Satuan *</span><span>Qty *</span><span>Object</span><span>Keterangan</span>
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
            <details className="col-span-2 md:col-span-1">
              <summary className={`${input} cursor-pointer truncate border-slate-300`} aria-label={`Object baris ${n + 1}`}>
                {item.objects.join(', ') || 'Pilih object'}
              </summary>
              <div className="mt-1 space-y-1 rounded-lg border border-slate-200 p-2 text-sm">
                {UNITS.map((u) => (
                  <label key={u} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={item.objects.includes(u)}
                      onChange={(e) => setItem(item.id, { objects: e.target.checked ? [...item.objects, u] : item.objects.filter((o) => o !== u) })}
                    />
                    {u}
                  </label>
                ))}
              </div>
            </details>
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
          {Object.entries(SKU).map(([code, s]) => (
            <option key={code} value={code}>{s.name}</option>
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

      <div className={actions}>
        <button type="button" onClick={onCancel} className={btn.plain}>Batal</button>
        <button type="submit" className={btn.primary}>Simpan Request</button>
      </div>
    </form>
  )
}
