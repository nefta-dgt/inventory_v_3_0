import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth'
import { useLive } from '../purchase-request/requests'
import { emptyDraft, formatQty, MAX_ITEMS, MAX_PHOTOS, poVendor, remaining } from './data'
import type { Draft, Receipt, WaitingItem } from './data'
import ReceiptForm from './ReceiptForm'
import { listWaiting } from './store'
import { btn, card, Empty, LoadState, NoAccess, PageHead, Pager, panel, SearchBox, td, th, Unavailable, useIsSmall, useIsWide } from './ui'

function Progress({ item }: { item: WaitingItem }) {
  return (
    <div className="min-w-24">
      <div className="whitespace-nowrap text-sm tabular-nums"><b>{formatQty(item.received)}</b> / {formatQty(item.qty)} {item.unit}</div>
      <div aria-hidden="true" className="mt-1.5 h-1 rounded-full bg-slate-200">
        <div className="h-1 rounded-full bg-blue-600" style={{ width: `${(item.received / item.qty) * 100}%` }} />
      </div>
    </div>
  )
}

// Items waiting to be received, and the form that records a delivery.
// A computer shows them side by side. Smaller screens show the items first, and then the form on the whole screen;
// phones and tablets also show cards instead of a table.
export default function ReceivePage() {
  const { can } = useAuth()
  const isSmall = useIsSmall()
  const isWide = useIsWide()
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [formOpen, setFormOpen] = useState(false) // not used on a wide screen
  const [saved, setSaved] = useState<Receipt>()
  const allowed = can('goods_received:view')
  const canCreate = can('goods_received:create')
  const { lines } = draft
  const selected = lines.map((l) => l.item.prdId)
  const { data, error, reload } = useLive(allowed ? JSON.stringify([q, page, selected]) : null, () => listWaiting({ q, page, selected }))
  const onSearch = useCallback((text: string) => {
    setQ(text)
    setPage(1)
  }, [])

  // The previews are freed when the page closes.
  const photos = useRef(draft.photos)
  useEffect(() => {
    photos.current = draft.photos
  })
  useEffect(() => () => photos.current.forEach((p) => URL.revokeObjectURL(p.url)), [])

  if (!allowed) return <NoAccess />

  const change = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }))
  const fromPo = poVendor(lines)
  // One GRC is one delivery from one vendor.
  const blocked = (i: WaitingItem) =>
    i.poId && fromPo && i.vendorId !== fromPo.vendorId ? `Different vendor: this GRC is for ${fromPo.vendorName}` : lines.length >= MAX_ITEMS ? `A GRC can have at most ${MAX_ITEMS} items` : ''
  const isChosen = (i: WaitingItem) => selected.includes(i.prdId)
  const remove = (prdId: string) => {
    change({ lines: lines.filter((l) => l.item.prdId !== prdId) })
    if (lines.length === 1) setFormOpen(false)
  }
  const toggle = (item: WaitingItem) => {
    setSaved(undefined)
    if (isChosen(item)) remove(item.prdId)
    else change({ lines: [...lines, { item, qty: '', remarks: '' }] })
  }
  const problemOf = (item: WaitingItem) => {
    if (data?.missing.includes(item.prdId)) return 'This item can no longer be received. Remove it.'
    const latest = data?.rows.find((r) => r.prdId === item.prdId)
    return latest && (latest.received !== item.received || latest.decidedAt !== item.decidedAt || latest.vendorId !== item.vendorId) ? 'This item has changed since you chose it. Remove it and add it again.' : ''
  }
  const onSaved = (receipt: Receipt) => {
    draft.photos.forEach((p) => URL.revokeObjectURL(p.url))
    setDraft(emptyDraft())
    setFormOpen(false)
    setSaved(receipt)
    window.scrollTo(0, 0)
    void reload()
  }
  const form = (footer: Parameters<typeof ReceiptForm>[0]['footer']) => (
    <ReceiptForm draft={draft} problemOf={problemOf} onChange={change} onRemove={remove} onSaved={onSaved} onRefused={reload} footer={footer} />
  )

  const list = (
    <>
      <PageHead title="Goods Received" description="Accepted items that are waiting to arrive." />
      {saved && (
        <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">
          {saved.grId} is saved. <Link to={`/goods-received/list/${saved.grId}`} className="font-semibold underline">View it</Link>
        </p>
      )}
      <SearchBox placeholder="Item, PR, PO, requester, or vendor" onSearch={onSearch} />
      {fromPo && <p className="text-xs text-slate-500">This GRC is for {fromPo.vendorName}. Items ordered from other vendors need their own GRC.</p>}
      <LoadState data={data} error={error} />
      {data?.total === 0 && <Empty>{q ? 'No matching items.' : 'Nothing is waiting to be received.'}</Empty>}
    </>
  )

  const formScreen = lines.length > 0 && !isWide && (
    formOpen ? (
      <div className="fixed inset-0 z-50 flex flex-col bg-slate-50">
        <div className="flex items-center gap-2 border-b border-slate-200 px-2 py-2">
          <button type="button" onClick={() => setFormOpen(false)} aria-label="Back to the items" className="h-11 w-11 rounded-lg text-lg hover:bg-slate-100">←</button>
          <h2 className="font-semibold">New GRC</h2>
        </div>
        <div className="mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col">
          {form((save) => <div className="border-t border-slate-200 bg-white p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">{save}</div>)}
        </div>
      </div>
    ) : (
      <div className="sticky bottom-3 z-10 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
        <button type="button" onClick={() => setFormOpen(true)} className={`${btn.primary} w-full`}>Continue with {lines.length} {lines.length === 1 ? 'item' : 'items'}</button>
      </div>
    )
  )

  if (isSmall)
    return (
      <div className="space-y-3">
        {list}
        {data && data.total > 0 && (
          <ul className="grid items-start gap-2.5 md:grid-cols-2">
            {data.rows.map((i) => {
              const reason = isChosen(i) ? '' : blocked(i)
              return (
                <li key={i.prdId} className={`${card} space-y-3 ${isChosen(i) ? '!border-blue-600' : ''}`}>
                  <div>
                    <p className="break-words font-semibold">{i.name}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{i.prNo} · {i.requester}</p>
                    <p className="text-xs text-slate-500">{i.poId ? `${i.poId} · ${i.vendorName}` : 'No PO yet'}</p>
                  </div>
                  {i.unavailable && <Unavailable reason={i.unavailable} />}
                  <div className="flex items-end justify-between gap-3">
                    <Progress item={i} />
                    {canCreate && (
                      <button type="button" disabled={!!reason} aria-pressed={isChosen(i)} onClick={() => toggle(i)} className={isChosen(i) ? btn.plain : btn.primary}>
                        {isChosen(i) ? 'Remove' : 'Receive'}
                      </button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
        {data && <Pager page={page} total={data.total} onPage={setPage} />}

        {formScreen}
      </div>
    )

  return (
    <div className={`grid items-start gap-5 ${canCreate && isWide ? 'grid-cols-[minmax(0,1fr)_360px] 2xl:grid-cols-[minmax(0,1fr)_420px]' : ''}`}>
      <div className="min-w-0 space-y-3">
        {list}
        {data && data.total > 0 && (
          <div className={`${panel} overflow-x-auto`}>
            <table className="w-full text-sm">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className={th}>Item</th>
                  <th className={th}>Request</th>
                  <th className={th}>PO and vendor</th>
                  <th className={th}>Received</th>
                  <th className={`${th} hidden !text-right 2xl:table-cell`}>Remaining</th>
                  {canCreate && <th className={th}><span className="sr-only">Action</span></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.rows.map((i) => {
                  const reason = isChosen(i) ? '' : blocked(i)
                  return (
                    <tr key={i.prdId} className={isChosen(i) ? 'bg-blue-50' : ''}>
                      <td className={`${td} min-w-36`}>
                        <span className="break-words font-semibold">{i.name}</span>
                        {i.unavailable && <div className="mt-1"><Unavailable reason={i.unavailable} /></div>}
                      </td>
                      <td className={td}><span className="whitespace-nowrap">{i.prNo}</span><div className="text-xs text-slate-500">{i.requester}</div></td>
                      <td className={td}>{i.poId ? <><span className="whitespace-nowrap">{i.poId}</span><div className="text-xs text-slate-500">{i.vendorName}</div></> : <span className="text-slate-500">No PO yet</span>}</td>
                      <td className={td}><Progress item={i} /></td>
                      <td className={`${td} hidden whitespace-nowrap text-right font-semibold tabular-nums 2xl:table-cell`}>{formatQty(remaining(i))} {i.unit}</td>
                      {canCreate && (
                        <td className={`${td} text-right`}>
                          <button type="button" disabled={!!reason} title={reason || undefined} aria-pressed={isChosen(i)} aria-label={`${isChosen(i) ? 'Remove' : 'Receive'} ${i.name}`} onClick={() => toggle(i)} className={btn.small}>
                            {isChosen(i) ? 'Remove' : 'Receive'}
                          </button>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pager page={page} total={data.total} onPage={setPage} />}
        {formScreen}
      </div>

      {canCreate && isWide && (
        <section aria-label="New GRC" className={`${panel} sticky top-20 flex max-h-[calc(100dvh-104px)] flex-col overflow-hidden`}>
          <h2 className="border-b border-slate-200 px-4 py-3 font-semibold">New GRC</h2>
          {lines.length ? (
            form((save) => <div className="border-t border-slate-200 p-4">{save}</div>)
          ) : (
            <p className="px-4 py-10 text-center text-sm text-slate-500">Choose the items that arrived. One GRC is one delivery from one vendor, with up to {MAX_PHOTOS} photos of the delivery note.</p>
          )}
        </section>
      )}
    </div>
  )
}
