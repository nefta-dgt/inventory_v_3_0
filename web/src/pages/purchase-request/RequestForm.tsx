import { useState } from 'react'
import type { FormEvent } from 'react'
import { newItem } from './data'
import type { Draft, FormOptions, ItemDraft } from './data'
import ItemFields, { validItem } from './ItemFields'
import { actions, border, btn, card, input } from './ui'

interface Props {
  title: string
  initial: Draft
  options: FormOptions
  onSave: (draft: Draft) => Promise<void>
  onCancel: () => void
}

// One row per item needs 52rem. The card is measured, not the screen, because the sidebar also takes space.
const columns = '@min-[52rem]:grid-cols-[minmax(6rem,1fr)_minmax(7rem,1.5fr)_4.5rem_4.5rem_minmax(7rem,1fr)_minmax(9.5rem,1fr)_minmax(7rem,1fr)_2.5rem]'

export default function RequestForm({ title, initial, options, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState(initial)
  const [tried, setTried] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const setItem = (id: string, patch: Partial<ItemDraft>) =>
    setDraft((d) => ({ ...d, items: d.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }))
  const removeItem = (id: string) => setDraft((d) => ({ ...d, items: d.items.filter((i) => i.id !== id) }))

  const noPurpose = !draft.purpose.trim()
  const valid = !noPurpose && draft.items.every((i) => validItem(i, options))

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!valid) return setTried(true)
    if (saving) return
    setSaving(true)
    setError('')
    onSave(draft).catch((err: Error) => {
      setError(err.message)
      setSaving(false)
    })
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4 pb-20 md:pb-0">
      <button type="button" onClick={onCancel} className={btn.plain}>← Back</button>
      <h1 className="text-xl font-semibold">{title}</h1>

      <div className={card}>
        <label className="text-xs font-semibold text-slate-500">
          Purchase Purpose *
          <input
            placeholder="What the items are for"
            maxLength={2000}
            value={draft.purpose}
            aria-invalid={tried && noPurpose}
            onChange={(e) => setDraft({ ...draft, purpose: e.target.value })}
            className={`${input} ${border(tried && noPurpose)} mt-1 font-normal text-slate-900`}
          />
        </label>
      </div>

      <div className={`${card} @container`}>
        <div className="mb-3 flex justify-between text-sm">
          <b>Items ({draft.items.length})</b>
          <span className="text-slate-500">SKU is optional</span>
        </div>
        <div aria-hidden="true" className={`mb-1 hidden gap-2 text-xs font-semibold text-slate-500 @min-[52rem]:grid ${columns}`}>
          <span>SKU</span><span>Item Name *</span><span>Unit *</span><span>Qty *</span><span>PIC *</span><span>Department *</span><span>Object *</span>
        </div>

        {draft.items.map((item, n) => (
          <div key={item.id} className={`mb-3 grid grid-cols-2 gap-2 rounded-xl border border-slate-200 p-3 @min-[52rem]:mb-2 @min-[52rem]:border-0 @min-[52rem]:p-0 ${columns}`}>
            <div className="col-span-2 flex items-center justify-between text-sm font-semibold @min-[52rem]:hidden">
              Item {n + 1}
              {draft.items.length > 1 && (
                <button type="button" onClick={() => removeItem(item.id)} className={btn.danger}>Remove</button>
              )}
            </div>
            <ItemFields row options={options} item={item} index={n} tried={tried} onChange={(patch) => setItem(item.id, patch)} />
            <button
              type="button"
              aria-label={`Remove line ${n + 1}`}
              disabled={draft.items.length === 1}
              onClick={() => removeItem(item.id)}
              className="hidden rounded-lg border border-red-200 text-red-700 hover:bg-red-50 disabled:opacity-30 @min-[52rem]:block"
            >
              ✕
            </button>
          </div>
        ))}

        <button
          type="button"
          onClick={() => setDraft((d) => ({ ...d, items: [...d.items, newItem()] }))}
          className={`${btn.plain} w-full border-dashed`}
        >
          + Add item
        </button>
      </div>

      {tried && !valid && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">Complete or correct the highlighted fields.</p>
      )}

      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className={actions}>
        <button type="button" onClick={onCancel} className={btn.plain}>Cancel</button>
        <button type="submit" disabled={saving} className={btn.primary}>{saving ? 'Saving...' : 'Save Request'}</button>
      </div>
    </form>
  )
}
