import { useEffect, useState } from 'react'
import { Actions } from '../purchase-request/Actions'
import { useLive } from '../purchase-request/requests'
import { formatDate, formatQty } from './data'
import type { RequestGroup, RequestItem } from './data'
import { listRequestItems, setUnavailable } from './store'
import { btn, card, columnHead, LoadState, Pager, Pill, SearchBox } from './ui'

interface Props {
  selected: string[] // items already in the form
  onAdd?: (group: RequestGroup, items: RequestItem[]) => void // without it, the list is read-only
  onMissing: (prdIds: string[]) => void // items in the form that can no longer be ordered
}

// Left side of the split view: accepted requests and their items that still need a PO
export default function RequestPanel({ selected, onAdd, onMissing }: Props) {
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [closed, setClosed] = useState<Set<string>>(new Set()) // collapsed requests
  const { data, error, reload } = useLive(JSON.stringify([q, page]), () => listRequestItems({ q, page, selected }))

  const missing = data?.missing.join() ?? ''
  useEffect(() => onMissing(missing ? missing.split(',') : []), [missing, onMissing])

  const toggle = (prId: string) =>
    setClosed((old) => {
      const next = new Set(old)
      if (!next.delete(prId)) next.add(prId)
      return next
    })
  const mark = async (prdId: string, reason: string | null) => {
    await setUnavailable(prdId, reason)
    await reload()
  }

  return (
    <section aria-label="Purchase requests" className={`${card} flex min-h-0 flex-col overflow-hidden !p-0`}>
      <div className={columnHead}>
        <span>Requests on purchasing</span>
        <span>{data?.total ?? ''}</span>
      </div>
      <div className="border-b border-slate-200 p-3">
        <SearchBox placeholder="PR number, item, requester, or object" onSearch={(text) => { setQ(text); setPage(1) }} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {(!data || error) && <div className="p-3"><LoadState data={data} error={error} /></div>}
        {data?.total === 0 && <p className="px-4 py-10 text-center text-sm text-slate-500">{q ? 'No matching requests.' : 'No items are waiting for a PO.'}</p>}
        <ul className="divide-y divide-slate-200">
          {data?.rows.map((g) => {
            const open = !closed.has(g.prId)
            const free = g.items.filter((i) => !i.unavailable && !selected.includes(i.prdId))
            return (
              <li key={g.prId}>
                <div className="flex items-center gap-2 bg-slate-50/70 px-3 py-2.5">
                  <button type="button" aria-expanded={open} onClick={() => toggle(g.prId)} className="flex min-w-0 flex-1 items-start gap-2 text-left text-sm">
                    <span aria-hidden className={`mt-0.5 text-xs text-slate-400 ${open ? 'rotate-90' : ''}`}>▶</span>
                    <span className="min-w-0">
                      <b>{g.prNo}</b> <span className="text-slate-500">· {g.requester}</span>
                      <span className="block truncate text-xs text-slate-500">{g.purpose}</span>
                    </span>
                  </button>
                  {onAdd && (
                    <button type="button" disabled={!free.length} onClick={() => onAdd(g, free)} aria-label={`Add all items of ${g.prNo}`} className={btn.small}>+ All</button>
                  )}
                </div>
                {open && (
                  <ul className="divide-y divide-slate-100">
                    {g.items.map((i) => <Item key={i.prdId} item={i} added={selected.includes(i.prdId)} onAdd={onAdd && (() => onAdd(g, [i]))} onMark={onAdd && ((reason) => mark(i.prdId, reason))} />)}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
      </div>
      {data && <div className="empty:hidden border-t border-slate-200 p-3"><Pager page={page} total={data.total} onPage={setPage} /></div>}
    </section>
  )
}

interface ItemProps {
  item: RequestItem
  added: boolean
  onAdd?: () => void
  onMark?: (reason: string | null) => Promise<void>
}

function Item({ item: i, added, onAdd, onMark }: ItemProps) {
  return (
    <li className="space-y-2 py-3 pl-8 pr-3 text-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 break-words">
          <b>{i.name}</b> <span className="whitespace-nowrap">{formatQty(i.qty)} {i.unit}</span>
          <div className="text-xs text-slate-500">{i.object} · PIC: {i.pic}{i.sku && ` · ${i.sku}`}</div>
        </div>
        {onAdd && (added ? (
          <span className="shrink-0 py-1 text-xs font-semibold text-blue-700">✓ Added</span>
        ) : (
          <button
            type="button"
            disabled={!!i.unavailable}
            onClick={onAdd}
            aria-label={`Add ${i.name} to the PO`}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-blue-600 text-lg leading-none text-blue-600 hover:bg-blue-50 disabled:border-slate-300 disabled:text-slate-300"
          >
            +
          </button>
        ))}
      </div>
      {i.cancellations.map((c) => (
        <p key={c.poId} className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">{c.poId} cancelled: {c.reason} ({formatDate(c.at)})</p>
      ))}
      {i.unavailable && (
        <p className="text-xs text-slate-600"><Pill color="red">Unavailable</Pill> {i.unavailable.reason} ({i.unavailable.by}, {formatDate(i.unavailable.at)})</p>
      )}
      {onMark && !added && (
        <div className="[&_button]:!px-3 [&_button]:!py-1.5 [&_button]:!text-xs">
          <Actions
            key={String(!!i.unavailable)}
            actions={[
              i.unavailable
                ? { key: 'clear', button: 'Mark as available', style: 'plain', message: 'The item can be ordered again.', confirm: 'Mark as available', run: () => onMark(null) }
                : { key: 'mark', button: 'Mark unavailable', style: 'plain', message: 'The PR Admin will see this and can close the item.', field: { label: 'Reason', max: 2000 }, confirm: 'Mark as unavailable', run: (reason) => onMark(reason) },
            ]}
          />
        </div>
      )}
    </li>
  )
}
