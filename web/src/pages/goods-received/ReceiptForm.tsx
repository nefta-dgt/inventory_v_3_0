import { useEffect, useId, useState } from 'react'
import type { ReactNode } from 'react'
import { checkDraft, findVendor, formatQty, hasErrors, poVendor, remaining, today, vendorText } from './data'
import type { Draft, Line, Receipt, Vendor, WaitingItem } from './data'
import { PhotoButtons } from './photos'
import { createReceipt, listVendors } from './store'
import { btn, ErrorNote, FieldError, field, fieldTitle } from './ui'

interface Props {
  draft: Draft
  // Why an item in the form can no longer be saved as it is; empty if nothing changed
  problemOf: (item: WaitingItem) => string
  onChange: (patch: Partial<Draft>) => void
  onRemove: (prdId: string) => void
  onSaved: (receipt: Receipt) => void
  onRefused: () => void // the items may have changed, so the list is loaded again
  // Places the save button: in the panel on a computer, at the bottom of the screen on a phone
  footer: (save: ReactNode) => ReactNode
}

export default function ReceiptForm({ draft, problemOf, onChange: change, onRemove, onSaved, onRefused, footer }: Props) {
  const id = useId()
  const [vendors, setVendors] = useState<Vendor[]>([])
  const [vendorsFailed, setVendorsFailed] = useState(false)
  const [tried, setTried] = useState(false) // errors of empty fields are shown after the first attempt to save
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    listVendors().then(setVendors, () => setVendorsFailed(true))
  }, [])

  const { lines, photos } = draft
  const fromPo = poVendor(lines)
  const errors = checkDraft(draft, vendors)
  const onChange = (patch: Partial<Draft>) => {
    setError('') // it was about the values before this change
    change(patch)
  }
  const setLine = (prdId: string, patch: Partial<Line>) => onChange({ lines: lines.map((l) => (l.item.prdId === prdId ? { ...l, ...patch } : l)) })

  const save = async () => {
    setTried(true)
    setError('')
    if (hasErrors(errors)) return setError('Check the marked fields')
    if (lines.some((l) => problemOf(l.item))) return setError('Some items have changed. Check the marked items')
    setSaving(true)
    try {
      const receipt = await createReceipt(
        {
          vendorId: fromPo?.vendorId ?? findVendor(draft.vendor, vendors)?.id ?? null,
          receivedDate: draft.receivedDate,
          deliveryNoteNo: draft.deliveryNoteNo.trim() || null,
          remarks: draft.remarks.trim() || null,
          items: lines.map((l) => ({ prdId: l.item.prdId, decidedAt: l.item.decidedAt, receivedBefore: l.item.received, qty: Number(l.qty), remarks: l.remarks.trim() || null })),
        },
        photos.map((p) => p.file),
      )
      onSaved(receipt)
    } catch (e) {
      setError((e as Error).message)
      setSaving(false)
      onRefused()
    }
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="min-h-0 flex-1 overflow-y-auto">
      <fieldset disabled={saving} className="min-w-0 space-y-5 p-4">
        <ul className="space-y-3">
          {lines.map((l, n) => {
            const { item } = l
            const problem = problemOf(item)
            const qtyError = tried || l.qty ? errors.lines[n] : ''
            return (
              <li key={item.prdId} className={`space-y-2.5 rounded-lg border p-3 ${problem ? 'border-red-600' : 'border-slate-200'}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-semibold">{item.name}</p>
                    <p className="text-xs text-slate-500">{item.prNo}{item.poId && ` · ${item.poId}`}</p>
                  </div>
                  <button type="button" onClick={() => onRemove(item.prdId)} aria-label={`Remove ${item.name}`} className="-mr-1 -mt-1 h-10 w-10 shrink-0 rounded-lg text-slate-500 hover:bg-slate-100 md:h-8 md:w-8">✕</button>
                </div>
                {problem && <p role="alert" className="text-xs text-red-700">{problem}</p>}
                <div>
                  <label htmlFor={`${id}-qty-${n}`} className={fieldTitle}>Quantity received</label>
                  <div className="flex items-center gap-2">
                    <input id={`${id}-qty-${n}`} inputMode="decimal" autoComplete="off" maxLength={15} value={l.qty} aria-invalid={!!qtyError} onChange={(e) => setLine(item.prdId, { qty: e.target.value })} className={`${field(!!qtyError)} flex-1 tabular-nums`} />
                    <span className="max-w-24 shrink-0 truncate text-sm text-slate-500">{item.unit}</span>
                    <button type="button" onClick={() => setLine(item.prdId, { qty: String(remaining(item)) })} className={`${btn.small} shrink-0 !py-3 md:!py-2`}>All {formatQty(remaining(item))}</button>
                  </div>
                  <FieldError>{qtyError}</FieldError>
                </div>
                <input aria-label={`Remarks for ${item.name}`} placeholder="Item remarks, such as 1 box dented" maxLength={2000} value={l.remarks} onChange={(e) => setLine(item.prdId, { remarks: e.target.value })} className={field()} />
              </li>
            )
          })}
        </ul>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={`${id}-date`} className={fieldTitle}>Date received</label>
            <input id={`${id}-date`} type="date" max={today()} value={draft.receivedDate} aria-invalid={!!errors.date} onChange={(e) => onChange({ receivedDate: e.target.value })} className={field(!!errors.date)} />
            <FieldError>{errors.date}</FieldError>
          </div>
          <div>
            <label htmlFor={`${id}-note`} className={fieldTitle}>Delivery note no. (optional)</label>
            <input id={`${id}-note`} autoComplete="off" maxLength={100} value={draft.deliveryNoteNo} onChange={(e) => onChange({ deliveryNoteNo: e.target.value })} className={field()} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor={`${id}-vendor`} className={fieldTitle}>{fromPo ? 'Vendor, from the PO' : 'Vendor (optional)'}</label>
            {fromPo ? (
              <input id={`${id}-vendor`} readOnly value={fromPo.vendorName} className={`${field()} !border-slate-200 !bg-slate-50 !text-slate-600`} />
            ) : (
              <>
                <input id={`${id}-vendor`} list={`${id}-vendors`} autoComplete="off" placeholder="Type to search" value={draft.vendor} aria-invalid={!!errors.vendor} onChange={(e) => onChange({ vendor: e.target.value })} className={field(tried && !!errors.vendor)} />
                <datalist id={`${id}-vendors`}>{vendors.map((v) => <option key={v.id} value={vendorText(v, vendors)} />)}</datalist>
                <FieldError>{vendorsFailed ? 'The vendor list could not be loaded. Leave this empty or reload the page' : tried && errors.vendor}</FieldError>
              </>
            )}
          </div>
          <div className="sm:col-span-2">
            <label htmlFor={`${id}-remarks`} className={fieldTitle}>Remarks (optional)</label>
            <textarea id={`${id}-remarks`} rows={2} maxLength={2000} value={draft.remarks} onChange={(e) => onChange({ remarks: e.target.value })} className={field()} />
          </div>
        </div>

        <section className="space-y-2.5">
          <h3 className={fieldTitle}>Delivery note photos (optional)</h3>
          {photos.length > 0 && (
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {photos.map((p, n) => (
                <li key={p.id} className="relative">
                  <img src={p.url} alt={`Photo ${n + 1}`} className="aspect-[3/4] w-full rounded-lg border border-slate-200 object-cover" />
                  <button
                    type="button"
                    aria-label={`Remove photo ${n + 1}`}
                    onClick={() => {
                      URL.revokeObjectURL(p.url)
                      onChange({ photos: photos.filter((x) => x.id !== p.id) })
                    }}
                    className="absolute right-1 top-1 h-9 w-9 rounded-full bg-black/75 md:h-7 md:w-7"
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          )}
          <PhotoButtons count={photos.length} disabled={saving} onAdd={(added) => onChange({ photos: [...photos, ...added] })} />
        </section>
      </fieldset>
      </div>
      {footer(
        <div className="space-y-2">
          {error && <ErrorNote>{error}</ErrorNote>}
          <button type="submit" disabled={saving || !lines.length} className={`${btn.primary} w-full`}>{saving ? 'Saving...' : 'Save GRC'}</button>
        </div>,
      )}
    </form>
  )
}
