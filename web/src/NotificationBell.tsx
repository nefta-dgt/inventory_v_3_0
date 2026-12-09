import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from './api'

interface Notification {
  notification_id: string
  title: string
  message: string
  related_po_id: string | null
  is_read: boolean
  created_at: string
}

function timeAgo(iso: string) {
  const diffMs = Date.now() - new Date(iso).getTime()
  const min = Math.floor(diffMs / 60000)
  if (min < 1) return 'baru saja'
  if (min < 60) return `${min} menit lalu`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr} jam lalu`
  return `${Math.floor(hr / 24)} hari lalu`
}

export default function NotificationBell() {
  const navigate = useNavigate()
  const [items, setItems] = useState<Notification[]>([])
  const [open, setOpen] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)

  async function load() {
    try {
      setItems(await api<Notification[]>('/notifications'))
    } catch {
      // Diam-diam gagal; notifikasi tidak kritikal untuk alur utama.
    }
  }

  useEffect(() => {
    load()
    const interval = setInterval(load, 15000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  const unreadCount = items.filter((n) => !n.is_read).length

  async function openItem(n: Notification) {
    setOpen(false)
    if (!n.is_read) {
      setItems((rows) => rows.map((r) => (r.notification_id === n.notification_id ? { ...r, is_read: true } : r)))
      api(`/notifications/${n.notification_id}/read`, { method: 'POST' }).catch(() => undefined)
    }
    if (n.related_po_id) navigate(`/purchasing/purchase-order/${n.related_po_id}`)
  }

  async function markAllRead() {
    setItems((rows) => rows.map((r) => ({ ...r, is_read: true })))
    api('/notifications/read-all', { method: 'POST' }).catch(() => undefined)
  }

  return (
    <div className="relative" ref={boxRef}>
      <button
        type="button"
        aria-label="Notifikasi"
        onClick={() => setOpen((o) => !o)}
        className="relative rounded-lg border border-slate-300 p-2 text-slate-600 hover:bg-slate-100"
      >
        <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 17h5l-1.4-1.4A2 2 0 0118 14.2V11a6 6 0 10-12 0v3.2a2 2 0 01-.6 1.4L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
          />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] font-semibold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-x-3 top-16 z-40 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg sm:absolute sm:inset-x-auto sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80">
          <div className="flex items-center justify-between border-b border-slate-100 px-3.5 py-2.5">
            <span className="text-sm font-semibold text-slate-700">Notifikasi</span>
            {unreadCount > 0 && (
              <button type="button" onClick={markAllRead} className="text-xs font-medium text-indigo-600 hover:underline">
                Tandai semua dibaca
              </button>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto">
            {items.length === 0 && <p className="px-3.5 py-6 text-center text-sm text-slate-400">Belum ada notifikasi.</p>}
            {items.map((n) => (
              <button
                key={n.notification_id}
                type="button"
                onClick={() => openItem(n)}
                className={`block w-full border-b border-slate-50 px-3.5 py-3 text-left hover:bg-slate-50 ${
                  n.is_read ? '' : 'bg-indigo-50/40'
                }`}
              >
                <div className="flex items-start gap-2">
                  {!n.is_read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-indigo-600" />}
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-800">{n.title}</div>
                    <div className="mt-0.5 text-xs text-slate-500">{n.message}</div>
                    <div className="mt-1 text-[11px] text-slate-400">{timeAgo(n.created_at)}</div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
