import { useEffect, useState, useSyncExternalStore } from 'react'
import { api } from '../../api'
import { useAuth } from '../../auth'
import { fromApi, newItem, toApi } from './data'
import type { ApiRequest, Draft, PurchaseRequest } from './data'
import RequestDetail from './RequestDetail'
import RequestForm from './RequestForm'
import RequestList from './RequestList'
import { btn, card } from './ui'

type View = { name: 'list' } | { name: 'create' } | { name: 'detail' | 'edit'; no: string }

const today = () => new Date().toLocaleDateString('sv-SE') // YYYY-MM-DD waktu lokal

// Sama dengan breakpoint md Tailwind
const desktop = window.matchMedia('(min-width: 48rem)')
const watchDesktop = (notify: () => void) => {
  desktop.addEventListener('change', notify)
  return () => desktop.removeEventListener('change', notify)
}

export default function PurchaseRequestPage() {
  const { can } = useAuth()
  // Admin requester = pemegang izin approve. Pengaman sebenarnya ada di API.
  const isAdmin = can('purchase_request:approve')
  const isDesktop = useSyncExternalStore(watchDesktop, () => desktop.matches)
  const [requests, setRequests] = useState<PurchaseRequest[]>()
  const [error, setError] = useState('')
  const [view, setView] = useState<View>({ name: 'list' })

  const load = () => {
    setError('')
    api<ApiRequest[]>('/purchasing/purchase-requests')
      .then((rows) => setRequests(rows.map(fromApi)))
      .catch((e: Error) => setError(e.message))
  }
  useEffect(load, [])

  const go = (next: View) => {
    setView(next)
    window.scrollTo(0, 0)
  }

  if (error)
    return (
      <div className={`${card} space-y-3 text-sm`}>
        <p role="alert" className="text-red-700">{error}</p>
        <button type="button" onClick={load} className={btn.plain}>Coba lagi</button>
      </div>
    )
  if (!requests) return <p className="text-sm text-slate-500">Memuat...</p>

  // Kesalahan simpan ditangani form, supaya isian tidak hilang.
  const save = async (draft: Draft, current?: PurchaseRequest) => {
    const saved = fromApi(
      await api<ApiRequest>(`/purchasing/purchase-requests${current ? `/${current.prId}` : ''}`, {
        method: current ? 'PATCH' : 'POST',
        body: toApi(draft),
      }),
    )
    setRequests(current ? requests.map((r) => (r.prId === saved.prId ? saved : r)) : [saved, ...requests])
    go({ name: 'detail', no: saved.no })
  }

  if (view.name === 'create')
    return (
      <RequestForm
        title="Buat Purchase Request"
        initial={{ date: today(), purpose: '', remarks: '', items: [newItem()] }}
        onSave={(draft) => save(draft)}
        onCancel={() => go({ name: 'list' })}
      />
    )

  const current = view.name === 'list' ? undefined : requests.find((r) => r.no === view.no)

  if (view.name === 'edit' && current)
    return (
      <RequestForm
        title={`Ubah ${current.no}`}
        initial={current}
        onSave={(draft) => save(draft, current)}
        onCancel={() => go({ name: 'detail', no: current.no })}
      />
    )

  const detail = (r: PurchaseRequest, embedded = false) => (
    <RequestDetail key={r.no} request={r} embedded={embedded} onBack={() => go({ name: 'list' })} onEdit={() => go({ name: 'edit', no: r.no })} />
  )

  // Handphone: detail satu halaman penuh. Desktop: detail di panel kanan daftar.
  if (current && !isDesktop) return detail(current)

  return (
    <RequestList
      requests={requests}
      isAdmin={isAdmin}
      selected={current?.no}
      renderDetail={isDesktop ? (r) => detail(r, true) : undefined}
      onOpen={(no) => (isDesktop ? setView({ name: 'detail', no }) : go({ name: 'detail', no }))}
      onCreate={() => go({ name: 'create' })}
    />
  )
}
