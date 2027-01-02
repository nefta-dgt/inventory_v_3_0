import { useEffect, useId, useRef, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { border, btn as base, card, input, Pill } from '../purchase-order/ui'

// Shared by the Goods Received pages. Same look as Purchasing.
export { card, Empty, ErrorNote, fieldTitle, Info, LoadState, NoAccess, PageHead, Pager, SearchBox, td, th } from '../purchase-order/ui'

const screen = (query: string) => {
  const media = window.matchMedia(query)
  const watch = (notify: () => void) => {
    media.addEventListener('change', notify)
    return () => media.removeEventListener('change', notify)
  }
  return () => useSyncExternalStore(watch, () => media.matches)
}
// Phones and tablets have their own design: cards instead of tables. Below Tailwind's lg, as in Purchase Request.
export const useIsSmall = screen('(max-width: 63.99rem)')
// Wide enough for the item table with the form beside it (Tailwind's xl)
export const useIsWide = screen('(min-width: 80rem)')

const off = 'disabled:cursor-not-allowed disabled:opacity-40'
export const btn = {
  primary: `${base.primary} ${off}`,
  plain: `${base.plain} ${off}`,
  danger: `${base.danger} ${off}`,
  small: `${base.small} ${off}`,
}
export const link = 'font-semibold text-blue-600 hover:underline'
export const field = (bad = false) => `${input} ${border(bad)}`
export const panel = `${card} !p-0`

export const VoidedPill = () => <Pill color="red">Voided</Pill>
export const Unavailable = ({ reason }: { reason: string }) => (
  <div>
    <Pill color="amber">Marked unavailable</Pill>
    <p className="mt-1 text-xs text-slate-500">{reason}</p>
  </div>
)
export const FieldError = ({ children }: { children: ReactNode }) => (children ? <p className="mt-1 text-xs text-red-700">{children}</p> : null)

// A centered dialog. showModal keeps the keyboard focus inside it and returns the focus when it closes.
export function Dialog({ label, onClose, wide, children }: { label: string; onClose: () => void; wide?: boolean; children: ReactNode }) {
  const id = useId()
  const box = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = box.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return (
    <dialog
      ref={box}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      className={`m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-xl bg-white shadow-xl backdrop:bg-slate-900/50 ${wide ? 'max-w-3xl' : 'max-w-md'}`}
    >
      <div className="space-y-4 p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id={id} className="font-semibold">{label}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="h-10 w-10 shrink-0 rounded-lg text-slate-500 hover:bg-slate-100">✕</button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
