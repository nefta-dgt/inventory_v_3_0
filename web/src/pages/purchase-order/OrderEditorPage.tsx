import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../auth'
import { draftTotals, fromOrder, fromRequest, invalidFields, MAX_ITEMS, newDraft } from './data'
import type { Choice, FormOptions, Order, RequestGroup, RequestItem } from './data'
import OrderForm from './OrderForm'
import RequestPanel from './RequestPanel'
import { createOrder, formOptions, getOrder, updateOrder } from './store'
import { btn, card, columnHead, ErrorNote, LoadState, NoAccess } from './ui'

const split = 'grid gap-4 lg:h-[calc(100dvh-6.5rem)] lg:grid-cols-[minmax(0,3fr)_minmax(0,7fr)]'

// /purchasing/request-list: requests on the left, a new PO on the right
export function RequestListPage() {
  const { can } = useAuth()
  const ignore = useCallback(() => undefined, [])
  if (!can('purchase_order:view')) return <NoAccess />
  if (!can('purchase_order:create')) return <div className="mx-auto max-w-3xl"><RequestPanel selected={[]} onMissing={ignore} /></div>
  return <Editor />
}

// /purchasing/purchase-order/:poId/edit
export function OrderEditPage() {
  const { can } = useAuth()
  const { poId = '' } = useParams()
  const [order, setOrder] = useState<Order>()
  const [error, setError] = useState<Error>()
  useEffect(() => {
    getOrder(poId).then(setOrder, setError)
  }, [poId])
  if (!can('purchase_order:edit')) return <NoAccess />
  if (!order) return <LoadState data={order} error={error} />
  if (order.status !== 'awaiting_receipt')
    return <p className={`${card} text-sm`}>This PO can no longer be changed. <Link to={`/purchasing/purchase-order/${poId}`} className="text-blue-600 underline">Back to the PO</Link></p>
  return <Editor order={order} />
}

// Master data that was deactivated stays available on a PO that already uses it.
function withCurrent(o: FormOptions, order?: Order): FormOptions {
  if (!order) return o
  const add = (choices: Choice[], extra: Choice[]) => [...choices, ...extra.filter((e, n) => e.id && !choices.some((c) => c.id === e.id) && extra.findIndex((x) => x.id === e.id) === n)]
  return {
    vendors: add(o.vendors, [{ id: order.vendorId, label: order.vendorName }]),
    owners: add(o.owners, [{ id: order.ownerId, label: order.ownerName }]),
    shipTos: add(o.shipTos, [{ id: order.shipToId, label: order.shipToName }]),
    coas: add(o.coas, [...order.items, ...order.fees].map((x) => ({ id: x.coaId, label: x.coaName }))),
    skus: add(o.skus, order.items.map((i) => ({ id: i.sku, label: i.sku }))),
  }
}

function Editor({ order }: { order?: Order }) {
  const navigate = useNavigate()
  const [draft, setDraft] = useState(() => (order ? fromOrder(order) : newDraft()))
  const [options, setOptions] = useState<FormOptions>()
  const [loadError, setLoadError] = useState<Error>()
  const [missing, setMissing] = useState<string[]>([])
  const [tried, setTried] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const notice = useRef<HTMLDivElement>(null)

  useEffect(() => {
    formOptions().then((o) => setOptions(withCurrent(o, order)), setLoadError)
  }, [order])
  useEffect(() => {
    if (error) notice.current?.scrollIntoView({ block: 'nearest' })
  }, [error])

  const bad = invalidFields(draft)
  // Items that are already in this PO are ordered by this PO itself, so only new ones can be missing.
  const lost = missing.filter((id) => draft.items.some((i) => i.prdId === id && !i.podId))

  const add = (group: RequestGroup, items: RequestItem[]) =>
    setDraft((d) => ({
      ...d,
      items: [...d.items, ...items.filter((i) => !d.items.some((x) => x.prdId === i.prdId)).map((i) => fromRequest(group, i))].slice(0, MAX_ITEMS),
    }))

  function submit(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    setTried(true)
    if (bad.size) return setError('Complete or correct the highlighted fields.')
    if (lost.length) return setError('Remove the items that can no longer be ordered.')
    if (draftTotals(draft).due < 0) return setError('The total cannot be negative.')
    setError('')
    setSaving(true)
    const save = order ? updateOrder(order.poId, order.version, draft).then(() => order.poId) : createOrder(draft)
    save
      .then((poId) => navigate(`/purchasing/purchase-order/${poId}`))
      .catch((err: Error) => {
        setError(err.message)
        setSaving(false)
      })
  }

  return (
    <div className={split}>
      <div className="flex max-h-[60dvh] min-h-0 flex-col lg:max-h-none [&>section]:flex-1">
        <RequestPanel selected={draft.items.map((i) => i.prdId)} onAdd={add} onMissing={setMissing} />
      </div>
      <form onSubmit={submit} noValidate aria-label={order ? `Edit ${order.poId}` : 'New purchase order'} className={`${card} flex min-h-0 flex-col !p-0 lg:overflow-hidden`}>
        <div className={columnHead}>{order ? `Edit ${order.poId}` : 'New purchase order'}</div>
        <div className="@container min-h-0 flex-1 space-y-4 p-4 lg:overflow-y-auto">
          {error && <div ref={notice}><ErrorNote>{error}</ErrorNote></div>}
          {options ? <OrderForm draft={draft} options={options} bad={tried ? bad : new Set()} missing={lost} onChange={setDraft} /> : <LoadState data={options} error={loadError} />}
        </div>
        <div className="sticky bottom-0 flex justify-end gap-2 rounded-b-xl border-t border-slate-200 bg-white p-3">
          {order ? (
            <Link to={`/purchasing/purchase-order/${order.poId}`} className={btn.plain}>Back</Link>
          ) : (
            <button type="button" disabled={saving} onClick={() => { setDraft(newDraft()); setTried(false); setError('') }} className={btn.plain}>Clear form</button>
          )}
          <button type="submit" disabled={saving || !options} className={btn.primary}>{saving ? 'Saving...' : order ? 'Save changes' : 'Create PO'}</button>
        </div>
      </form>
    </div>
  )
}
