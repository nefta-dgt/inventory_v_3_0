import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../../auth'
import { capitalize, formatDate, formatMoney, formatQty } from './data'
import PrintPage from './PrintPage'
import { reportSummary, useReport } from './report'
import { Empty, LoadState, NoAccess } from './ui'

const HEADS = ['Date', 'PO', 'PR', 'Vendor', 'Owner', 'Type', 'COA', 'Item']
const NUMBERS = ['Qty', 'Price', 'Total', 'Rate', 'Total (IDR)']
const cell = 'px-1 py-1 align-top break-words'
const number = `${cell} whitespace-nowrap text-right tabular-nums`

// /purchasing/report/document?from=&to=: the report as an A4 landscape document
export default function ReportDocumentPage() {
  const { can } = useAuth()
  const [params] = useSearchParams()
  const from = params.get('from') ?? ''
  const to = params.get('to') ?? ''
  const allowed = can('purchase_order:report')
  const { rows, error } = useReport(from, to, allowed)
  const ready = !!rows?.length

  return (
    <PrintPage fileName={`PO Report ${from} to ${to}`} back={{ to: `/purchasing/report?${params}`, label: 'Back to the report' }} landscape ready={ready}>
      {!allowed ? <NoAccess /> : !rows ? <LoadState data={rows} error={error} /> : !ready ? <Empty>No purchases in this period.</Empty> : (
        <div className="space-y-4 px-[10mm] text-[9px] leading-snug text-slate-900">
          <header className="flex items-end justify-between border-b-2 border-slate-800 pb-3">
            <div>
              <h1 className="text-lg font-bold">Purchase Order Report</h1>
              <div className="text-xs text-slate-600">{formatDate(from)} – {formatDate(to)} · {reportSummary(rows).orders} PO</div>
            </div>
            <div className="text-right text-sm font-bold tabular-nums">Total {formatMoney(reportSummary(rows).totalIdr, 'IDR')}</div>
          </header>
          <table className="w-full">
            <thead className="border-b border-slate-400 text-slate-600">
              <tr>
                {HEADS.map((h) => <th key={h} className="px-1 py-1.5 text-left font-semibold">{h}</th>)}
                {NUMBERS.map((h) => <th key={h} className="px-1 py-1.5 text-right font-semibold">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key} className="break-inside-avoid border-b border-slate-200">
                  <td className={`${cell} whitespace-nowrap`}>{formatDate(r.date)}</td>
                  <td className={`${cell} whitespace-nowrap`}>{r.poId}</td>
                  <td className={`${cell} whitespace-nowrap`}>{r.prNo || '—'}</td>
                  <td className={cell}>{r.vendorName}</td>
                  <td className={cell}>{r.ownerName}</td>
                  <td className={cell}>{capitalize(r.type)}</td>
                  <td className={cell}>{r.coaName}</td>
                  <td className={cell}>{r.name}</td>
                  <td className={number}>{r.qty === null ? '—' : `${formatQty(r.qty)} ${r.unit}`}</td>
                  <td className={number}>{r.price === null ? '—' : formatMoney(r.price)}</td>
                  <td className={number}>{formatMoney(r.total, r.currency)}</td>
                  <td className={number}>{formatQty(r.rate)}</td>
                  <td className={`${number} font-semibold`}>{formatMoney(r.totalIdr)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </PrintPage>
  )
}
