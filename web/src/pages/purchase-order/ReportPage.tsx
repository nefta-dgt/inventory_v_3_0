import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../auth'
import { capitalize, formatDate, formatMoney, formatQty, today } from './data'
import { periodError, reportSummary, useReport } from './report'
import { border, btn, card, Empty, ErrorNote, fieldTitle, input, LoadState, NoAccess, PageHead, td, th } from './ui'

const HEADS = ['Date', 'PO', 'PR', 'Vendor', 'Owner', 'Type', 'COA', 'Item', 'Qty', 'Price', 'Total', 'Currency', 'Rate', 'Total (IDR)']
const NUMBERS = ['Qty', 'Price', 'Total', 'Rate', 'Total (IDR)']

export default function ReportPage() {
  const { can } = useAuth()
  const [params, setParams] = useSearchParams()
  const shown = { from: params.get('from') ?? '', to: params.get('to') ?? '' }
  const [from, setFrom] = useState(shown.from || `${today().slice(0, 8)}01`) // first day of this month
  const [to, setTo] = useState(shown.to || today())
  const [error, setError] = useState('')
  const allowed = can('purchase_order:report')
  const { rows, error: loadError } = useReport(shown.from, shown.to, allowed && !!(shown.from && shown.to))
  if (!allowed) return <NoAccess />

  function submit(e: FormEvent) {
    e.preventDefault()
    const invalid = periodError(from, to)
    setError(invalid)
    if (!invalid) setParams({ from, to }, { replace: true })
  }

  const date = (label: string, value: string, change: (v: string) => void) => (
    <label>
      <span className={fieldTitle}>{label}</span>
      <input type="date" value={value} onChange={(e) => change(e.target.value)} className={`${input} ${border(false)}`} />
    </label>
  )
  const n = `${td} whitespace-nowrap text-right tabular-nums`

  return (
    <div className="space-y-4 text-sm">
      <PageHead title="PO Report" description="Purchases by order date. Cancelled items and orders are not included." />
      <form onSubmit={submit} className={`${card} flex flex-wrap items-end gap-3`}>
        {date('From date *', from, setFrom)}
        {date('To date *', to, setTo)}
        <button type="submit" className={btn.primary}>Show report</button>
        {rows && rows.length > 0 && <Link to={`/purchasing/report/document?${params}`} className={btn.plain}>Download PDF</Link>}
      </form>
      {error && <ErrorNote>{error}</ErrorNote>}
      {shown.from && shown.to && <LoadState data={rows} error={loadError} />}
      {rows?.length === 0 && <Empty>No purchases from {formatDate(shown.from)} to {formatDate(shown.to)}.</Empty>}
      {rows && rows.length > 0 && (
        <section className={`${card} !p-0`}>
          <div className="flex flex-wrap justify-between gap-2 border-b border-slate-200 px-4 py-3">
            <span>{formatDate(shown.from)} – {formatDate(shown.to)} · {reportSummary(rows).orders} PO</span>
            <b className="tabular-nums">Total {formatMoney(reportSummary(rows).totalIdr, 'IDR')}</b>
          </div>
          <div className="max-h-[65dvh] overflow-auto">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-slate-50">
                <tr>{HEADS.map((h) => <th key={h} className={`${th} ${NUMBERS.includes(h) ? '!text-right' : ''}`}>{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.key}>
                    <td className={`${td} whitespace-nowrap`}>{formatDate(r.date)}</td>
                    <td className={`${td} whitespace-nowrap`}>{can('purchase_order:view') ? <Link to={`/purchasing/purchase-order/${r.poId}`} className="text-blue-600 hover:underline">{r.poId}</Link> : r.poId}</td>
                    <td className={`${td} whitespace-nowrap`}>{r.prNo || '—'}</td>
                    <td className={td}>{r.vendorName}</td>
                    <td className={td}>{r.ownerName}</td>
                    <td className={td}>{capitalize(r.type)}</td>
                    <td className={td}>{r.coaName}</td>
                    <td className={td}>{r.name}</td>
                    <td className={n}>{r.qty === null ? '—' : `${formatQty(r.qty)} ${r.unit}`}</td>
                    <td className={n}>{r.price === null ? '—' : formatMoney(r.price)}</td>
                    <td className={n}>{formatMoney(r.total)}</td>
                    <td className={td}>{r.currency}</td>
                    <td className={n}>{formatQty(r.rate)}</td>
                    <td className={`${n} font-semibold`}>{formatMoney(r.totalIdr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}
