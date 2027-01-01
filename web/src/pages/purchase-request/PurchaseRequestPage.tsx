import { useEffect, useState, useSyncExternalStore } from 'react'
import { api } from '../../api'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../../auth'
import { fromApi, newItem, toApi } from './data'
import type { ApiRequest, Decision, Draft, PurchaseRequest, TabKey } from './data'
import RequestDetail from './RequestDetail'
import RequestForm from './RequestForm'
import RequestList from './RequestList'
import { btn, card } from './ui'

type View = { name: 'list' } | { name: 'create' } | { name: 'detail' | 'edit'; no: string }

const today = () => new Date().toLocaleDateString('sv-SE') // YYYY-MM-DD waktu lokal

// Same as Tailwind's lg breakpoint. Tablets show the detail as a full page, like phones.
const desktop = window.matchMedia('(min-width: 64rem)')
const watchDesktop = (notify: () => void) => {
  desktop.addEventListener('change', notify)
  return () => desktop.removeEventListener('change', notify)
}

// admin: halaman /purchase-request-list (semua request). Tanpa admin: /purchase-request (milik sendiri).
export default function PurchaseRequestPage({ admin = false }: { admin?: boolean }) {
  const { can } = useAuth()
  const isDesktop = useSyncExternalStore(watchDesktop, () => desktop.matches)
  const [requests, setRequests] = useState<PurchaseRequest[]>()
  const [error, setError] = useState('')
  const [tab, setTab] = useState<TabKey>(admin ? 'review' : 'all')
  const [view, setView] = useState<View>({ name: 'list' })

  const load = () => {
    setError('')
    api<ApiRequest[]>(admin ? '/purchase-requests' : '/purchase-requests/mine')
      .then((rows) => setRequests(rows.map(fromApi)))
      .catch((e: Error) => setError(e.message))
  }
  useEffect(load, [])

  const go = (next: View) => {
    setView(next)
    window.scrollTo(0, 0)
  }

  // Pengaman sebenarnya ada di API.
  if (admin && !can('purchase_request:approve')) return <Navigate to="/purchase-request" replace />

  if (error)
    return (
      <div className={`${card} space-y-3 text-sm`}>
        <p role="alert" className="text-red-700">{error}</p>
        <button type="button" onClick={load} className={btn.plain}>Try again</button>
      </div>
    )
  if (!requests) return <p className="text-sm text-slate-500">Loading...</p>

  // Kesalahan simpan ditangani form, supaya isian tidak hilang.
  const save = async (draft: Draft, current?: PurchaseRequest) => {
    const saved = fromApi(
      await api<ApiRequest>(`/purchase-requests${current ? `/${current.prId}` : ''}`, {
        method: current ? 'PATCH' : 'POST',
        body: toApi(draft),
      }),
    )
    setRequests((rows = []) => (current ? rows.map((r) => (r.prId === saved.prId ? saved : r)) : [saved, ...rows]))
    go({ name: 'detail', no: saved.no })
  }

  // Errors are shown next to the item, see ItemActions.
  const decide = async (itemId: string, decision: Decision) => {
    const saved = fromApi(
      await api<ApiRequest>(`/purchase-requests/items/${itemId}/${decision.action}`, {
        method: 'POST',
        body: decision.action === 'reject' ? { reason: decision.reason } : {},
      }),
    )
    setRequests((rows) => rows?.map((r) => (r.prId === saved.prId ? saved : r)))
  }

  if (view.name === 'create')
    return (
      <RequestForm
        title="New Purchase Request"
        initial={{ date: today(), purpose: '', remarks: '', items: [newItem()] }}
        onSave={(draft) => save(draft)}
        onCancel={() => go({ name: 'list' })}
      />
    )

  const current = view.name === 'list' ? undefined : requests.find((r) => r.no === view.no)

  if (view.name === 'edit' && current)
    return (
      <RequestForm
        title={`Edit ${current.no}`}
        initial={current}
        onSave={(draft) => save(draft, current)}
        onCancel={() => go({ name: 'detail', no: current.no })}
      />
    )

  const detail = (r: PurchaseRequest, embedded = false) => (
    <RequestDetail key={r.no} request={r} embedded={embedded} onBack={() => go({ name: 'list' })} onEdit={() => go({ name: 'edit', no: r.no })} onDecide={admin ? decide : undefined} />
  )

  // Handphone: detail satu halaman penuh. Desktop: detail di panel kanan daftar.
  if (current && !isDesktop) return detail(current)

  return (
    <RequestList
      requests={requests}
      isAdmin={admin}
      tab={tab}
      onTab={setTab}
      selected={current?.no}
      renderDetail={isDesktop ? (r) => detail(r, true) : undefined}
      onOpen={(no) => (isDesktop ? setView({ name: 'detail', no }) : go({ name: 'detail', no }))}
      onCreate={() => go({ name: 'create' })}
    />
  )
}
