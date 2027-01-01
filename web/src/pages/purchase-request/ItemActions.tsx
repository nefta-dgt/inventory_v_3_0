import { useState } from 'react'
import type { FormEvent } from 'react'
import type { Decision } from './data'
import { border, btn, input } from './ui'

// Admin decision for one submitted item. Receiving and handover follow in the next backend stages.
export default function ItemActions({ onDecide }: { onDecide: (d: Decision) => Promise<void> }) {
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  // On success the item is no longer submitted, so this component is removed by its parent.
  const send = (decision: Decision) => {
    setSaving(true)
    setError('')
    onDecide(decision).catch((e: Error) => {
      setError(e.message)
      setSaving(false)
    })
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!reason.trim()) return setError('Rejection reason is required.')
    send({ action: 'reject', reason: reason.trim() })
  }

  const alert = error && <p role="alert" className="text-red-700">{error}</p>

  if (rejecting)
    return (
      <form onSubmit={submit} noValidate className="space-y-2 rounded-lg bg-slate-50 p-3">
        <label className="block text-xs font-semibold text-slate-500">
          Rejection reason
          <input
            autoFocus
            value={reason}
            aria-invalid={!!error}
            onChange={(e) => setReason(e.target.value)}
            className={`${input} ${border(!!error)} mt-1 font-normal text-slate-900`}
          />
        </label>
        {alert}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => {
              setRejecting(false)
              setError('')
            }}
            className={btn.plain}
          >
            Cancel
          </button>
          <button type="submit" disabled={saving} className={btn.primary}>{saving ? 'Saving...' : 'Reject item'}</button>
        </div>
      </form>
    )

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={saving} onClick={() => send({ action: 'forward' })} className={btn.primary}>
          {saving ? 'Saving...' : 'Forward to Purchasing'}
        </button>
        <button type="button" disabled={saving} onClick={() => setRejecting(true)} className={btn.danger}>Reject</button>
      </div>
      {alert}
    </div>
  )
}
