import { useState } from 'react'
import type { PurchaseRequest } from './data'
import { actions, border, btn, card, formatDate, input, StatusPill, td, th } from './ui'

interface Props {
  request: PurchaseRequest
  embedded?: boolean // tampil di panel kanan daftar (desktop)
  onBack: () => void
  onEdit: () => void
  onApprove: () => void
  onCancelRequest: (reason: string) => void
}

export default function RequestDetail({ request: r, embedded, onBack, onEdit, onApprove, onCancelRequest }: Props) {
  const [asking, setAsking] = useState(false)
  const [reason, setReason] = useState('')
  const [tried, setTried] = useState(false)

  return (
    <div className={`flex flex-col gap-4 pb-20 md:pb-0 ${embedded ? 'h-full' : ''}`}>
      {!embedded && <button type="button" onClick={onBack} className={btn.plain}>← Kembali</button>}
      <div className="flex items-center gap-3">
        <h1 className="text-xl font-semibold">{r.no}</h1>
        <StatusPill status={r.status} />
      </div>

      <dl className={`${card} grid gap-3 text-sm md:grid-cols-2 xl:grid-cols-5`}>
        {[['User', r.user], ['PIC Request', r.pic], ['Tanggal', formatDate(r.date)], ['Gudang Tujuan', r.warehouse], ['Catatan', r.note || '—']].map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs font-semibold text-slate-500">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <div className={`${card} hidden md:block ${embedded ? 'min-h-40 overflow-auto !py-0' : 'overflow-x-auto'}`}>
        <table className="w-full text-sm">
          <thead>
            <tr>
              {['SKU', 'Nama Barang', 'Satuan', 'Qty', 'Keterangan'].map((h) => (
                <th key={h} className={`${th} ${embedded ? 'sticky top-0 bg-white' : ''}`}>{h}</th>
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
            {i.remarks && <div>{i.remarks}</div>}
          </div>
        ))}
      </div>

      {(r.status === 'pending' || r.status === 'approved') && (
        <div className={actions}>
          <button type="button" onClick={() => setAsking(true)} className={btn.danger}>Batalkan</button>
          {r.status === 'pending' && (
            <>
              <button type="button" onClick={onEdit} className={btn.plain}>Ubah</button>
              <button type="button" onClick={onApprove} className={btn.primary}>Approve</button>
            </>
          )}
        </div>
      )}

      {asking && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-slate-900/40 md:items-center md:p-4">
          <div role="dialog" aria-modal="true" aria-label="Batalkan request" className="w-full rounded-t-2xl bg-white p-5 md:max-w-md md:rounded-2xl">
            <b>Batalkan {r.no}?</b>
            <p className="my-2 text-sm text-slate-500">Data tidak dihapus, statusnya menjadi Cancelled.</p>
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
              <button type="button" onClick={() => setAsking(false)} className={btn.plain}>Kembali</button>
              <button
                type="button"
                className={btn.primary}
                onClick={() => {
                  if (!reason.trim()) return setTried(true)
                  setAsking(false)
                  onCancelRequest(reason.trim())
                }}
              >
                Batalkan request
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
