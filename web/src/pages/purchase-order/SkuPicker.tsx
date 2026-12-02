import { useMemo, useState } from 'react'
import type { FormOptions } from './types'

interface Props {
  skus: FormOptions['skus']
  value: string
  onSelect: (sku: FormOptions['skus'][number]) => void
}

// Combobox ringan: ketik untuk cari SKU, klik untuk pilih.
export default function SkuPicker({ skus, value, onSelect }: Props) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)

  const selected = skus.find((s) => s.sku_id === value)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return skus.slice(0, 30)
    return skus.filter((s) => s.sku_name.toLowerCase().includes(q) || s.sku_id.toLowerCase().includes(q)).slice(0, 30)
  }, [skus, query])

  return (
    <div className="relative">
      <input
        value={open ? query : selected?.sku_name ?? ''}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => {
          setOpen(true)
          setQuery('')
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder="Cari SKU atau nama barang..."
        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
      />
      {open && (
        <div className="absolute inset-x-0 z-20 mt-1 max-h-60 overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
          {filtered.length === 0 && <p className="px-3 py-2 text-sm text-slate-400">Tidak ditemukan</p>}
          {filtered.map((s) => (
            <button
              key={s.sku_id}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault()
                onSelect(s)
                setOpen(false)
              }}
              className="flex w-full flex-col items-start px-3 py-1.5 text-left text-sm hover:bg-slate-50"
            >
              <span className="font-medium text-slate-800">{s.sku_name}</span>
              <span className="text-xs text-slate-400">
                {s.sku_id} &middot; {s.uom}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
