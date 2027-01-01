import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { border, btn, input } from './ui'

export interface Action {
  key: string
  button: string
  style: keyof typeof btn
  message?: string // shown above the confirm button
  field?: { label: string; max: number } // required text, e.g. a reason
  confirm: string
  run: (text: string) => Promise<void>
}

// A row of buttons. Each one first opens a panel to fill in or confirm, so nothing happens with a single click.
// children: extra buttons shown before the actions.
export function Actions({ actions, children }: { actions: Action[]; children?: ReactNode }) {
  const [open, setOpen] = useState('')
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  // The action as it was when the panel opened. If the request changes meanwhile, a decision is then refused
  // by the API instead of being applied to values the user has not reviewed.
  const [opened, setOpened] = useState<Action>()
  const current = actions.find((a) => a.key === open)
  const action = open ? (opened ?? current) : undefined
  useEffect(() => {
    if (open && !opened) setOpened(current)
  }, [open, opened, current])

  const show = (key: string) => {
    setOpen(key)
    setOpened(actions.find((a) => a.key === key))
    setText('')
    setError('')
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!action || saving) return
    if (action.field && !text.trim()) return setError(`${action.field.label} is required.`)
    setSaving(true)
    setError('')
    action
      .run(text.trim())
      .then(() => setOpen(''))
      .catch((err: Error) => {
        setError(err.message)
        setOpened(undefined) // continue with the latest values
      })
      .finally(() => setSaving(false))
  }

  if (!action)
    return (
      <div className="flex flex-wrap gap-2">
        {children}
        {actions.map((a) => (
          <button key={a.key} type="button" onClick={() => show(a.key)} className={btn[a.style]}>{a.button}</button>
        ))}
      </div>
    )

  return (
    <form onSubmit={submit} noValidate className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
      {action.message && <p>{action.message}</p>}
      {action.field && (
        <label className="block text-xs font-semibold text-slate-500">
          {action.field.label} *
          <input
            autoFocus
            value={text}
            maxLength={action.field.max}
            aria-invalid={!!error}
            onChange={(e) => setText(e.target.value)}
            className={`${input} ${border(!!error)} mt-1 font-normal text-slate-900`}
          />
        </label>
      )}
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" disabled={saving} onClick={() => setOpen('')} className={btn.plain}>Back</button>
        <button type="submit" disabled={saving} className={action.style === 'danger' ? btn.danger : btn.primary}>{saving ? 'Saving...' : action.confirm}</button>
      </div>
    </form>
  )
}
