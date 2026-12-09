import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../../api'
import { useAuth } from '../../auth'
import { formatDate, formatMoney } from './format'
import type { PurchaseOrderListItem } from './types'

const TYPE_BADGE: Record<string, string> = {
  Goods: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  Service: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  Asset: 'bg-amber-50 text-amber-700 ring-amber-600/20',
}

function getPrId(po: PurchaseOrderListItem) {
  return po.pr_id || (po.po_id ? po.po_id.replace(/^PO-/i, 'PR-') : '-')
}

function StatusBadge({ status }: { status?: string | null }) {
  const isReceived = status?.toLowerCase() === 'received'
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        isReceived ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
      }`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {isReceived ? 'Received' : 'Unreceived'}
    </span>
  )
}

export default function PurchaseOrderListPage() {
  const { can } = useAuth()
  const navigate = useNavigate()
  const [rows, setRows] = useState<PurchaseOrderListItem[] | null>(null)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<string>('all')

  useEffect(() => {
    api<PurchaseOrderListItem[]>('/purchasing/purchase-orders')
      .then(setRows)
      .catch((e) => setError(e instanceof Error ? e.message : 'Gagal memuat data'))
  }, [])

  const filtered = useMemo(() => {
    if (!rows) return []
    const q = search.trim().toLowerCase()
    return rows.filter((r) => {
      const okType = typeFilter === 'all' || r.purchase_type === typeFilter
      const okSearch =
        !q ||
        [r.po_id, getPrId(r), r.vendor_name, r.employee_name, r.destination_name, r.remarks]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q))
      return okType && okSearch
    })
  }, [rows, search, typeFilter])

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-slate-900">Purchase Order List</h2>
          <p className="text-sm text-slate-500">Daftar seluruh pesanan pembelian, vendor, dan rincian transaksi.</p>
        </div>
        {can('purchase_order:create') && (
          <Link
            to="/purchasing/purchase-order/new"
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-blue-700"
          >
            <span aria-hidden>+</span> Buat PO Baru
          </Link>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'Goods', 'Service', 'Asset'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                typeFilter === t
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {t === 'all' ? 'Semua' : t}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <div className="relative w-72 max-w-full">
            <svg
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            >
              <circle cx="9" cy="9" r="6" />
              <path strokeLinecap="round" d="M13.5 13.5L17 17" />
            </svg>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari No. PO, vendor, pemohon..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>
          {rows && (
            <span className="hidden text-xs text-slate-400 sm:inline">
              {filtered.length} dari {rows.length} PO
            </span>
          )}
        </div>
      </div>

      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      {!error && !rows && <p className="text-sm text-slate-500">Memuat data...</p>}

      {!error && rows && filtered.length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center text-sm text-slate-500">
          Tidak ada purchase order yang cocok.
        </p>
      )}

      {filtered.length > 0 && (
        <>
          <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs md:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">No. PO</th>
                    <th className="px-4 py-3">PR ID</th>
                    <th className="px-4 py-3">Vendor</th>
                    <th className="px-4 py-3">Pemohon &amp; Tujuan</th>
                    <th className="px-4 py-3">Tipe</th>
                    <th className="px-4 py-3">Pembayaran</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((po) => (
                    <tr
                      key={po.po_id}
                      onClick={() => navigate(`/purchasing/purchase-order/${po.po_id}`)}
                      className="cursor-pointer transition hover:bg-slate-50"
                    >
                      <td className="px-4 py-3.5 align-middle">
                        <div className="font-mono font-bold text-blue-600">{po.po_id}</div>
                        <div className="text-xs text-slate-400">{formatDate(po.order_date)}</div>
                      </td>
                      <td className="px-4 py-3.5 align-middle font-mono text-xs font-medium text-slate-700">
                        {getPrId(po)}
                      </td>
                      <td className="px-4 py-3.5 align-middle font-semibold text-slate-900">{po.vendor_name}</td>
                      <td className="px-4 py-3.5 align-middle">
                        <div className="text-slate-800">{po.employee_name ?? '-'}</div>
                        <div className="text-xs text-slate-400">{po.destination_name ?? po.ship_to ?? '-'}</div>
                      </td>
                      <td className="px-4 py-3.5 align-middle">
                        {po.purchase_type ? (
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
                              TYPE_BADGE[po.purchase_type] ?? 'bg-slate-50 text-slate-600 ring-slate-500/20'
                            }`}
                          >
                            {po.purchase_type}
                          </span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-middle">
                        <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                          {po.payment_method ?? '-'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 align-middle">
                        <StatusBadge status={po.status} />
                      </td>
                      <td className="px-4 py-3.5 text-right align-middle font-semibold tabular-nums text-slate-900">
                        {formatMoney(po.total, po.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs md:hidden">
            {filtered.map((po) => (
              <Link
                key={po.po_id}
                to={`/purchasing/purchase-order/${po.po_id}`}
                className="block px-4 py-3.5 transition hover:bg-slate-50"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-sm font-bold text-blue-600">{po.po_id}</div>
                    <div className="text-xs text-slate-400">
                      {formatDate(po.order_date)} · {getPrId(po)}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 text-right">
                    <div className="text-sm font-semibold tabular-nums text-slate-900">
                      {formatMoney(po.total, po.currency)}
                    </div>
                    <StatusBadge status={po.status} />
                  </div>
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-slate-400">Vendor: </span>
                    <span className="font-medium text-slate-700">{po.vendor_name}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Pemohon: </span>
                    <span className="text-slate-700">{po.employee_name ?? '-'}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
