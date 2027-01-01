import { useMemo } from 'react'
import { departmentLabel } from './data'
import type { FormOptions, ItemDraft } from './data'
import { SearchSelect, Select } from './Dropdown'
import { border, btn, input } from './ui'

// Everything except SKU is required. A SKU that is filled in must exist.
const invalidField = (i: ItemDraft, key: keyof ItemDraft, options: FormOptions) => {
  if (key === 'sku') return !!i.sku.trim() && !options.skus.some((s) => s.sku_id === i.sku.trim())
  // Same limits as numeric(14,3) in the database
  if (key === 'qty') return !/^\d{1,11}(\.\d{1,3})?$/.test(i.qty) || Number(i.qty) <= 0
  return !i[key].trim()
}
const KEYS: (keyof ItemDraft)[] = ['sku', 'name', 'unit', 'qty', 'pic', 'department', 'object']
export const validItem = (i: ItemDraft, options: FormOptions) => KEYS.every((key) => !invalidField(i, key, options))

// Shown in place of a form until its choices are loaded
export const OptionsNotice = ({ error, retry }: { error: string; retry: () => void }) =>
  error ? (
    <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-red-700">
      {error}
      <button type="button" onClick={retry} className={btn.plain}>Try again</button>
    </div>
  ) : (
    <p className="text-sm text-slate-500">Loading...</p>
  )

interface Props {
  options: FormOptions
  item: ItemDraft
  index: number
  tried: boolean // show what is missing
  row?: boolean // one row when the card is wide enough; the caller then shows the column titles
  onChange: (patch: Partial<ItemDraft>) => void
}

// The fields of one item, placed in a two-column grid by the caller
export default function ItemFields({ options, item, index, tried, row = false, onChange }: Props) {
  const full = `col-span-2 ${row ? '@min-[52rem]:col-span-1' : ''}`
  const title = `mb-1 block text-xs font-semibold text-slate-500 ${row ? '@min-[52rem]:sr-only' : ''}`
  const line = `line ${index + 1}`
  const bad = (key: keyof ItemDraft) => tried && invalidField(item, key, options)

  const { skuOptions, picOptions, departmentOptions } = useMemo(
    () => ({
      skuOptions: options.skus.map((s) => ({ value: s.sku_id, label: s.sku_id, hint: s.sku_name })),
      picOptions: options.employees.map((name) => ({ value: name, label: name })),
      departmentOptions: options.departments.map((d) => ({ value: d, label: departmentLabel(d) })),
    }),
    [options],
  )

  const field = (key: 'name' | 'unit' | 'qty' | 'object', label: string, extra: object, wide = true) => (
    <label className={wide ? full : ''}>
      <span className={title}>{label} * <span className="sr-only">{line}</span></span>
      <input
        {...extra}
        value={item[key]}
        aria-invalid={bad(key)}
        onChange={(e) => onChange({ [key]: e.target.value })}
        className={`${input} ${border(bad(key))}`}
      />
    </label>
  )

  // A known SKU fills in the name and unit
  const setSku = (sku: string) => {
    const found = options.skus.find((s) => s.sku_id === sku)
    onChange(found ? { sku, name: found.sku_name, unit: found.uom ?? '' } : { sku })
  }

  return (
    <>
      <div className={full}>
        <span aria-hidden="true" className={title}>SKU</span>
        <SearchSelect label={`SKU ${line}`} placeholder="Optional" value={item.sku} options={skuOptions} invalid={bad('sku')} emptyText="SKU not found." onChange={setSku} />
      </div>
      {field('name', 'Item Name', { placeholder: 'Item name', maxLength: 255 })}
      {field('unit', 'Unit', { placeholder: 'pcs', maxLength: 20 }, false)}
      {field('qty', 'Qty', { type: 'number', min: 0, step: 'any', inputMode: 'decimal', placeholder: '0' }, false)}
      <div className={full}>
        <span aria-hidden="true" className={title}>PIC *</span>
        <SearchSelect label={`PIC ${line}`} placeholder="Who needs it" maxLength={150} value={item.pic} options={picOptions} invalid={bad('pic')} onChange={(pic) => onChange({ pic })} />
      </div>
      <div className={full}>
        <span aria-hidden="true" className={title}>Department *</span>
        <Select label={`Department ${line}`} placeholder="Select" value={item.department} options={departmentOptions} invalid={bad('department')} onChange={(department) => onChange({ department })} />
      </div>
      {field('object', 'Object', { placeholder: 'Unit or need', maxLength: 255 })}
    </>
  )
}
