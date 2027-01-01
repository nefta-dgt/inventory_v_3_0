import { departmentLabel, isEditable } from './data'
import type { Item, Decision, ItemStatus, PurchaseRequest } from './data'
import ItemActions from './ItemActions'
import { actions, btn, card, columnHead, formatDate, RequestPill, StatusPill } from './ui'

interface Props {
  request: PurchaseRequest
  embedded?: boolean // tampil di panel kanan daftar (desktop)
  onBack: () => void
  onEdit: () => void
  onDecide?: (itemId: string, decision: Decision) => Promise<void> // admin page only
}

const STEPS = ['Submitted', 'Forwarded', 'Ordered', 'Received', 'Handed Over']
// Number of steps already passed. A rejected item has none.
const DONE: Partial<Record<ItemStatus, number>> = { submitted: 1, forwarded: 2, ordered: 3, partial: 3, received: 4, handed_over: 5 }

function ItemProgress({ item }: { item: Item }) {
  const done = DONE[item.status]
  if (!done) return <p className="rounded-lg bg-slate-100 px-3 py-2">Rejection reason: {item.rejectReason}</p>
  return (
    <ol className="grid grid-cols-5 gap-1 text-[11px] md:text-xs">
      {STEPS.map((s, n) => (
        <li key={s} className={`border-t-4 pt-1 ${n < done ? 'border-slate-600' : 'border-slate-200 text-slate-500'}`}>
          {s}
          {n < done && <span className="sr-only"> (done)</span>}
        </li>
      ))}
    </ol>
  )
}

export default function RequestDetail({ request: r, embedded, onBack, onEdit, onDecide }: Props) {
  const editable = !onDecide && isEditable(r)
  return (
    <div className={embedded ? `${card} flex min-h-0 flex-1 flex-col overflow-hidden !p-0` : 'flex flex-col gap-4 pb-20 md:pb-0'}>
      {embedded ? <div className={columnHead}>Request Detail</div> : <button type="button" onClick={onBack} className={btn.plain}>← Back</button>}
      <div className={`flex items-center gap-3 ${embedded ? 'px-4 pt-4' : ''}`}>
        <h1 className="text-xl font-semibold">{r.no}</h1>
        <RequestPill items={r.items} />
        <span className="min-w-0 truncate text-sm text-slate-500">{r.user}</span>
      </div>

      <dl className={`grid gap-3 text-sm md:grid-cols-3 ${embedded ? 'border-b border-slate-200 p-4' : card}`}>
        {[['Purchase Purpose', r.purpose || '—'], ['Request Date', formatDate(r.date)], ['Remarks', r.remarks || '—']].map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs font-semibold text-slate-500">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <ul className={embedded ? 'min-h-0 flex-1 divide-y divide-slate-200 overflow-y-auto px-4' : 'space-y-2.5'}>
        {r.items.map((i) => (
          <li key={i.id} className={`space-y-2.5 text-sm ${embedded ? 'py-4' : card}`}>
            <div className="flex justify-between gap-3">
              <div className="min-w-0">
                <b>{i.name}</b> <span className="whitespace-nowrap">{i.qty} {i.unit}</span>
                <div className="text-slate-500">
                  {i.requestBy} · {departmentLabel(i.department)} · SKU: {i.sku || '—'}
                </div>
                {i.remarks && <div>Remarks: {i.remarks}</div>}
              </div>
              <StatusPill status={i.status} />
            </div>
            <ItemProgress item={i} />
            {onDecide && i.status === 'submitted' && <ItemActions onDecide={(d) => onDecide(i.id, d)} />}
          </li>
        ))}
      </ul>

      {editable && (
        <div className={embedded ? 'border-t border-slate-200 px-4 py-3' : undefined}>
          <div className={actions}>
            <button type="button" onClick={onEdit} className={btn.plain}>Edit</button>
          </div>
        </div>
      )}
      {!onDecide && !editable && (
        <p className={`text-sm text-slate-500 ${embedded ? 'border-t border-slate-200 px-4 py-3' : ''}`}>This request is already being processed, so it can no longer be edited.</p>
      )}
    </div>
  )
}
