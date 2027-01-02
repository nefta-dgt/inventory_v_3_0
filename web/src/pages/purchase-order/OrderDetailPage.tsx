import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ApiError } from '../../api'
import { useAuth } from '../../auth'
import { Actions } from '../purchase-request/Actions'
import type { Action } from '../purchase-request/Actions'
import { useLive } from '../purchase-request/requests'
import { capitalize, formatDate, formatExact, formatMoney, formatQty, lineTotal } from './data'
import type { LogEntry, LogValue } from './data'
import { cancelOrder, getOrder } from './store'
import { btn, card, columnHead, ErrorNote, Info, LoadState, NoAccess, PaymentPill, Pill, StatusPill } from './ui'

const ACTION: Record<LogEntry['action'], string> = { create: 'Created', edit: 'Edited', cancel: 'Cancelled', payment: 'Payment added', cancel_payment: 'Payment cancelled' }
const FIELD: Record<string, string> = {
  vendor_id: 'Vendor', vendor_name: 'Vendor', owner_id: 'Owner', owner_name: 'Owner', ship_to_id: 'Ship To', ship_to_name: 'Ship To', order_date: 'Order date',
  exchange_rate: 'Exchange rate', purchase_type: 'Purchase type', payment_method: 'Payment method', sku_id: 'SKU', coa_id: 'COA', coa_name: 'COA',
  item_name: 'Item name', unit_price: 'Unit price', payment_date: 'Payment date', cancel_reason: 'Reason', other_fees: 'Other fees',
}

const isEmpty = (value: LogValue) => value === null || value === '' || (Array.isArray(value) && !value.length)

function show(key: string, value: LogValue): string {
  if (isEmpty(value)) return '—'
  if (Array.isArray(value)) return value.map((f) => `${f.coa_name} ${formatExact(f.amount)}${f.inc_cogs ? ' (COGS)' : ''}`).join(', ')
  if (typeof value === 'number') return formatExact(value)
  if (key.endsWith('_date')) return formatDate(value!)
  return key === 'purchase_type' ? capitalize(value!) : value!
}

// The changes worth reading. The log keeps everything.
function visibleChanges({ action, subject, changes }: LogEntry) {
  return Object.entries(changes).filter(([key, { old, new: next }]) => {
    if (action === 'create') return subject !== '' && ['qty', 'unit_price'].includes(key) // the rest is in the PO itself
    if (key === 'cj_id') return false // already the subject
    if (key.endsWith('_id') && key.replace(/_id$/, '_name') in changes) return false // shown by its name
    return !isEmpty(old) || !isEmpty(next)
  })
}

function History({ log }: { log: LogEntry[] }) {
  return (
    <ul className="divide-y divide-slate-100 px-4">
      {log.map((l) => (
        <li key={l.id} className="py-2.5">
          <b>{ACTION[l.action]}</b>{l.subject && ` · ${l.subject}`}
          <span className="text-xs text-slate-500"> · {l.by}, {formatDate(l.at)}</span>
          <ul className="text-xs text-slate-600">
            {visibleChanges(l).map(([key, { old, new: next }]) => (
              <li key={key} className="break-words">{FIELD[key] ?? capitalize(key)}: {!isEmpty(old) && `${show(key, old)} → `}{show(key, next)}</li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  )
}

export default function OrderDetailPage() {
  const { can } = useAuth()
  const { poId = '' } = useParams()
  const [conflict, setConflict] = useState('')
  const allowed = can('purchase_order:view')
  const { data: o, error, reload } = useLive(allowed ? poId : null, () => getOrder(poId))

  if (!allowed) return <NoAccess />
  if (!o) return <LoadState data={o} error={error} />

  const cancel = (podId?: string): Action => ({
    key: 'cancel',
    button: podId ? 'Cancel item' : 'Cancel PO',
    style: 'danger',
    message: `${podId ? 'The item goes' : 'All items go'} back to the PO Request List. This cannot be undone.`,
    field: { label: 'Reason', max: 2000 },
    confirm: podId ? 'Yes, cancel the item' : 'Yes, cancel the PO',
    run: async (reason) => {
      setConflict('')
      try {
        await cancelOrder(o.poId, o.version, reason, podId)
        await reload()
      } catch (e) {
        if (!(e instanceof ApiError && e.status === 409)) throw e
        // Show the latest version, with the reason above it.
        setConflict(e.message)
        await reload()
        throw new Error('')
      }
    },
  })

  const editable = o.status === 'awaiting_receipt'
  const active = o.items.filter((i) => !i.cancelled)

  return (
    <div className="mx-auto max-w-6xl space-y-4 text-sm">
      <div className="space-y-3">
        <Link to="/purchasing/purchase-order" className="text-slate-500 hover:underline">← Back to the list</Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-semibold">{o.poId}</h1>
          <StatusPill status={o.status} />
          {o.status !== 'cancelled' && <PaymentPill order={o} />}
          {o.status !== 'cancelled' && <Link to={`/purchasing/purchase-order/${o.poId}/document`} className={`${btn.plain} ml-auto`}>Download PO</Link>}
        </div>
        {error && <LoadState data={o} error={error} />}
        {conflict && <ErrorNote>{conflict}</ErrorNote>}
        {editable && (can('purchase_order:edit') || can('purchase_order:cancel')) && (
          <Actions actions={can('purchase_order:cancel') ? [cancel()] : []}>
            {can('purchase_order:edit') && <Link to={`/purchasing/purchase-order/${o.poId}/edit`} className={btn.primary}>Edit</Link>}
          </Actions>
        )}
      </div>

      <dl className={`${card} grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-4`}>
        <Info label="Vendor">{o.vendorName}</Info>
        <Info label="Owner">{o.ownerName}</Info>
        <Info label="Ship To">{o.shipToName}<span className="block text-xs text-slate-500">{o.shipToAddress}</span></Info>
        <Info label="Order Date">{formatDate(o.orderDate)}</Info>
        <Info label="Purchase Type">{capitalize(o.type)}</Info>
        <Info label="Payment Method">{o.method}</Info>
        <Info label="Currency">{o.currency}{o.currency !== 'IDR' && ` (1 = ${formatMoney(o.rate, 'IDR')})`}</Info>
        <Info label="Created">{o.createdBy}, {formatDate(o.createdAt)}</Info>
        {o.remarks && <div className="col-span-full"><Info label="Remarks">{o.remarks}</Info></div>}
      </dl>

      <section className={`${card} overflow-hidden !p-0`}>
        <div className={columnHead}>Items</div>
        <ul className="divide-y divide-slate-200 px-4">
          {o.items.map((i) => (
            <li key={i.podId} className="space-y-2 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 break-words">
                  <b className={i.cancelled ? 'text-slate-500 line-through' : ''}>{i.name}</b>{' '}
                  {i.cancelled && <Pill color="gray">Cancelled</Pill>}
                  <div className="text-slate-600">{formatQty(i.qty)} {i.unit} × {formatMoney(i.unitPrice, o.currency)}</div>
                  <div className="text-xs text-slate-500">{i.prNo} · COA: {i.coaName}{i.sku && ` · ${i.sku}`}</div>
                  {i.remarks && <div className="text-xs text-slate-500">{i.remarks}</div>}
                </div>
                <span className={`whitespace-nowrap font-semibold tabular-nums ${i.cancelled ? 'text-slate-400 line-through' : ''}`}>{formatMoney(lineTotal(i.qty, i.unitPrice))}</span>
              </div>
              {i.cancelled && <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">{i.cancelled.reason} ({i.cancelled.by}, {formatDate(i.cancelled.at)})</p>}
              {/* With one item left, cancelling it is the same as cancelling the PO. */}
              {!i.cancelled && editable && active.length > 1 && can('purchase_order:cancel') && (
                <div className="[&_button]:!px-3 [&_button]:!py-1.5 [&_button]:!text-xs"><Actions actions={[cancel(i.podId)]} /></div>
              )}
            </li>
          ))}
        </ul>
        {o.fees.length > 0 && (
          <>
            <div className={`${columnHead} border-t`}>Other fees</div>
            <ul className="divide-y divide-slate-100 px-4">
              {o.fees.map((f) => (
                <li key={f.feeId} className="flex justify-between gap-3 py-2.5">
                  <span>{f.coaName} {f.incCogs && <Pill color="green">In COGS</Pill>}</span>
                  <span className="tabular-nums">{formatMoney(f.amount)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        <dl className="ml-auto max-w-xs space-y-1.5 p-4">
          {([['Total', o.due], ['Paid', o.paid], ['Outstanding', o.outstanding]] as const).map(([label, value]) => (
            <div key={label} className={`flex justify-between ${label === 'Paid' ? 'text-slate-600' : 'font-semibold'}`}><dt>{label}</dt><dd className="tabular-nums">{formatMoney(value, o.currency)}</dd></div>
          ))}
        </dl>
      </section>

      <div className="grid gap-4 md:grid-cols-2 md:items-start">
        <section className={`${card} overflow-hidden !p-0`}>
          <div className={columnHead}>Payments</div>
          {o.payments.length === 0 && <p className="p-4 text-slate-500">No payments yet.</p>}
          <ul className="divide-y divide-slate-100 px-4">
            {o.payments.map((p) => (
              <li key={p.paymentId} className="flex justify-between gap-3 py-2.5">
                <span className="min-w-0 break-words">
                  {p.cjId} <span className="text-xs text-slate-500">· {formatDate(p.date)}</span>
                  {p.cancelled && <span className="block text-xs text-slate-500">Cancelled: {p.cancelled.reason}</span>}
                </span>
                <span className={`tabular-nums ${p.cancelled ? 'text-slate-400 line-through' : ''}`}>{formatMoney(p.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className={`${card} overflow-hidden !p-0`}>
          <div className={columnHead}>History</div>
          <History log={o.log} />
        </section>
      </div>
    </div>
  )
}
