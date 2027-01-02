import { useCallback, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth'
import { useLive } from '../purchase-request/requests'
import { formatDay } from './data'
import type { Receipt } from './data'
import { listReceipts } from './store'
import type { ReceiptFilters } from './store'
import { btn, card, Empty, field, link, LoadState, NoAccess, PageHead, Pager, panel, SearchBox, td, th, fieldTitle, useIsSmall, VoidedPill } from './ui'

const EMPTY: ReceiptFilters = { q: '', status: '', from: '', to: '' }
const unique = (values: string[]) => [...new Set(values.filter(Boolean))].join(', ')
const itemsText = ({ items }: Receipt) => (items.length === 1 ? items[0].name : `${items[0].name} and ${items.length - 1} more`)
const photosText = (n: number) => (n ? `${n} ${n === 1 ? 'photo' : 'photos'}` : 'No photo')

export default function ReceiptListPage() {
  const { can } = useAuth()
  const navigate = useNavigate()
  const isSmall = useIsSmall()
  const [filters, setFilters] = useState(EMPTY)
  const [page, setPage] = useState(1)
  const allowed = can('goods_received:view')
  const { data, error } = useLive(allowed ? JSON.stringify([filters, page]) : null, () => listReceipts(filters, page))
  const set = useCallback((patch: Partial<ReceiptFilters>) => {
    setFilters((f) => ({ ...f, ...patch }))
    setPage(1)
  }, [])
  if (!allowed) return <NoAccess />

  const open = (r: Receipt) => `/goods-received/list/${r.grId}`

  return (
    <div className="space-y-3">
      <PageHead title="Goods Received List" description="All GRCs, newest first.">
        {can('goods_received:create') && <Link to="/goods-received" className={btn.primary}>+ New GRC</Link>}
      </PageHead>
      <div className={`${card} grid grid-cols-2 gap-3 lg:grid-cols-[2fr_1fr_1fr_1fr]`}>
        <div className="col-span-2 lg:col-span-1">
          <span aria-hidden="true" className={fieldTitle}>Search</span>
          <SearchBox placeholder="GRC, delivery note, PR, PO, vendor, or item" onSearch={(q) => set({ q })} />
        </div>
        <label className="col-span-2 lg:col-span-1">
          <span className={fieldTitle}>Status</span>
          <select value={filters.status} onChange={(e) => set({ status: e.target.value as ReceiptFilters['status'] })} className={field()}>
            <option value="">All</option>
            <option value="active">Active</option>
            <option value="voided">Voided</option>
          </select>
        </label>
        {(['from', 'to'] as const).map((key) => (
          <label key={key} className="min-w-0">
            <span className={fieldTitle}>{key === 'from' ? 'From date' : 'To date'}</span>
            <input type="date" value={filters[key]} onChange={(e) => set({ [key]: e.target.value })} className={field()} />
          </label>
        ))}
      </div>

      <LoadState data={data} error={error} />
      {data?.total === 0 && <Empty>{Object.values(filters).some(Boolean) ? 'No matching GRCs.' : 'No goods received yet.'}</Empty>}
      {data && data.total > 0 && isSmall && (
        <ul className="grid items-start gap-2.5 md:grid-cols-2">
          {data.rows.map((r) => (
            <li key={r.grId}>
              <Link to={open(r)} className={`${card} block space-y-1 hover:bg-slate-50`}>
                <span className="flex items-center justify-between gap-2"><b className="text-blue-600">{r.grId}</b><span className="text-xs text-slate-500">{formatDay(r.receivedDate)}</span></span>
                <span className="block break-words text-sm">{itemsText(r)}</span>
                <span className="block text-xs text-slate-500">{r.vendorName || 'No vendor'} · {photosText(r.photos.length)}</span>
                {r.voided && <VoidedPill />}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {data && data.total > 0 && !isSmall && (
        <div className={`${panel} overflow-x-auto`}>
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50">
              <tr>{['GRC', 'Date received', 'Items', 'Request and PO', 'Vendor', 'Delivery note', 'Recorded by'].map((h) => <th key={h} className={`${th} ${h === 'Recorded by' ? 'hidden xl:table-cell' : ''}`}>{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.rows.map((r) => (
                <tr key={r.grId} onClick={() => navigate(open(r))} className="cursor-pointer hover:bg-slate-50">
                  <td className={td}>
                    <Link to={open(r)} onClick={(e) => e.stopPropagation()} className={`${link} whitespace-nowrap`}>{r.grId}</Link>
                    {r.voided && <div className="mt-1"><VoidedPill /></div>}
                  </td>
                  <td className={`${td} whitespace-nowrap`}>{formatDay(r.receivedDate)}</td>
                  <td className={`${td} min-w-36`}>{itemsText(r)}</td>
                  <td className={td}>{unique(r.items.map((i) => i.prNo))}<div className="text-xs text-slate-500">{unique(r.items.map((i) => i.poId)) || 'No PO yet'}</div></td>
                  <td className={td}>{r.vendorName || '—'}</td>
                  <td className={td}>{r.deliveryNoteNo || '—'}<div className="whitespace-nowrap text-xs text-slate-500">{photosText(r.photos.length)}</div></td>
                  <td className={`${td} hidden xl:table-cell`}>{r.createdBy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && <Pager page={page} total={data.total} onPage={setPage} />}
    </div>
  )
}
