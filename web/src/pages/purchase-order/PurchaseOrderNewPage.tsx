import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../../api'
import { formatMoney } from './format'
import SkuPicker from './SkuPicker'
import { PAYMENT_METHODS, PURCHASE_TYPES } from './types'
import type { FormOptions, PurchaseOrderDetail } from './types'

interface LineRow {
  key: number
  sku_id: string
  item_name: string
  uom: string
  qty: string
  unit_price: string
  tax_type: string
  remarks: string
}

interface FeeRow {
  key: number
  category: string
  nominal: string
  inc_cogs: boolean
}

let rowKey = 0
const newLine = (): LineRow => ({
  key: ++rowKey,
  sku_id: '',
  item_name: '',
  uom: '',
  qty: '1',
  unit_price: '0',
  tax_type: '',
  remarks: '',
})
const newFee = (): FeeRow => ({ key: ++rowKey, category: '', nominal: '0', inc_cogs: false })

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500'
const labelClass = 'text-xs font-semibold uppercase tracking-wide text-slate-500'

export default function PurchaseOrderNewPage() {
  const navigate = useNavigate()
  const [options, setOptions] = useState<FormOptions | null>(null)
  const [loadError, setLoadError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const [orderDate, setOrderDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [employeeId, setEmployeeId] = useState('')
  const [vendorId, setVendorId] = useState('')
  const [shipTo, setShipTo] = useState('')
  const [purchaseType, setPurchaseType] = useState<(typeof PURCHASE_TYPES)[number]>('Goods')
  const [destination, setDestination] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<(typeof PAYMENT_METHODS)[number]>('Bank Transfer')
  const [currency, setCurrency] = useState('USD')
  const [exRate, setExRate] = useState('1')
  const [remarks, setRemarks] = useState('')

  const [lines, setLines] = useState<LineRow[]>([newLine()])
  const [fees, setFees] = useState<FeeRow[]>([])

  useEffect(() => {
    api<FormOptions>('/purchasing/purchase-orders/form-options')
      .then(setOptions)
      .catch((e) => setLoadError(e instanceof Error ? e.message : 'Failed to load form options'))
  }, [])

  const totalLines = useMemo(
    () => lines.reduce((acc, l) => acc + (Number(l.qty) || 0) * (Number(l.unit_price) || 0), 0),
    [lines],
  )
  const totalFees = useMemo(() => fees.reduce((acc, f) => acc + (Number(f.nominal) || 0), 0), [fees])
  const grandTotal = totalLines + totalFees

  function updateLine(key: number, patch: Partial<LineRow>) {
    setLines((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  }
  function updateFee(key: number, patch: Partial<FeeRow>) {
    setFees((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitError('')

    const validLines = lines.filter((l) => l.sku_id)
    if (validLines.length === 0) {
      setSubmitError('Add at least one item with a SKU.')
      return
    }
    if (!vendorId) {
      setSubmitError('Vendor is required.')
      return
    }

    setSubmitting(true)
    try {
      const po = await api<PurchaseOrderDetail>('/purchasing/purchase-orders', {
        method: 'POST',
        body: {
          employee_id: employeeId || null,
          vendor_id: vendorId,
          ship_to: shipTo || undefined,
          currency,
          ex_rate: Number(exRate) || 1,
          remarks: remarks || undefined,
          order_date: orderDate,
          purchase_type: purchaseType,
          destination: destination || undefined,
          payment_method: paymentMethod,
          lines: validLines.map((l) => ({
            sku_id: l.sku_id,
            qty: Number(l.qty) || 0,
            unit_price: Number(l.unit_price) || 0,
            item_name: l.item_name || undefined,
            tax_type: l.tax_type || undefined,
            remarks: l.remarks || undefined,
          })),
          other_fees: fees
            .filter((f) => f.category)
            .map((f) => ({ category: f.category, nominal: Number(f.nominal) || 0, inc_cogs: f.inc_cogs })),
        },
      })
      navigate(`/purchasing/purchase-order/${po.po_id}`)
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to save purchase order')
    } finally {
      setSubmitting(false)
    }
  }

  if (loadError) return <p className="text-sm text-red-700">{loadError}</p>
  if (!options) return <p className="text-sm text-slate-500">Loading form...</p>

  return (
    <form onSubmit={onSubmit} className="space-y-5 pb-28 sm:pb-16">
      <div>
        <h1 className="text-lg font-semibold text-slate-900">New Purchase Order</h1>
        <p className="text-sm text-slate-500">The PO number is generated automatically after saving.</p>
      </div>

      {submitError && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {submitError}
        </p>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h2 className="mb-4 text-sm font-semibold text-slate-700">PO Information</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1">
            <label className={labelClass}>Date</label>
            <input type="date" required value={orderDate} onChange={(e) => setOrderDate(e.target.value)} className={inputClass} />
          </div>
          <div className="space-y-1">
            <label className={labelClass}>Requested By</label>
            <select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className={inputClass}>
              <option value="">- Select employee -</option>
              {options.employees.map((e) => (
                <option key={e.employee_id} value={e.employee_id}>
                  {e.full_name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className={labelClass}>Vendor</label>
            <select required value={vendorId} onChange={(e) => setVendorId(e.target.value)} className={inputClass}>
              <option value="">- Select vendor -</option>
              {options.vendors.map((v) => (
                <option key={v.vendor_id} value={v.vendor_id}>
                  {v.vendor_name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className={labelClass}>Purchase Type</label>
            <select value={purchaseType} onChange={(e) => setPurchaseType(e.target.value as typeof purchaseType)} className={inputClass}>
              {PURCHASE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className={labelClass}>Destination Warehouse</label>
            <select value={destination} onChange={(e) => setDestination(e.target.value)} className={inputClass}>
              <option value="">- Not specified -</option>
              {options.warehouses.map((w) => (
                <option key={w.warehouse_id} value={w.warehouse_id}>
                  {w.warehouse_name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className={labelClass}>Ship To (address)</label>
            <input value={shipTo} onChange={(e) => setShipTo(e.target.value)} placeholder="Optional" className={inputClass} />
          </div>
          <div className="space-y-1">
            <label className={labelClass}>Payment Method</label>
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as typeof paymentMethod)} className={inputClass}>
              {PAYMENT_METHODS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className={labelClass}>Currency</label>
              <input value={currency} maxLength={3} onChange={(e) => setCurrency(e.target.value.toUpperCase())} className={inputClass} />
            </div>
            <div className="space-y-1">
              <label className={labelClass}>Exchange Rate</label>
              <input type="number" step="0.000001" value={exRate} onChange={(e) => setExRate(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div className="space-y-1 sm:col-span-2 lg:col-span-3">
            <label className={labelClass}>Remarks</label>
            <textarea rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} className={inputClass} />
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-700">Order Items</h2>
          <button
            type="button"
            onClick={() => setLines((rows) => [...rows, newLine()])}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            + Add Item
          </button>
        </div>

        <div className="space-y-3">
          {lines.map((line, idx) => (
            <div key={line.key} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Item {idx + 1}</span>
                <button
                  type="button"
                  onClick={() => setLines((rows) => rows.filter((r) => r.key !== line.key))}
                  disabled={lines.length === 1}
                  aria-label="Remove item"
                  className="rounded-md px-2 py-0.5 text-xs font-medium text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                >
                  Remove
                </button>
              </div>

              <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">SKU</label>
                  <SkuPicker
                    skus={options.skus}
                    value={line.sku_id}
                    onSelect={(s) =>
                      updateLine(line.key, {
                        sku_id: s.sku_id,
                        uom: s.uom,
                        item_name: line.item_name || s.sku_name,
                      })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Item Name</label>
                  <input
                    value={line.item_name}
                    onChange={(e) => updateLine(line.key, { item_name: e.target.value })}
                    placeholder="Optional, overrides the name"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Qty</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={line.qty}
                    onChange={(e) => updateLine(line.key, { qty: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Unit</label>
                  <div className="flex h-[38px] items-center rounded-lg border border-slate-200 bg-slate-100 px-2.5 text-sm text-slate-500">
                    {line.uom || '-'}
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Unit Price</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={line.unit_price}
                    onChange={(e) => updateLine(line.key, { unit_price: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Tax</label>
                  <input
                    value={line.tax_type}
                    onChange={(e) => updateLine(line.key, { tax_type: e.target.value })}
                    placeholder="VAT 11%"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-2.5">
                <span className="text-xs text-slate-400">Item subtotal</span>
                <span className="text-sm font-semibold tabular-nums text-slate-900">
                  {formatMoney((Number(line.qty) || 0) * (Number(line.unit_price) || 0), '')}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-700">Other Fees</h2>
          <button
            type="button"
            onClick={() => setFees((rows) => [...rows, newFee()])}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            + Add Fee
          </button>
        </div>
        {fees.length === 0 && <p className="text-sm text-slate-400">No additional fees yet.</p>}
        <div className="space-y-2.5">
          {fees.map((fee) => (
            <div key={fee.key} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[2fr_1fr_auto_auto] sm:items-end">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Category</label>
                  <input
                    value={fee.category}
                    onChange={(e) => updateFee(fee.key, { category: e.target.value })}
                    placeholder="e.g. Shipping"
                    className={inputClass}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Amount</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={fee.nominal}
                    onChange={(e) => updateFee(fee.key, { nominal: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <label className="flex items-center gap-1.5 whitespace-nowrap py-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={fee.inc_cogs}
                    onChange={(e) => updateFee(fee.key, { inc_cogs: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  Included in COGS
                </label>
                <button
                  type="button"
                  onClick={() => setFees((rows) => rows.filter((r) => r.key !== fee.key))}
                  className="justify-self-start rounded-md px-2 py-2 text-xs font-medium text-slate-400 hover:bg-red-50 hover:text-red-600 sm:justify-self-end"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex items-center justify-between text-sm text-slate-600">
          <span>Items Subtotal</span>
          <span className="tabular-nums">{formatMoney(totalLines, '')}</span>
        </div>
        <div className="mt-1.5 flex items-center justify-between text-sm text-slate-600">
          <span>Other Fees</span>
          <span className="tabular-nums">{formatMoney(totalFees, '')}</span>
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3 text-base font-semibold text-slate-900">
          <span>Grand Total</span>
          <span className="tabular-nums">{formatMoney(grandTotal, currency)}</span>
        </div>
      </div>

      {/* Bar aksi: sticky di bawah pada mobile, biasa di layar lebar */}
      <div className="fixed inset-x-0 bottom-0 z-10 flex gap-2.5 border-t border-slate-200 bg-white/95 p-3 backdrop-blur sm:static sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
        <button
          type="submit"
          disabled={submitting}
          className="flex-1 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60 sm:flex-none"
        >
          {submitting ? 'Saving...' : 'Create Purchase Order'}
        </button>
        <button
          type="button"
          onClick={() => navigate('/purchasing/purchase-order')}
          className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
      </div>
    </form>
  )
}
