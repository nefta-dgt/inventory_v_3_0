import { useCallback, useEffect, useRef, useState } from 'react'
import { api, ApiError } from '../../api'
import type { Draft, FormOptions, ItemDraft, ItemStatus, PurchaseRequest, TabKey } from './data'

// Everything the pages need from /api/purchase-requests.

interface ApiRequest {
  pr_id: string
  pr_no: string
  requester: string
  is_owner: boolean
  created_at: string
  purchase_purpose: string
  version: string
  items: {
    prd_id: string
    sku_id: string | null
    item_name: string
    qty: number
    unit: string
    pic: string
    department: string
    object: string
    status: ItemStatus
    decided_by: string | null
    decided_at: string | null
    purchase_by: string | null
    reject_reason: string | null
    closed_by: string | null
    closed_at: string | null
    close_reason: string | null
    po_id: string | null
    po_cancellations: { po_id: string; reason: string; cancelled_at: string }[]
    unavailable: { reason: string; created_at: string } | null
  }[]
}

const fromApi = (r: ApiRequest): PurchaseRequest => ({
  prId: r.pr_id,
  no: r.pr_no,
  requester: r.requester,
  isOwner: r.is_owner,
  createdAt: r.created_at,
  purpose: r.purchase_purpose,
  version: r.version,
  items: r.items.map((i) => ({
    id: i.prd_id,
    sku: i.sku_id ?? '',
    name: i.item_name,
    unit: i.unit,
    qty: String(i.qty),
    pic: i.pic,
    department: i.department,
    object: i.object,
    status: i.status,
    decidedBy: i.decided_by ?? '',
    decidedAt: i.decided_at ?? '',
    purchaseBy: i.purchase_by ?? '',
    rejectReason: i.reject_reason ?? '',
    closedBy: i.closed_by ?? '',
    closedAt: i.closed_at ?? '',
    closeReason: i.close_reason ?? '',
    poId: i.po_id ?? '',
    cancellations: i.po_cancellations.map((c) => ({ poId: c.po_id, reason: c.reason, at: c.cancelled_at })),
    unavailable: i.unavailable ? { reason: i.unavailable.reason, at: i.unavailable.created_at } : null,
  })),
})

const toApi = (i: ItemDraft) => ({
  sku_id: i.sku.trim() || null,
  item_name: i.name,
  qty: Number(i.qty),
  unit: i.unit,
  pic: i.pic,
  department: i.department,
  object: i.object,
})

const BASE = '/purchase-requests'
const send = async (method: string, path: string, body?: unknown) => fromApi(await api<ApiRequest>(`${BASE}${path}`, { method, body }))

// Every action returns the whole updated request.
export const getRequest = (prId: string) => send('GET', `/${encodeURIComponent(prId)}`)
export const createRequest = (d: Draft) => send('POST', '', { purchase_purpose: d.purpose, items: d.items.map(toApi) })
export const setPurpose = (prId: string, purpose: string) => send('PATCH', `/${prId}`, { purchase_purpose: purpose })
export const addItem = (prId: string, item: ItemDraft) => send('POST', `/${prId}/items`, toApi(item))
export const editItem = (item: ItemDraft) => send('PATCH', `/items/${item.id}`, toApi(item))
export const cancelItem = (id: string) => send('POST', `/items/${id}/cancel`)
export const returnItem = (id: string) => send('POST', `/items/${id}/return`)
export const closeItem = (id: string, reason: string) => send('POST', `/items/${id}/close`, { reason })
// version: the version the PR Admin is looking at. The API refuses the decision if the request has changed since.
export const acceptItems = ({ prId, version }: PurchaseRequest, ids: string[], purchaseBy: string) =>
  send('POST', `/${prId}/accept`, { prd_ids: ids, version, purchase_by: purchaseBy })
export const declineItems = ({ prId, version }: PurchaseRequest, ids: string[], reason: string) =>
  send('POST', `/${prId}/decline`, { prd_ids: ids, version, reason })

export const EMPTY_FILTERS = { q: '', status: '', no: '', pic: '', sku: '', requester: '', from: '', to: '' }
export type Filters = typeof EMPTY_FILTERS
export const PAGE_SIZE = 25

interface ListResult {
  requests: PurchaseRequest[]
  total: number // matching the filters
  counts: Record<TabKey, number> // per tab, without filters
  requesters?: string[]
}

export async function listRequests(admin: boolean, tab: TabKey, filters: Filters, page: number): Promise<ListResult> {
  const query = new URLSearchParams({ tab, page: String(page), limit: String(PAGE_SIZE) })
  const { from, to, ...text } = filters
  for (const [key, value] of Object.entries(text)) if (value.trim()) query.set(key, value.trim())
  // Whole days in the user's own time zone; the end is the start of the next day.
  if (from) query.set('from', new Date(`${from}T00:00`).toISOString())
  if (to) {
    const end = new Date(`${to}T00:00`)
    end.setDate(end.getDate() + 1)
    query.set('to', end.toISOString())
  }
  const result = await api<Omit<ListResult, 'requests'> & { requests: ApiRequest[] }>(`${BASE}${admin ? '' : '/mine'}?${query}`)
  return { ...result, requests: result.requests.map(fromApi) }
}

const REFRESH_MS = 15_000

// Loads data and keeps it up to date while the page is visible. When a refresh fails, the last data stays.
// key: what is being loaded; data belongs to the previous key until the new data arrives. null = load nothing.
export function useLive<T>(key: string | null, load: () => Promise<T>) {
  const [state, setState] = useState<{ key: string | null; data?: T; error?: ApiError }>({ key: null })
  const loader = useRef(load)
  const latest = useRef(0)
  useEffect(() => {
    loader.current = load
  })

  const reload = useCallback(async () => {
    if (key === null) return
    const turn = ++latest.current
    try {
      const data = await loader.current()
      if (turn === latest.current) setState({ key, data })
    } catch (e) {
      const error = e instanceof ApiError ? e : new ApiError(0, 'Something went wrong')
      if (turn === latest.current) setState((s) => ({ key, data: s.data, error }))
    }
  }, [key])

  useEffect(() => {
    if (key === null) return
    let timer = 0
    let stopped = false
    const run = async () => {
      if (document.visibilityState === 'visible') await reload()
      clearTimeout(timer)
      if (!stopped) timer = window.setTimeout(run, REFRESH_MS)
    }
    const shown = () => void (document.visibilityState === 'visible' && run())
    void run()
    document.addEventListener('visibilitychange', shown)
    return () => {
      stopped = true
      latest.current++ // drop answers that are still on their way
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', shown)
    }
  }, [key, reload])

  return { data: state.data, error: state.key === key ? state.error : undefined, loading: state.key !== key, reload }
}

// Form choices change rarely, so they are kept for five minutes.
let cached: { at: number; options: Promise<FormOptions> } | undefined
function loadOptions() {
  if (!cached || Date.now() - cached.at > 5 * 60_000) {
    const options = api<FormOptions>(`${BASE}/form-options`)
    cached = { at: Date.now(), options }
    options.catch(() => (cached = undefined))
  }
  return cached.options
}

export function useFormOptions() {
  const [options, setOptions] = useState<FormOptions>()
  const [error, setError] = useState('')
  const load = useCallback(() => {
    setError('')
    loadOptions().then(setOptions, (e: Error) => setError(e.message))
  }, [])
  useEffect(load, [load])
  return { options, error, retry: load }
}
