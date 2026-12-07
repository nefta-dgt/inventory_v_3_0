import { useState, useSyncExternalStore } from 'react'
import { api } from '../../api'
import { useAuth } from '../../auth'
import { initialRequests, newItem } from './data'
import type { PurchaseRequest, Status } from './data'
import RequestDetail from './RequestDetail'
import RequestForm from './RequestForm'
import type { Draft } from './RequestForm'
import RequestList from './RequestList'

type View = { name: 'list' } | { name: 'create' } | { name: 'detail' | 'edit'; no: string }

const today = () => new Date().toLocaleDateString('sv-SE') // YYYY-MM-DD waktu lokal

// Sama dengan breakpoint md Tailwind
const desktop = window.matchMedia('(min-width: 48rem)')
const watchDesktop = (notify: () => void) => {
  desktop.addEventListener('change', notify)
  return () => desktop.removeEventListener('change', notify)
}

export default function PurchaseRequestPage() {
  const { user, can } = useAuth()
  // Admin requester = pemegang izin approve. Penyaringan ini hanya tampilan; pengaman nanti di API.
  const isAdmin = can('purchase_request:approve')
  const isDesktop = useSyncExternalStore(watchDesktop, () => desktop.matches)
  const [requests, setRequests] = useState(initialRequests)
  const [view, setView] = useState<View>({ name: 'list' })

  const visible = isAdmin ? requests : requests.filter((r) => r.user === user?.username)
  const decide = (no: string, status: Status, reason?: string) =>
    update(no, { status, reason, decidedBy: user?.username, decidedAt: today() })

  const go = (next: View) => {
    setView(next)
    window.scrollTo(0, 0)
  }
  const update = (no: string, patch: Partial<PurchaseRequest>) =>
    setRequests((list) => list.map((r) => (r.no === no ? { ...r, ...patch } : r)))

  if (view.name === 'create') {
    const save = (draft: Draft) => {
      const prId = Math.max(0, ...requests.map((r) => r.prId)) + 1
      const no = `PR-${prId}`
      setRequests([{ ...draft, prId, no, user: user?.username ?? '', status: 'pending' }, ...requests])
      go({ name: 'detail', no })
    }
    return (
      <RequestForm
        title="Buat Purchase Request"
        initial={{ date: today(), pic: '', warehouse: '', purpose: '', note: '', items: [newItem()] }}
        onSave={save}
        onCancel={() => go({ name: 'list' })}
      />
    )
  }

  const current = view.name === 'list' ? undefined : visible.find((r) => r.no === view.no)

  if (view.name === 'edit' && current) {
    const { no } = current
    return (
      <RequestForm
        title={`Ubah ${no}`}
        initial={current}
        onSave={(draft) => {
          update(no, draft)
          go({ name: 'detail', no })
        }}
        onCancel={() => go({ name: 'detail', no })}
      />
    )
  }

  const detail = (r: PurchaseRequest, embedded = false) => (
    <RequestDetail
      key={r.no}
      request={r}
      embedded={embedded}
      isAdmin={isAdmin}
      isOwner={r.user === user?.username}
      onBack={() => go({ name: 'list' })}
      onEdit={() => go({ name: 'edit', no: r.no })}
      onApprove={() => {
        decide(r.no, 'approved')
        // Belum tersambung ke API PR sungguhan (data contoh, lihat data.ts), jadi
        // notifikasi ke pemegang izin PO dikirim lewat endpoint "simulate-pr".
        api('/notifications/simulate-pr', {
          method: 'POST',
          body: { pr_number: r.no, requested_by: r.pic || r.user },
        }).catch(() => undefined)
      }}
      onDecline={(reason) => decide(r.no, 'declined', reason)}
      onCancelRequest={(reason) => decide(r.no, 'cancelled', reason)}
    />
  )

  // Handphone: detail satu halaman penuh. Desktop: detail di panel kanan daftar.
  if (current && !isDesktop) return detail(current)

  return (
    <RequestList
      requests={visible}
      isAdmin={isAdmin}
      selected={current?.no}
      renderDetail={isDesktop ? (r) => detail(r, true) : undefined}
      onOpen={(no) => (isDesktop ? setView({ name: 'detail', no }) : go({ name: 'detail', no }))}
      onCreate={() => go({ name: 'create' })}
    />
  )
}
