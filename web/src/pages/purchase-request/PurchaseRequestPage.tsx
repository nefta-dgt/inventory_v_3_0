import { useEffect, useState, useSyncExternalStore } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../auth'
import { newItem } from './data'
import type { Draft, PurchaseRequest, TabKey } from './data'
import RequestDetail from './RequestDetail'
import RequestForm from './RequestForm'
import RequestList from './RequestList'
import { OptionsNotice } from './ItemFields'
import { createRequest, getRequest, useFormOptions, useLive } from './requests'
import { btn, card } from './ui'

// Same as Tailwind's lg breakpoint. Tablets show the detail as a full page, like phones.
const desktop = window.matchMedia('(min-width: 64rem)')
const watchDesktop = (notify: () => void) => {
  desktop.addEventListener('change', notify)
  return () => desktop.removeEventListener('change', notify)
}

// admin: /purchase-request-list (all requests). Without admin: /purchase-request (own requests).
// An open request has its own address: <base>/:prId
export default function PurchaseRequestPage({ admin = false }: { admin?: boolean }) {
  const { can } = useAuth()
  const navigate = useNavigate()
  const { prId } = useParams()
  const isDesktop = useSyncExternalStore(watchDesktop, () => desktop.matches)
  // Desktop shows the first request until another is chosen. It is pinned, so a new request that arrives
  // at the top of the list never replaces the one being read or decided.
  const [pinned, setPinned] = useState<string>()
  const openId = prId ?? (isDesktop ? pinned : undefined)
  const opened = useLive(openId ?? null, () => getRequest(openId!))
  const [changed, setChanged] = useState<PurchaseRequest>() // the result of the last action
  const [refresh, setRefresh] = useState(0)
  // A direct link must show its request, whatever its status.
  const [tab, setTab] = useState<TabKey>(admin && !prId ? 'review' : 'all')

  useEffect(() => {
    if (!isDesktop) window.scrollTo(0, 0)
  }, [prId, isDesktop])

  // The real protection is in the API.
  const canView = can('purchase_request:view')
  const canViewAll = can('purchase_request:view_all')
  if (admin && !canViewAll) return <Navigate to="/purchase-request" replace />
  if (!admin && !canView)
    return canViewAll ? <Navigate to="/purchase-request-list" replace /> : <p className={`${card} text-sm`}>You do not have access to Purchase Request.</p>

  const base = admin ? '/purchase-request-list' : '/purchase-request'
  const toList = () => navigate(base)
  // The newest version wins, so an answer that was still on its way cannot undo an action on screen.
  const current = [opened.data, changed]
    .filter((r) => r && r.prId === openId)
    .sort((a, b) => Number(b!.version) - Number(a!.version))[0]
  const missing = prId && (opened.error?.status === 404 || (current && !admin && !current.isOwner))

  if (missing)
    return (
      <div className={`${card} space-y-3 text-sm`}>
        <p role="alert">Request not found.</p>
        <button type="button" onClick={toList} className={btn.plain}>Back to the list</button>
      </div>
    )

  const onChange = (r: PurchaseRequest) => {
    setChanged(r)
    setRefresh((n) => n + 1)
  }

  const detail = (r: PurchaseRequest, embedded = false) => (
    <RequestDetail key={r.prId} request={r} admin={admin} embedded={embedded} onBack={toList} onChange={onChange} />
  )

  return (
    <>
      {prId && opened.error && (
        <p role="alert" className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {opened.error.message}.{current && ' Showing the last loaded data.'}
        </p>
      )}
      {/* Phone: the detail is a full page. Desktop: the detail is the panel beside the list. */}
      {prId && !isDesktop ? (
        current ? detail(current) : !opened.error && <p className="text-sm text-slate-500">Loading...</p>
      ) : (
        <RequestList
          isAdmin={admin}
          tab={tab}
          onTab={setTab}
          selectedId={openId}
          onPin={setPinned}
          selected={current}
          refresh={refresh}
          onClearSelected={() => {
            setPinned(undefined)
            if (prId) toList()
          }}
          renderDetail={isDesktop ? (r) => detail(r, true) : undefined}
          onOpen={(id) => {
            setPinned(undefined)
            navigate(`${base}/${id}`)
          }}
          onCreate={!admin && can('purchase_request:create') ? () => navigate('/purchase-request/new') : undefined}
        />
      )}
    </>
  )
}

// /purchase-request/new
export function NewRequestPage() {
  const { can } = useAuth()
  const navigate = useNavigate()
  const { options, error, retry } = useFormOptions()
  const [initial] = useState<Draft>(() => ({ purpose: '', items: [newItem()] }))

  if (!can('purchase_request:create')) return <Navigate to="/purchase-request" replace />

  if (!options) return <OptionsNotice error={error} retry={retry} />
  return (
    <RequestForm
      title="New Purchase Request"
      initial={initial}
      options={options}
      onSave={async (draft) => {
        const saved = await createRequest(draft)
        navigate(`/purchase-request/${saved.prId}`, { replace: true })
      }}
      onCancel={() => navigate('/purchase-request')}
    />
  )
}
