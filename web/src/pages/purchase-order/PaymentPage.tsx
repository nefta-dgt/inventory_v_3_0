import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth'
import { Actions } from '../purchase-request/Actions'
import { useLive } from '../purchase-request/requests'
import { formatDate, formatMoney, today } from './data'
import type { OrderSummary } from './data'
import { cancelPayment, createPayment, listOutstanding, listPayments } from './store'
import { border, btn, card, columnHead, Drawer, Empty, ErrorNote, fieldTitle, input, LoadState, NoAccess, PageHead, Pager, PaymentPill, Pill, SearchBox } from './ui'

const blank = () => ({ cjId: '', amount: '', date: today(), remarks: '' })

// Purchase orders that still have something to pay
function OrderDrawer({ onPick, onClose }: { onPick: (o: OrderSummary) => void; onClose: () => void }) {
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const { data, error } = useLive(JSON.stringify([q, page]), () => listOutstanding(q, page))
  return (
    <Drawer title="Unpaid purchase orders" onClose={onClose}>
      <SearchBox placeholder="PO number or vendor" onSearch={(text) => { setQ(text); setPage(1) }} />
      <LoadState data={data} error={error} />
      {data?.total === 0 && <Empty>{q ? 'No matching purchase orders.' : 'Everything has been paid.'}</Empty>}
      <ul className="space-y-2">
        {data?.rows.map((o) => (
          <li key={o.poId}>
            <button type="button" onClick={() => onPick(o)} className="w-full space-y-1 rounded-lg border border-slate-200 p-3 text-left text-sm hover:border-blue-600 hover:bg-blue-50">
              <span className="flex justify-between gap-2"><b>{o.poId}</b><PaymentPill order={o} /></span>
              <span className="block">{o.vendorName}</span>
              <span className="flex justify-between gap-2 text-xs text-slate-500"><span>{formatDate(o.orderDate)}</span><span className="tabular-nums">Outstanding {formatMoney(o.outstanding, o.currency)}</span></span>
            </button>
          </li>
        ))}
      </ul>
      {data && <Pager page={page} total={data.total} onPage={setPage} />}
    </Drawer>
  )
}

export default function PaymentPage() {
  const { can } = useAuth()
  const [order, setOrder] = useState<OrderSummary>()
  const [form, setForm] = useState(blank)
  const [choosing, setChoosing] = useState(false)
  const [tried, setTried] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')
  const [saving, setSaving] = useState(false)
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const allowed = can('purchase_order:payment')
  const { data, error: loadError, reload } = useLive(allowed ? JSON.stringify([q, page]) : null, () => listPayments(q, page))
  if (!allowed) return <NoAccess />

  const validAmount = /^\d{1,16}(\.\d{1,2})?$/.test(form.amount) && Number(form.amount) > 0
  const tooHigh = validAmount && !!order && Number(form.amount) > order.outstanding
  const wrong = { cjId: !form.cjId.trim(), amount: !validAmount || tooHigh, date: !form.date }

  function submit(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    setTried(true)
    setSaved('')
    if (!order) return setError('Choose a purchase order first.')
    if (tooHigh) return setError('The amount is higher than the outstanding amount.')
    if (wrong.cjId || wrong.amount || wrong.date) return setError('Complete or correct the highlighted fields.')
    setError('')
    setSaving(true)
    createPayment({ poId: order.poId, cjId: form.cjId.trim(), amount: Number(form.amount), date: form.date, remarks: form.remarks.trim() })
      .then(() => {
        setSaved(`Payment for ${order.poId} saved.`)
        setOrder(undefined)
        setForm(blank())
        setTried(false)
        return reload()
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setSaving(false))
  }

  const field = (key: keyof typeof form, label: string, extra: object = {}) => {
    const bad = tried && key !== 'remarks' && wrong[key]
    return (
      <label className="block">
        <span className={fieldTitle}>{label}</span>
        <input value={form[key]} aria-invalid={bad} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className={`${input} ${border(bad)}`} {...extra} />
      </label>
    )
  }

  return (
    <div className="space-y-4 text-sm">
      <PageHead title="PO Payment" description="Record payments of purchase orders. A PO can be paid in several parts." />
      <div className="grid gap-4 lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start">
        <form onSubmit={submit} noValidate className={`${card} space-y-3`}>
          <div>
            <span className={fieldTitle}>Purchase Order *</span>
            <button type="button" onClick={() => setChoosing(true)} className={`${input} ${border(tried && !order)} flex justify-between gap-2 text-left`}>
              <span className={order ? 'font-semibold' : 'text-slate-400'}>{order?.poId ?? 'Choose an unpaid PO'}</span>
              <span className="text-blue-600">{order ? 'Change' : 'Open list'}</span>
            </button>
          </div>
          {order && (
            <dl className="space-y-1 rounded-lg bg-slate-50 px-3 py-2">
              <div>{order.vendorName}</div>
              {([['Total', order.due], ['Paid', order.paid], ['Outstanding', order.outstanding]] as const).map(([label, value]) => (
                <div key={label} className={`flex justify-between ${label === 'Outstanding' ? 'font-semibold' : 'text-slate-600'}`}><dt>{label}</dt><dd className="tabular-nums">{formatMoney(value, order.currency)}</dd></div>
              ))}
            </dl>
          )}
          {field('cjId', 'CJ ID *', { maxLength: 50 })}
          {field('amount', `Amount *${order ? ` (${order.currency})` : ''}`, { type: 'number', min: 0, step: 'any', inputMode: 'decimal', placeholder: '0' })}
          {field('date', 'Payment Date *', { type: 'date' })}
          {field('remarks', 'Remarks', { maxLength: 2000, placeholder: 'Optional' })}
          {error && <ErrorNote>{error}</ErrorNote>}
          {saved && <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-green-800">{saved}</p>}
          <button type="submit" disabled={saving} className={`${btn.primary} w-full`}>{saving ? 'Saving...' : 'Save payment'}</button>
        </form>

        <section className={`${card} overflow-hidden !p-0`}>
          <div className={columnHead}><span>Payments</span><span>{data?.total ?? ''}</span></div>
          <div className="border-b border-slate-200 p-3"><SearchBox placeholder="CJ ID, PO number, vendor, or remarks" onSearch={(text) => { setQ(text); setPage(1) }} /></div>
          {(!data || loadError) && <div className="p-4"><LoadState data={data} error={loadError} /></div>}
          {data?.total === 0 && <p className="px-4 py-10 text-center text-slate-500">{q ? 'No matching payments.' : 'No payments yet.'}</p>}
          <ul className="divide-y divide-slate-200 px-4">
            {data?.rows.map((p) => (
              <li key={p.paymentId} className="space-y-2 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 break-words">
                    <b>{p.cjId}</b> · <Link to={`/purchasing/purchase-order/${p.poId}`} className="text-blue-600 hover:underline">{p.poId}</Link> {p.cancelled && <Pill color="gray">Cancelled</Pill>}
                    <div className="text-slate-600">{p.vendorName}</div>
                    <div className="text-xs text-slate-500">{formatDate(p.date)} · by {p.by}{p.remarks && ` · ${p.remarks}`}</div>
                  </div>
                  <b className={`whitespace-nowrap tabular-nums ${p.cancelled ? 'text-slate-400 line-through' : ''}`}>{formatMoney(p.amount, p.currency)}</b>
                </div>
                {p.cancelled ? (
                  <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">{p.cancelled.reason} ({p.cancelled.by}, {formatDate(p.cancelled.at)})</p>
                ) : (
                  <div className="[&_button]:!px-3 [&_button]:!py-1.5 [&_button]:!text-xs">
                    <Actions actions={[{
                      key: 'cancel', button: 'Cancel payment', style: 'danger', message: 'Use this for a payment that was entered wrongly. This cannot be undone.', field: { label: 'Reason', max: 2000 }, confirm: 'Yes, cancel the payment',
                      run: async (reason) => {
                        await cancelPayment(p.paymentId, reason)
                        setOrder(undefined) // its outstanding amount may have changed
                        await reload()
                      },
                    }]} />
                  </div>
                )}
              </li>
            ))}
          </ul>
          {data && <div className="border-t border-slate-200 p-3 empty:hidden"><Pager page={page} total={data.total} onPage={setPage} /></div>}
        </section>
      </div>
      {choosing && (
        <OrderDrawer
          onClose={() => setChoosing(false)}
          onPick={(o) => {
            setOrder(o)
            setChoosing(false)
            setError('')
            setSaved('')
          }}
        />
      )}
    </div>
  )
}
