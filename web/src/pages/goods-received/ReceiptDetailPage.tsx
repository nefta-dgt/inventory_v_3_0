import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../../auth'
import { useLive } from '../purchase-request/requests'
import { formatDay, formatQty, formatTime, MAX_PHOTOS } from './data'
import type { NewPhoto } from './data'
import { PhotoButtons } from './photos'
import { addPhotos, getReceipt, voidReceipt } from './store'
import { btn, card, Dialog, ErrorNote, Info, field, link, LoadState, NoAccess, panel, fieldTitle, VoidedPill } from './ui'

const LIST = '/goods-received/list'

function VoidDialog({ grId, onClose, onDone }: { grId: string; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const confirm = async () => {
    if (!reason.trim()) return setError('Enter a reason')
    setBusy(true)
    setError('')
    try {
      await voidReceipt(grId, reason.trim())
      onDone()
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }
  return (
    <Dialog label={`Void ${grId}`} onClose={() => !busy && onClose()}>
      <p className="text-sm">All items in this GRC go back to waiting. This cannot be undone. To correct a mistake, void the GRC and record it again.</p>
      <label className="block">
        <span className={fieldTitle}>Reason</span>
        <textarea rows={3} maxLength={2000} value={reason} onChange={(e) => setReason(e.target.value)} className={field(!!error && !reason.trim())} />
      </label>
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="flex gap-2 *:flex-1">
        <button type="button" disabled={busy} onClick={onClose} className={btn.plain}>Keep GRC</button>
        <button type="button" disabled={busy} onClick={confirm} className={btn.danger}>{busy ? 'Voiding...' : 'Void GRC'}</button>
      </div>
    </Dialog>
  )
}

export default function ReceiptDetailPage() {
  const { grId = '' } = useParams()
  const { can } = useAuth()
  const allowed = can('goods_received:view')
  const { data, error, reload } = useLive(allowed ? grId : null, () => getReceipt(grId))
  const [voiding, setVoiding] = useState(false)
  const [viewing, setViewing] = useState<number>()
  const [uploading, setUploading] = useState(false)
  const [photoError, setPhotoError] = useState('')
  if (!allowed) return <NoAccess />

  const back = <Link to={LIST} className={`${link} block w-fit text-sm`}>← Goods Received List</Link>
  const r = data?.grId === grId ? data : undefined
  if (!r || error?.status === 404)
    return <div className="space-y-4">{back}<LoadState data={undefined} error={error} /></div>

  const upload = async (photos: NewPhoto[]) => {
    setUploading(true)
    setPhotoError('')
    try {
      await addPhotos(grId, photos.map((p) => p.file))
      await reload()
    } catch (e) {
      setPhotoError((e as Error).message)
    } finally {
      photos.forEach((p) => URL.revokeObjectURL(p.url))
      setUploading(false)
    }
  }

  return (
    <div className="max-w-4xl space-y-4">
      {back}
      {error && <LoadState data={r} error={error} />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3"><h2 className="text-xl font-semibold">{r.grId}</h2>{r.voided && <VoidedPill />}</div>
        {!r.voided && can('goods_received:void') && <button type="button" onClick={() => setVoiding(true)} className={btn.danger}>Void GRC</button>}
      </div>

      {r.voided && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <p>Voided by {r.voided.by}, {formatTime(r.voided.at)}. These items no longer count as received.</p>
          <p className="mt-1 whitespace-pre-wrap break-words">Reason: {r.voided.reason}</p>
        </div>
      )}

      <dl className={`${card} grid grid-cols-2 gap-4 md:grid-cols-4`}>
        <Info label="Date received">{formatDay(r.receivedDate)}</Info>
        <Info label="Vendor">{r.vendorName}</Info>
        <Info label="Delivery note no.">{r.deliveryNoteNo}</Info>
        <Info label="Recorded by">{r.createdBy}<span className="block text-xs text-slate-500">{formatTime(r.createdAt)}</span></Info>
        {r.remarks && <div className="col-span-2 whitespace-pre-wrap md:col-span-4"><Info label="Remarks">{r.remarks}</Info></div>}
      </dl>

      <section className={panel}>
        <h3 className="border-b border-slate-200 px-4 py-3 text-sm font-semibold">Items</h3>
        <ul className="divide-y divide-slate-100">
          {r.items.map((i) => (
            <li key={i.grdId} className="flex items-start justify-between gap-4 px-4 py-3 text-sm">
              <div className="min-w-0">
                <p className="break-words font-semibold">{i.name}</p>
                <p className="text-xs text-slate-500">{i.prNo} · {i.poId || 'No PO yet'}</p>
                {i.remarks && <p className="mt-1 break-words">{i.remarks}</p>}
              </div>
              <span className="shrink-0 whitespace-nowrap font-semibold tabular-nums">{formatQty(i.qty)} {i.unit}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className={`${card} space-y-3`}>
        <h3 className="text-sm font-semibold">Delivery note photos</h3>
        {r.photos.length ? (
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {r.photos.map((p, n) => (
              <li key={p.photoId}>
                <button type="button" onClick={() => setViewing(n)} aria-label={`Open photo ${n + 1}`} className="block w-full">
                  <img src={p.url} alt="" className="aspect-[3/4] w-full rounded-lg border border-slate-200 object-cover" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">No photos yet.</p>
        )}
        {!r.voided && can('goods_received:create') && r.photos.length < MAX_PHOTOS && (
          <>
            <p className="text-xs text-slate-500">Photos are saved as soon as you choose them, and cannot be removed.</p>
            <PhotoButtons count={r.photos.length} disabled={uploading} onAdd={upload} />
            {uploading && <p className="text-xs text-slate-500">Saving photos...</p>}
          </>
        )}
        {photoError && <ErrorNote>{photoError}</ErrorNote>}
      </section>

      {voiding && (
        <VoidDialog
          grId={grId}
          onClose={() => setVoiding(false)}
          onDone={() => {
            setVoiding(false)
            void reload()
          }}
        />
      )}
      {viewing !== undefined && r.photos[viewing] && (
        <Dialog wide label={`Photo ${viewing + 1} of ${r.photos.length}`} onClose={() => setViewing(undefined)}>
          <img src={r.photos[viewing].url} alt={`Delivery note photo ${viewing + 1}`} className="mx-auto max-h-[70dvh] max-w-full rounded-lg" />
          {r.photos.length > 1 && (
            <div className="flex justify-between">
              <button type="button" disabled={viewing === 0} onClick={() => setViewing(viewing - 1)} className={btn.small}>Previous</button>
              <button type="button" disabled={viewing === r.photos.length - 1} onClick={() => setViewing(viewing + 1)} className={btn.small}>Next</button>
            </div>
          )}
        </Dialog>
      )}
    </div>
  )
}
