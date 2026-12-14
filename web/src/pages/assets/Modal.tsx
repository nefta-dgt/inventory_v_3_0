import type { FormEvent, ReactNode } from 'react'
import { createPortal } from 'react-dom'

// Modal form sederhana untuk halaman section Assets.
// Dirender lewat portal ke document.body: halaman yang memakainya (mis. form Initial Balance)
// sudah berada di dalam <form> sendiri, dan <form> tidak boleh bersarang di dalam <form>.
export default function Modal({
  title,
  onClose,
  onSubmit,
  children,
}: {
  title: string
  onClose: () => void
  onSubmit: (e: FormEvent) => void
  children: ReactNode
}) {
  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4" onClick={onClose}>
      <form
        onSubmit={onSubmit}
        onClick={(e) => e.stopPropagation()}
        className="max-h-full w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl bg-white p-5 shadow-xl"
      >
        <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
        {children}
        <div className="flex justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Batal
          </button>
          <button type="submit" className="rounded-lg bg-amber-500 px-5 py-2 text-sm font-semibold text-white hover:bg-amber-600">
            Simpan
          </button>
        </div>
      </form>
    </div>,
    document.body,
  )
}
