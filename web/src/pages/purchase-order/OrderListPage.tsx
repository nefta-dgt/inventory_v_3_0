import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth'
import { Select } from '../purchase-request/Dropdown'
import { useLive } from '../purchase-request/requests'
import { capitalize, formatDate, formatMoney, PURCHASE_TYPES } from './data'
import type { OrderSummary } from './data'
import { listOrders } from './store'
import type { OrderFilters } from './store'
import { border, btn, card, Empty, fieldTitle, input, LoadState, NoAccess, ORDER_STATUS, PageHead, Pager, PAYMENT_STATUS, PaymentPill, SearchBox, StatusPill, td, th } from './ui'

const EMPTY: OrderFilters = { q: '', status: '', paymentStatus: '', type: '', from: '', to: '' }
// Received is added once the Goods Received module is ready.
const STATUSES = (['awaiting_receipt', 'cancelled'] as const).map((s) => ({ value: s as string, label: ORDER_STATUS[s][0] }))
const PAYMENTS = Object.entries(PAYMENT_STATUS).map(([value, [label]]) => ({ value, label }))
const TYPES = PURCHASE_TYPES.map((t) => ({ value: t as string, label: capitalize(t) }))

export default function OrderListPage() {
  const { can } = useAuth()
  const navigate = useNavigate()
  const [filters, setFilters] = useState(EMPTY)
  const [page, setPage] = useState(1)
  const allowed = can('purchase_order:view')
  const { data, error } = useLive(allowed ? JSON.stringify([filters, page]) : null, () => listOrders(filters, page))
  if (!allowed) return <NoAccess />

  const set = (patch: Partial<OrderFilters>) => {
    setFilters((f) => ({ ...f, ...patch }))
    setPage(1)
  }
  const choose = (key: 'status' | 'paymentStatus' | 'type', label: string, all: string, options: { value: string; label: string }[]) => (
    <div>
      <span aria-hidden="true" className={fieldTitle}>{label}</span>
      <Select label={label} placeholder={all} value={filters[key]} options={[{ value: '', label: all }, ...options]} onChange={(value) => set({ [key]: value })} />
    </div>
  )
  const filtered = Object.values(filters).some(Boolean)
  const open = (o: OrderSummary) => `/purchasing/purchase-order/${o.poId}`

  return (
    <div className="space-y-4">
      <PageHead title="Purchase Order List" description="All purchase orders, newest first.">
        {can('purchase_order:create') && <Link to="/purchasing/request-list" className={btn.primary}>+ New PO</Link>}
      </PageHead>

      <div className={`${card} grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-[2fr_1fr_1fr_1fr_1fr_1fr]`}>
        <div className="col-span-2 md:col-span-3 xl:col-span-1">
          <span aria-hidden="true" className={fieldTitle}>Search</span>
          <SearchBox placeholder="PO or PR number, vendor, or item" onSearch={(q) => set({ q })} />
        </div>
        {choose('status', 'Status', 'All statuses', STATUSES)}
        {choose('paymentStatus', 'Payment', 'All payments', PAYMENTS)}
        {choose('type', 'Type', 'All types', TYPES)}
        {(['from', 'to'] as const).map((key) => (
          <label key={key}>
            <span className={fieldTitle}>{key === 'from' ? 'From date' : 'To date'}</span>
            <input type="date" value={filters[key]} onChange={(e) => set({ [key]: e.target.value })} className={`${input} ${border(false)}`} />
          </label>
        ))}
      </div>

      <LoadState data={data} error={error} />
      {data?.total === 0 && <Empty>{filtered ? 'No matching purchase orders.' : 'No purchase orders yet.'}</Empty>}
      {data && data.total > 0 && (
        <>
          <div className={`${card} hidden overflow-x-auto !p-0 text-sm md:block`}>
            <table className="w-full">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  {['PO', 'PR', 'Vendor', 'Type', 'Status', 'Payment'].map((h) => <th key={h} className={th}>{h}</th>)}
                  <th className={`${th} !text-right`}>Total</th>
                  <th className={`${th} !text-right`}>Outstanding</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.rows.map((o) => (
                  <tr key={o.poId} onClick={() => navigate(open(o))} className="cursor-pointer hover:bg-slate-50">
                    <td className={td}>
                      <Link to={open(o)} onClick={(e) => e.stopPropagation()} className="whitespace-nowrap font-semibold text-blue-600 hover:underline">{o.poId}</Link>
                      <div className="whitespace-nowrap text-xs text-slate-500">{formatDate(o.orderDate)}</div>
                    </td>
                    <td className={`${td} text-xs`}>{o.prNos.join(', ')}</td>
                    <td className={td}>{o.vendorName}<div className="text-xs text-slate-500">{o.ownerName} · {o.shipToName}</div></td>
                    <td className={td}>{capitalize(o.type)}</td>
                    <td className={td}><StatusPill status={o.status} /></td>
                    <td className={td}><PaymentPill order={o} /></td>
                    <td className={`${td} whitespace-nowrap text-right font-semibold tabular-nums`}>{formatMoney(o.due, o.currency)}</td>
                    <td className={`${td} whitespace-nowrap text-right tabular-nums`}>{formatMoney(o.outstanding, o.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className={`${card} divide-y divide-slate-100 !p-0 text-sm md:hidden`}>
            {data.rows.map((o) => (
              <li key={o.poId}>
                <Link to={open(o)} className="block space-y-1.5 px-4 py-3">
                  <span className="flex justify-between gap-2"><b className="text-blue-600">{o.poId}</b><b className="tabular-nums">{formatMoney(o.due, o.currency)}</b></span>
                  <span className="block">{o.vendorName}</span>
                  <span className="block text-xs text-slate-500">{formatDate(o.orderDate)} · {o.prNos.join(', ')}</span>
                  <span className="flex flex-wrap gap-1.5"><StatusPill status={o.status} /><PaymentPill order={o} /></span>
                </Link>
              </li>
            ))}
          </ul>
          <Pager page={page} total={data.total} onPage={setPage} />
        </>
      )}
    </div>
  )
}
