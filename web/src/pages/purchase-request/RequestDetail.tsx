import { useState } from 'react'
import type { PurchaseRequest } from './data'
import { actions, border, btn, card, columnHead, formatDate, input, StatusPill, td, th } from './ui'

interface Props {
  request: PurchaseRequest
  embedded?: boolean // tampil di panel kanan daftar (desktop)
  isAdmin: boolean
  isOwner: boolean
  onBack: () => void
  onEdit: () => void
  onApprove: () => void
  onDecline: (reason: string) => void
  onCancelRequest: (reason: string) => void
}

export default function RequestDetail({ request: r, embedded, isAdmin, isOwner, onBack, onEdit, onApprove, onDecline, onCancelRequest }: Props) {
  const [asking, setAsking] = useState<'decline' | 'cancel' | null>(null)
  const [reason, setReason] = useState('')
  const [tried, setTried] = useState(false)

  const pending = r.status === 'pending'
  const canDecide = isAdmin && pending
  const canEdit = isOwner && pending
  // Request approved tetap bisa dibatalkan admin, seperti sebelumnya
  const canCancel = canEdit || (isAdmin && r.status === 'approved')
  const verb = asking === 'decline' ? 'Tolak' : 'Batalkan'
  const open = (kind: 'decline' | 'cancel') => {
    setReason('')
    setTried(false)
    setAsking(kind)
  }

  return (
    <div className={embedded ? `${card} flex min-h-0 flex-1 flex-col overflow-hidden !p-0` : 'flex flex-col gap-4 pb-20 md:pb-0'}>
      {embedded ? <div className={columnHead}>Request Detail</div> : <button type="button" onClick={onBack} className={btn.plain}>← Kembali</button>}
      <div className={`flex items-center gap-3 ${embedded ? 'px-4 pt-4' : ''}`}>
        <h1 className="text-xl font-semibold">{r.no}</h1>
        <StatusPill status={r.status} />
        <span className="min-w-0 truncate text-sm text-slate-500">{r.user}</span>
      </div>

      <dl className={`grid gap-3 text-sm md:grid-cols-2 xl:grid-cols-[minmax(0,2.4fr)_minmax(0,0.7fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.8fr)] ${embedded ? 'border-b border-slate-200 p-4' : card}`}>
        {[['Tujuan Pengadaan', r.purpose || '—'], ['PIC', r.pic], ['Tanggal Request', formatDate(r.date)], ['Gudang Tujuan', r.warehouse], ['Catatan', r.note || '—']].map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs font-semibold text-slate-500">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <div className={`rounded-lg bg-slate-100 px-3 py-2 text-sm ${embedded ? 'mx-4 mt-3' : ''}`}>
        {pending ? (
          'Menunggu keputusan admin requester.'
        ) : (
          <>
            {{ approved: 'Disetujui', declined: 'Ditolak', cancelled: 'Dibatalkan' }[r.status as 'approved' | 'declined' | 'cancelled']}
            {r.decidedBy && ` oleh ${r.decidedBy}`}
            {r.decidedAt && `, ${formatDate(r.decidedAt)}`}.
            {r.reason && <div>Alasan: {r.reason}</div>}
          </>
        )}
      </div>

      <div className={`hidden md:block ${embedded ? 'min-h-0 flex-1 overflow-auto px-4' : `${card} overflow-x-auto`}`}>
        <table className="w-full text-sm">
          <thead>
            <tr>
              {['SKU', 'Nama Barang', 'Satuan', 'Qty', 'Object', 'Keterangan'].map((h) => (
                <th key={h} className={`${th} ${h === 'Object' ? 'w-[24%]' : h === 'Keterangan' ? 'w-[16%]' : ''} ${embedded ? 'sticky top-0 bg-white' : ''}`}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {r.items.map((i) => (
              <tr key={i.id}>
                <td className={td}>{i.sku || '—'}</td>
                <td className={td}>{i.name}</td>
                <td className={td}>{i.unit}</td>
                <td className={td}>{i.qty}</td>
                <td className={td}>{i.objects.join(', ') || '—'}</td>
                <td className={td}>{i.remarks || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-2.5 md:hidden">
        {r.items.map((i) => (
          <div key={i.id} className={`${card} text-sm`}>
            <div className="flex justify-between gap-3 font-semibold">
              <span>{i.name}</span>
              <span className="whitespace-nowrap">{i.qty} {i.unit}</span>
            </div>
            <div className="text-slate-500">SKU: {i.sku || '—'}</div>
            <div className="text-slate-500">Object: {i.objects.join(', ') || '—'}</div>
            {i.remarks && <div>{i.remarks}</div>}
          </div>
        ))}
      </div>

      {(canDecide || canCancel) && (
        <div className={embedded ? 'border-t border-slate-200 px-4 py-3' : undefined}>
          <div className={actions}>
            {canCancel && <button type="button" onClick={() => open('cancel')} className={btn.danger}>Batalkan</button>}
            {canEdit && <button type="button" onClick={onEdit} className={btn.plain}>Ubah</button>}
            {canDecide && (
              <>
                <button type="button" onClick={() => open('decline')} className={btn.danger}>Tolak</button>
                <button type="button" onClick={onApprove} className={btn.primary}>Approve</button>
              </>
            )}
          </div>
        </div>
      )}

      {asking && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-slate-900/40 md:items-center md:p-4">
          <div role="dialog" aria-modal="true" aria-label={`${verb} request`} className="w-full rounded-t-2xl bg-white p-5 md:max-w-md md:rounded-2xl">
            <b>{verb} {r.no}?</b>
            <p className="my-2 text-sm text-slate-500">Data tidak dihapus, statusnya menjadi {asking === 'decline' ? 'Declined' : 'Cancelled'}.</p>
            <label className="text-xs font-semibold text-slate-500">
              Alasan *
              <textarea
                rows={3}
                autoFocus
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className={`${input} ${border(tried && !reason.trim())} mt-1 font-normal text-slate-900`}
              />
            </label>
            <div className="mt-3 flex justify-end gap-2">
              <button type="button" onClick={() => setAsking(null)} className={btn.plain}>Kembali</button>
              <button
                type="button"
                className={btn.primary}
                onClick={() => {
                  if (!reason.trim()) return setTried(true)
                  setAsking(null)
                  ;(asking === 'decline' ? onDecline : onCancelRequest)(reason.trim())
                }}
              >
                {verb} request
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
