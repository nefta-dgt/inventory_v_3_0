import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../../api'
import { formatDate, formatMoney } from './format'
import type { PurchaseOrderDetail } from './types'

function Field({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</div>
      <div className="mt-0.5 break-words text-sm text-slate-800">{value || '-'}</div>
    </div>
  )
}

export default function PurchaseOrderDetailPage() {
  const { po_id } = useParams<{ po_id: string }>()
  const [po, setPo] = useState<PurchaseOrderDetail | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!po_id) return
    api<PurchaseOrderDetail>(`/purchasing/purchase-orders/${po_id}`)
      .then(setPo)
      .catch((e) => setError(e instanceof Error ? e.message : 'Gagal memuat data'))
  }, [po_id])

  const totalLines = po?.lines.reduce((acc, l) => acc + Number(l.qty) * Number(l.unit_price), 0) ?? 0
  const totalFees = po?.other_fees.reduce((acc, f) => acc + Number(f.nominal), 0) ?? 0

  if (error) return <p className="text-sm text-red-700">{error}</p>
  if (!po) return <p className="text-sm text-slate-500">Memuat data...</p>

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/purchasing/purchase-order" className="text-sm font-medium text-slate-500 hover:text-indigo-600">
            &larr; Kembali ke daftar
          </Link>
          <h1 className="mt-1 font-mono text-lg font-semibold text-slate-900">{po.po_id}</h1>
        </div>
        <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 ring-1 ring-inset ring-indigo-600/20">
          {po.purchase_type ?? 'Tanpa tipe'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-3 lg:grid-cols-4">
        <Field label="Owner" value={po.company} />
        <Field label="Tanggal" value={formatDate(po.order_date)} />
        <Field label="Vendor" value={po.vendor_name} />
        <Field label="Pemohon" value={po.employee_name} />
        <Field label="Dikirim ke" value={po.destination_name ?? po.ship_to} />
        <Field label="Metode pembayaran" value={po.payment_method} />
        <Field label="Mata uang" value={`${po.currency} (kurs ${po.ex_rate})`} />
        <Field label="Catatan" value={po.remarks} />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3.5 text-sm font-semibold text-slate-700">Item Pesanan</h2>
        <div className="space-y-2.5">
          {po.lines.map((l) => (
            <div
              key={l.pod_id}
              className="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-slate-900">{l.item_name || l.sku_name}</div>
                  <div className="font-mono text-xs text-slate-400">{l.sku_id}</div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Total</div>
                  <div className="text-sm font-semibold tabular-nums text-slate-900">
                    {formatMoney(Number(l.qty) * Number(l.unit_price), '')}
                  </div>
                </div>
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
                <div>
                  <span className="text-xs text-slate-400">Qty </span>
                  <span className="tabular-nums text-slate-700">
                    {l.qty} {l.uom}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-400">Harga satuan </span>
                  <span className="tabular-nums text-slate-700">{formatMoney(l.unit_price, '')}</span>
                </div>
                {l.tax_type && (
                  <div>
                    <span className="text-xs text-slate-400">Pajak </span>
                    <span className="text-slate-700">{l.tax_type}</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {po.other_fees.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3.5 text-sm font-semibold text-slate-700">Biaya Lain</h2>
          <ul className="space-y-2">
            {po.other_fees.map((f) => (
              <li
                key={f.fee_id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/60 px-3.5 py-2.5 text-sm"
              >
                <span className="text-slate-700">
                  {f.category}
                  {f.inc_cogs && (
                    <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
                      Masuk COGS
                    </span>
                  )}
                </span>
                <span className="tabular-nums font-medium text-slate-900">{formatMoney(f.nominal, '')}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:ml-auto sm:max-w-xs">
        <div className="flex items-center justify-between text-sm text-slate-600">
          <span>Subtotal Barang</span>
          <span className="tabular-nums">{formatMoney(totalLines, '')}</span>
        </div>
        <div className="mt-1.5 flex items-center justify-between text-sm text-slate-600">
          <span>Biaya Lain</span>
          <span className="tabular-nums">{formatMoney(totalFees, '')}</span>
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3 text-sm font-semibold text-slate-900">
          <span>Grand Total</span>
          <span className="tabular-nums">{formatMoney(totalLines + totalFees, po.currency)}</span>
        </div>
      </div>
    </div>
  )
}
