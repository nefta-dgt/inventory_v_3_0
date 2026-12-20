import { departmentLabel } from './data'
import type { PurchaseRequest } from './data'
import { actions, btn, card, columnHead, formatDate, StatusPill, td, th } from './ui'

interface Props {
  request: PurchaseRequest
  embedded?: boolean // tampil di panel kanan daftar (desktop)
  onBack: () => void
  onEdit: () => void
}

export default function RequestDetail({ request: r, embedded, onBack, onEdit }: Props) {
  return (
    <div className={embedded ? `${card} flex min-h-0 flex-1 flex-col overflow-hidden !p-0` : 'flex flex-col gap-4 pb-20 md:pb-0'}>
      {embedded ? <div className={columnHead}>Request Detail</div> : <button type="button" onClick={onBack} className={btn.plain}>← Kembali</button>}
      <div className={`flex items-center gap-3 ${embedded ? 'px-4 pt-4' : ''}`}>
        <h1 className="text-xl font-semibold">{r.no}</h1>
        <StatusPill status={r.status} />
        <span className="min-w-0 truncate text-sm text-slate-500">{r.user}</span>
      </div>

      <dl className={`grid gap-3 text-sm md:grid-cols-2 md:grid-cols-3 ${embedded ? 'border-b border-slate-200 p-4' : card}`}>
        {[['Purchase Purpose', r.purpose || '—'], ['Tanggal Request', formatDate(r.date)], ['Catatan', r.remarks || '—']].map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs font-semibold text-slate-500">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <div className={`hidden md:block ${embedded ? 'min-h-0 flex-1 overflow-auto px-4' : `${card} overflow-x-auto`}`}>
        <table className="w-full text-sm">
          <thead>
            <tr>
              {['SKU', 'Nama Barang', 'Satuan', 'Qty', 'Request By', 'Department', 'Keterangan'].map((h) => (
                <th key={h} className={`${th} ${h === 'Keterangan' ? 'w-[24%]' : ''} ${embedded ? 'sticky top-0 bg-white' : ''}`}>{h}</th>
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
                <td className={td}>{i.requestBy}</td>
                <td className={td}>{departmentLabel(i.department)}</td>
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
            <div className="text-slate-500">{i.requestBy} · {departmentLabel(i.department)}</div>
            {i.remarks && <div>{i.remarks}</div>}
          </div>
        ))}
      </div>

      {r.isOwner && (
        <div className={embedded ? 'border-t border-slate-200 px-4 py-3' : undefined}>
          <div className={actions}>
            <button type="button" onClick={onEdit} className={btn.plain}>Ubah</button>
          </div>
        </div>
      )}
    </div>
  )
}
