import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError } from '../../api'
import { useAuth } from '../../auth'
import { Actions } from './Actions'
import type { Action } from './Actions'
import { departmentLabel, isOpenForChanges, newItem } from './data'
import type { Item, ItemDraft, PurchaseRequest } from './data'
import ItemFields, { OptionsNotice, validItem } from './ItemFields'
import { acceptItems, addItem, cancelItem, closeItem, declineItems, editItem, getRequest, returnItem, setPurpose, useFormOptions } from './requests'
import { border, btn, card, columnHead, formatDate, input, RequestPill, StatusPill } from './ui'

interface Props {
  request: PurchaseRequest
  admin: boolean // PR Admin page; otherwise the requester's own page
  embedded?: boolean // shown in the panel beside the list (desktop)
  onBack: () => void
  onChange: (r: PurchaseRequest) => void // receives the latest version
}

// Who decided, when, and why. Nothing is shown while the item is pending or when it was cancelled.
function DecisionInfo({ item: i }: { item: Item }) {
  const rows: [string, string][] = []
  if (i.purchaseBy) rows.push(['Purchase By', i.purchaseBy])
  if (i.decidedBy) rows.push([i.status === 'rejected' ? 'Rejected by' : 'Accepted by', `${i.decidedBy} · ${formatDate(i.decidedAt)}`])
  if (i.rejectReason) rows.push(['Rejection reason', i.rejectReason])
  if (i.closedBy) rows.push(['Closed by', `${i.closedBy} · ${formatDate(i.closedAt)}`])
  if (i.closeReason) rows.push(['Closing reason', i.closeReason])
  if (i.poId) rows.push(['Purchase Order', i.poId])
  for (const c of i.cancellations) rows.push([`${c.poId} cancelled`, `${c.reason} · ${formatDate(c.at)}`])
  if (i.unavailable) rows.push(['Marked unavailable by Purchasing', `${i.unavailable.reason} · ${formatDate(i.unavailable.at)}`])
  if (!rows.length) return null
  return (
    <dl className="grid gap-x-4 gap-y-2 rounded-lg bg-slate-50 px-3 py-2 sm:grid-cols-2">
      {rows.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs font-semibold text-slate-500">{label}</dt>
          <dd className="break-words">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

// Edit an item, or add one to an existing request
function ItemForm({ initial, title, onSave, onClose }: { initial: ItemDraft; title: string; onSave: (i: ItemDraft) => Promise<void>; onClose: () => void }) {
  const { options: loaded, error: loadError, retry } = useFormOptions()
  // The item may have a SKU that is no longer offered; it stays valid as long as it is not changed.
  const options = useMemo(() => {
    if (!loaded || !initial.sku || loaded.skus.some((s) => s.sku_id === initial.sku)) return loaded
    return { ...loaded, skus: [...loaded.skus, { sku_id: initial.sku, sku_name: initial.name, uom: initial.unit }] }
  }, [loaded, initial])
  const [item, setItem] = useState(initial)
  const [tried, setTried] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!options) return
    if (!validItem(item, options)) return setTried(true)
    if (saving) return
    setSaving(true)
    onSave(item)
      .then(onClose)
      .catch((err: Error) => {
        setError(err.message)
        setSaving(false)
      })
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
      <b>{title}</b>
      {options ? (
        <div className="grid grid-cols-2 gap-2">
          <ItemFields options={options} item={item} index={0} tried={tried} onChange={(patch) => setItem((i) => ({ ...i, ...patch }))} />
        </div>
      ) : (
        <OptionsNotice error={loadError} retry={retry} />
      )}
      {options && tried && !validItem(item, options) && <p role="alert" className="text-red-700">Complete or correct the highlighted fields.</p>}
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" disabled={saving} onClick={onClose} className={btn.plain}>Back</button>
        <button type="submit" disabled={saving || !options} className={btn.primary}>{saving ? 'Saving...' : 'Save'}</button>
      </div>
    </form>
  )
}

function PurposeForm({ initial, onSave, onClose }: { initial: string; onSave: (purpose: string) => Promise<void>; onClose: () => void }) {
  const [purpose, setPurpose] = useState(initial)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  function submit(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    if (!purpose.trim()) return setError('Purchase Purpose is required.')
    setSaving(true)
    onSave(purpose.trim())
      .then(onClose)
      .catch((err: Error) => {
        setError(err.message)
        setSaving(false)
      })
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-2 md:col-span-3">
      <label className="block text-xs font-semibold text-slate-500">
        Purchase Purpose *
        <input autoFocus maxLength={2000} value={purpose} aria-invalid={!!error} onChange={(e) => setPurpose(e.target.value)} className={`${input} ${border(!!error)} mt-1 font-normal text-slate-900`} />
      </label>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" disabled={saving} onClick={onClose} className={btn.plain}>Back</button>
        <button type="submit" disabled={saving} className={btn.primary}>{saving ? 'Saving...' : 'Save'}</button>
      </div>
    </form>
  )
}

export default function RequestDetail({ request: r, admin, embedded, onBack, onChange }: Props) {
  const { can } = useAuth()
  const [editing, setEditing] = useState('') // item id, 'new', or 'purpose'
  const [conflict, setConflict] = useState('')
  const notice = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (conflict) notice.current?.scrollIntoView({ block: 'center' })
  }, [conflict])

  async function act(work: () => Promise<PurchaseRequest>) {
    setConflict('')
    try {
      onChange(await work())
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 409)) throw e
      // Someone else was first: show the latest version, and explain it above the request.
      const latest = await getRequest(r.prId).catch(() => null)
      if (latest) onChange(latest)
      setConflict(e.message)
      setEditing('')
      throw new Error('')
    }
  }

  const decisions = (ids: string[], all = false): Action[] => {
    const list: Action[] = [
      {
        key: 'accept', button: all ? `Accept all pending (${ids.length})` : 'Accept', style: 'primary', confirm: all ? `Accept ${ids.length} items` : 'Accept item',
        field: { label: 'Purchase By', max: 150 }, run: (text) => act(() => acceptItems(r, ids, text)),
      },
      {
        key: 'decline', button: all ? `Decline all pending (${ids.length})` : 'Decline', style: 'danger', confirm: all ? `Decline ${ids.length} items` : 'Decline item',
        field: { label: 'Reason', max: 2000 }, run: (text) => act(() => declineItems(r, ids, text)),
      },
    ]
    return list.filter((a) => can(`purchase_request:${a.key}`))
  }

  const adminActions = (i: Item): Action[] => {
    if (i.status === 'pending') return decisions([i.id])
    const list: Action[] = []
    if (!can('purchase_request:accept')) return list
    if (i.status === 'on_purchasing' || i.status === 'rejected')
      list.push({
        key: 'return', button: 'Return to Pending', style: 'plain', confirm: 'Return item',
        message: 'The current decision is removed, and the requester can edit the item again.', run: () => act(() => returnItem(i.id)),
      })
    // An ordered item has an active PO. Purchasing cancels that first.
    if (i.status === 'on_purchasing' || i.status === 'received')
      list.push({
        key: 'close', button: 'Close', style: 'danger', confirm: 'Close item', message: 'Use this when the full quantity will not arrive. A closed item cannot be reopened.',
        field: { label: 'Closing reason', max: 2000 }, run: (text) => act(() => closeItem(i.id, text)),
      })
    return list
  }

  const cancelAction = (i: Item): Action => ({
    key: 'cancel', button: 'Cancel item', style: 'danger', confirm: 'Yes, cancel it', message: 'Cancel this item? This cannot be undone.', run: () => act(() => cancelItem(i.id)),
  })

  const pending = r.items.filter((i) => i.status === 'pending').map((i) => i.id)
  const editable = !admin && r.isOwner && can('purchase_request:edit')
  const open = editable && isOpenForChanges(r)
  const close = () => setEditing('')

  return (
    <div className={embedded ? `${card} flex min-h-0 flex-1 flex-col overflow-hidden !p-0` : 'flex flex-col gap-4'}>
      {embedded ? <div className={columnHead}>Request Detail</div> : <button type="button" onClick={onBack} className={btn.plain}>← Back</button>}
      <div className={embedded ? 'min-h-0 flex-1 overflow-y-auto' : 'contents'}>
        <div className={`flex items-center gap-3 ${embedded ? 'px-4 pt-4' : ''}`}>
          <h1 className="text-xl font-semibold">{r.no}</h1>
          <RequestPill items={r.items} />
        </div>

        {conflict && (
          <p role="alert" ref={notice} className={`rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 ${embedded ? 'mx-4 mt-3' : ''}`}>
            {conflict}
          </p>
        )}

        <dl className={`grid gap-3 text-sm md:grid-cols-3 ${embedded ? 'border-b border-slate-200 p-4' : card}`}>
          {editing === 'purpose' ? (
            <PurposeForm initial={r.purpose} onSave={(purpose) => act(() => setPurpose(r.prId, purpose))} onClose={close} />
          ) : (
            <div className="min-w-0">
              <dt className="text-xs font-semibold text-slate-500">Purchase Purpose</dt>
              <dd className="break-words">
                {r.purpose}{' '}
                {open && <button type="button" aria-label="Edit Purchase Purpose" onClick={() => setEditing('purpose')} className="text-slate-500 underline">Edit</button>}
              </dd>
            </div>
          )}
          {[['Requester', r.requester], ['Created', formatDate(r.createdAt)]].map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs font-semibold text-slate-500">{label}</dt>
              <dd className="break-words">{value}</dd>
            </div>
          ))}
        </dl>

        {admin && pending.length > 1 && decisions(pending).length > 0 && (
          <div className={`text-sm ${embedded ? 'border-b border-slate-200 p-4' : card}`}>
            <Actions actions={decisions(pending, true)} />
          </div>
        )}

        <ul className={embedded ? 'divide-y divide-slate-200 px-4' : 'space-y-2.5'}>
          {r.items.map((i) => (
            <li key={i.id} className={`space-y-2.5 text-sm ${embedded ? 'py-4' : card}`}>
              {editing === i.id ? (
                <ItemForm title={`Edit ${i.name}`} initial={i} onSave={(draft) => act(() => editItem(draft))} onClose={close} />
              ) : (
                <>
                  <div className="flex justify-between gap-3">
                    <div className="min-w-0 break-words">
                      <b>{i.name}</b> <span className="whitespace-nowrap">{i.qty} {i.unit}</span>
                      <div>Object: {i.object}</div>
                      <div className="text-slate-500">
                        PIC: {i.pic} · {departmentLabel(i.department)} · SKU: {i.sku || '—'}
                      </div>
                    </div>
                    <StatusPill status={i.status} />
                  </div>
                  <DecisionInfo item={i} />
                  {admin && <Actions key={i.status} actions={adminActions(i)} />}
                  {editable && i.status === 'pending' && (
                    <Actions actions={[cancelAction(i)]}>
                      <button type="button" onClick={() => setEditing(i.id)} className={btn.plain}>Edit</button>
                    </Actions>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>

        {(open || editing === 'new') && (
          <div className={embedded ? 'border-t border-slate-200 p-4' : ''}>
            {editing === 'new' ? (
              <ItemForm title="Add item" initial={newItem()} onSave={(draft) => act(() => addItem(r.prId, draft))} onClose={close} />
            ) : (
              <button type="button" onClick={() => setEditing('new')} className={`${btn.plain} w-full border-dashed`}>+ Add item</button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
