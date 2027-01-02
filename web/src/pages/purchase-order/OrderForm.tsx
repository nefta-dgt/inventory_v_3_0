import { useState } from 'react'
import type { ReactNode } from 'react'
import { Select } from '../purchase-request/Dropdown'
import { capitalize, CURRENCIES, draftTotals, formatMoney, lineTotal, MAX_FEES, newFee, PAYMENT_METHODS, PURCHASE_TYPES } from './data'
import type { FeeDraft, FormOptions, ItemDraft, OrderDraft } from './data'
import { border, fieldTitle, input, Picker } from './ui'

interface Props {
  draft: OrderDraft
  options: FormOptions
  bad: Set<string> // fields to highlight
  missing: string[] // items that can no longer be ordered
  onChange: (next: OrderDraft) => void
}

// Lower fields than elsewhere, so a PO with many items stays short
const compact = 'md:[&_input:not([type=checkbox])]:!py-1.5 md:[&_[role=combobox]]:!py-1.5'
// The list of choices is wider than its field. In the last column it opens to the left, to stay inside the form.
const openLeft = '[&_[role=listbox]]:!left-auto [&_[role=listbox]]:!right-0 [&_[role=combobox]~p]:!left-auto [&_[role=combobox]~p]:!right-0'
// Wide form: one row per item under shared column titles. Narrower: each field has its own title.
const columns = '@min-[40rem]:grid-cols-[minmax(0,1fr)_4.5rem_4.5rem_7.5rem_9rem]'
const sectionTitle = 'text-xs font-semibold uppercase tracking-wide text-slate-500'
const link = 'font-medium text-blue-600 hover:underline'

const Field = ({ title, children, className = '', inRow = false }: { title: string; children: ReactNode; className?: string; inRow?: boolean }) => (
  <div className={`min-w-0 ${className}`}>
    <span aria-hidden="true" className={`${fieldTitle} ${inRow ? '@min-[40rem]:hidden' : ''}`}>{title}</span>
    {children}
  </div>
)

const RemoveButton = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button type="button" aria-label={label} title="Remove" onClick={onClick} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-700">✕</button>
)

// Header, items, and other fees of a PO. Used for a new PO and for editing.
export default function OrderForm({ draft: d, options, bad, missing, onChange }: Props) {
  const [open, setOpen] = useState<string[]>([]) // items with their SKU and remarks shown
  const set = (patch: Partial<OrderDraft>) => onChange({ ...d, ...patch })
  const setItem = (prdId: string, patch: Partial<ItemDraft>) => set({ items: d.items.map((i) => (i.prdId === prdId ? { ...i, ...patch } : i)) })
  const setFee = (key: string, patch: Partial<FeeDraft>) => set({ fees: d.fees.map((f) => (f.key === key ? { ...f, ...patch } : f)) })
  const toggle = (prdId: string) => setOpen((ids) => (ids.includes(prdId) ? ids.filter((id) => id !== prdId) : [...ids, prdId]))
  const totals = draftTotals(d)
  const list = (values: readonly string[]) => values.map((v) => ({ value: v, label: capitalize(v) }))
  const currencies = [...new Set([...CURRENCIES, d.currency])]

  const text = (label: string, value: string, invalid: boolean, change: (v: string) => void, extra: object = {}) => (
    <input aria-label={label} value={value} aria-invalid={invalid} onChange={(e) => change(e.target.value)} className={`${input} ${border(invalid)}`} {...extra} />
  )
  const number = { type: 'number', step: 'any', inputMode: 'decimal' }

  return (
    <div className={`space-y-6 text-sm ${compact}`}>
      <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 @min-[34rem]:grid-cols-4">
        <Field title="Vendor *">
          <Picker label="Vendor" placeholder="Search" value={d.vendorId} choices={options.vendors} invalid={bad.has('vendorId')} onChange={(vendorId) => set({ vendorId })} />
        </Field>
        <Field title="Owner *">
          <Picker label="Owner" placeholder="Search" value={d.ownerId} choices={options.owners} invalid={bad.has('ownerId')} onChange={(ownerId) => set({ ownerId })} />
        </Field>
        <Field title="Ship To *">
          <Picker label="Ship To" placeholder="Search" value={d.shipToId} choices={options.shipTos} invalid={bad.has('shipToId')} onChange={(shipToId) => set({ shipToId })} />
        </Field>
        <Field title="Order Date *">{text('Order Date', d.orderDate, bad.has('orderDate'), (orderDate) => set({ orderDate }), { type: 'date' })}</Field>
        <Field title="Purchase Type *">
          <Select label="Purchase Type" placeholder="Select" value={d.type} options={list(PURCHASE_TYPES)} invalid={bad.has('type')} onChange={(type) => set({ type })} />
        </Field>
        <Field title="Payment Method *">
          <Select label="Payment Method" placeholder="Select" value={d.method} options={list(PAYMENT_METHODS)} invalid={bad.has('method')} onChange={(method) => set({ method })} />
        </Field>
        <Field title="Currency *">
          <Select label="Currency" placeholder="Select" value={d.currency} options={currencies.map((c) => ({ value: c, label: c }))} invalid={bad.has('currency')} onChange={(currency) => set({ currency, rate: currency === 'IDR' ? '1' : d.currency === 'IDR' ? '' : d.rate })} />
        </Field>
        {/* The rate of IDR is always 1. */}
        {d.currency !== 'IDR' && <Field title="Rate to IDR *">{text('Rate to IDR', d.rate, bad.has('rate'), (rate) => set({ rate }), { ...number, min: 0 })}</Field>}
      </div>

      <section>
        <h2 className={`${sectionTitle} mb-2`}>Items{d.items.length > 0 && ` (${d.items.length})`}</h2>
        {d.items.length === 0 ? (
          <p className={`rounded-lg border border-dashed px-4 py-5 text-center ${bad.has('items') ? 'border-red-600 bg-red-50 text-red-700' : 'border-slate-300 text-slate-500'}`}>
            Press + on a request item to add it here.
          </p>
        ) : (
          <div aria-hidden="true" className={`hidden gap-2 border-b border-slate-200 pb-1.5 text-xs font-semibold text-slate-500 @min-[40rem]:grid ${columns}`}>
            <span>Item *</span><span>Qty *</span><span>Unit *</span><span>Price *</span><span>COA *</span>
          </div>
        )}
        <ul className="divide-y divide-slate-200">
          {d.items.map((i) => {
            const wrong = (field: string) => bad.has(`item:${i.prdId}:${field}`)
            const change = (patch: Partial<ItemDraft>) => setItem(i.prdId, patch)
            const at = (label: string) => `${label} of ${i.name}`
            const lost = missing.includes(i.prdId)
            const more = open.includes(i.prdId)
            return (
              <li key={i.prdId} className={`space-y-1 py-2.5 ${lost ? '-mx-2 rounded-lg bg-amber-50 px-2' : ''}`}>
                <div className={`grid grid-cols-2 items-center gap-2 @min-[34rem]:grid-cols-4 ${columns}`}>
                  <Field inRow title="Item *" className="col-span-full @min-[40rem]:col-span-1">{text(at('Item Name'), i.name, wrong('name'), (name) => change({ name }), { maxLength: 255 })}</Field>
                  <Field inRow title="Qty *">{text(at('Qty'), i.qty, wrong('qty'), (qty) => change({ qty }), { ...number, min: 0 })}</Field>
                  <Field inRow title="Unit *">{text(at('Unit'), i.unit, wrong('unit'), (unit) => change({ unit }), { maxLength: 20 })}</Field>
                  <Field inRow title="Price *">{text(at('Unit Price'), i.price, wrong('price'), (price) => change({ price }), { ...number, min: 0, placeholder: '0' })}</Field>
                  <Field inRow title="COA *" className={openLeft}>
                    <Picker label={at('COA')} placeholder="Search" value={i.coaId} choices={options.coas} invalid={wrong('coaId')} onChange={(coaId) => change({ coaId })} />
                  </Field>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <p className="min-w-0 text-xs text-slate-500">
                    {[i.prNo, i.requested && `Requested ${i.requested}`, i.object, !more && i.sku, !more && i.remarks].filter(Boolean).join(' · ')}{' · '}
                    <button type="button" aria-expanded={more} aria-label={at('SKU and remarks')} onClick={() => toggle(i.prdId)} className={link}>{more ? 'Hide' : 'SKU & remarks'}</button>
                  </p>
                  <div className="flex shrink-0 items-center gap-1">
                    <span className="font-semibold tabular-nums">{formatMoney(lineTotal(Number(i.qty) || 0, Number(i.price) || 0))}</span>
                    {/* An item that is already in the PO is cancelled with a reason on the detail page, not removed. */}
                    {!i.podId && <RemoveButton label={`Remove ${i.name}`} onClick={() => set({ items: d.items.filter((x) => x !== i) })} />}
                  </div>
                </div>
                {more && (
                  <div className="grid gap-2 @min-[34rem]:grid-cols-[1fr_2fr]">
                    <Picker label={at('SKU')} placeholder="SKU (optional)" value={i.sku} choices={options.skus} onChange={(sku) => change({ sku })} />
                    {text(at('Remarks'), i.remarks, false, (remarks) => change({ remarks }), { maxLength: 2000, placeholder: 'Remarks (optional)' })}
                  </div>
                )}
                {lost && <p className="text-xs text-amber-800">This item can no longer be ordered. Remove it to continue.</p>}
              </li>
            )
          })}
        </ul>
      </section>

      <section>
        <div className="flex items-center justify-between gap-3">
          <h2 className={sectionTitle}>Other Fees</h2>
          {d.fees.length < MAX_FEES && <button type="button" onClick={() => set({ fees: [...d.fees, newFee()] })} className={link}>+ Add fee</button>}
        </div>
        {d.fees.length > 0 && <p className="mt-1 text-xs text-slate-500">Enter a discount as a negative amount. Tax is not included in COGS.</p>}
        <ul className="mt-2 space-y-2">
          {d.fees.map((f, n) => (
            <li key={f.key} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 @min-[34rem]:grid-cols-[minmax(0,1fr)_9rem_auto_auto]">
              <div className="col-span-full @min-[34rem]:col-span-1">
                <Picker label={`COA of fee ${n + 1}`} placeholder="Search COA *" value={f.coaId} choices={options.coas} invalid={bad.has(`fee:${f.key}:coaId`)} onChange={(coaId) => setFee(f.key, { coaId })} />
              </div>
              {text(`Amount of fee ${n + 1}`, f.amount, bad.has(`fee:${f.key}:amount`), (amount) => setFee(f.key, { amount }), { ...number, placeholder: 'Amount *' })}
              <label className="flex items-center gap-1.5 whitespace-nowrap px-1 text-slate-600">
                <input type="checkbox" checked={f.incCogs} onChange={(e) => setFee(f.key, { incCogs: e.target.checked })} className="h-4 w-4 accent-blue-600" /> In COGS
              </label>
              <RemoveButton label={`Remove fee ${n + 1}`} onClick={() => set({ fees: d.fees.filter((x) => x !== f) })} />
            </li>
          ))}
        </ul>
      </section>

      <div className="grid items-start gap-4 border-t border-slate-200 pt-4 @min-[34rem]:grid-cols-[minmax(0,1fr)_16rem]">
        {text('Remarks', d.remarks, false, (remarks) => set({ remarks }), { maxLength: 2000, placeholder: 'PO remarks (optional)' })}
        <dl className="space-y-1">
          {d.fees.length > 0 && ([['Items', totals.items], ['Other Fees', totals.fees]] as const).map(([label, value]) => (
            <div key={label} className="flex justify-between text-slate-500"><dt>{label}</dt><dd className="tabular-nums">{formatMoney(value)}</dd></div>
          ))}
          <div className="flex justify-between text-base font-semibold"><dt>Total</dt><dd className="tabular-nums">{formatMoney(totals.due, d.currency)}</dd></div>
        </dl>
      </div>
    </div>
  )
}
