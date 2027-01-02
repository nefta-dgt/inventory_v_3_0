import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import { useAuth } from '../../auth'
import { capitalize, formatDate, formatMoney, formatQty, lineTotal, sum } from './data'
import type { Order } from './data'
import PrintPage from './PrintPage'
import { getOrder } from './store'
import { LoadState, NoAccess } from './ui'

const label = 'text-[11px] font-semibold uppercase tracking-wide text-slate-500'
const cell = 'px-2 py-2 align-top'

const Party = ({ title, name, lines }: { title: string; name: string; lines: string[] }) => (
  <div className="min-w-0 break-words">
    <div className={label}>{title}</div>
    <div className="font-semibold">{name}</div>
    {lines.filter(Boolean).map((line) => <div key={line} className="whitespace-pre-line text-slate-600">{line}</div>)}
  </div>
)

const Fact = ({ title, children }: { title: string; children: ReactNode }) => (
  <div><div className={label}>{title}</div><div>{children}</div></div>
)

// The PO as sent to the vendor: no COA, exchange rate, payments, or PR numbers
function Document({ order: o }: { order: Order }) {
  const items = o.items.filter((i) => !i.cancelled)
  return (
    <div className="space-y-6 px-[14mm] text-[13px] leading-snug text-slate-900">
      <header className="flex items-start justify-between gap-8 border-b-2 border-slate-800 pb-4">
        <div className="min-w-0 break-words">
          <div className="text-lg font-bold">{o.ownerName}</div>
          <div className="whitespace-pre-line text-slate-600">{o.owner.address}</div>
          <div className="text-slate-600">{[o.owner.phone && `Phone ${o.owner.phone}`, o.owner.npwp && `NPWP ${o.owner.npwp}`].filter(Boolean).join(' · ')}</div>
        </div>
        <div className="shrink-0 text-right">
          <h1 className="text-lg font-bold uppercase tracking-wide">Purchase Order</h1>
          <div className="font-semibold">{o.poId}</div>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-8">
        <Party title="Vendor" name={o.vendorName} lines={[o.vendor.address, o.vendor.contact, o.vendor.phone, o.vendor.email]} />
        <Party title="Ship To" name={o.shipToName} lines={[o.shipToAddress]} />
      </section>

      <section className="grid grid-cols-3 gap-8">
        <Fact title="Order Date">{formatDate(o.orderDate)}</Fact>
        <Fact title="Payment Method">{capitalize(o.method)}</Fact>
        <Fact title="Currency">{o.currency}</Fact>
      </section>

      <table className="w-full">
        <thead className="border-b border-slate-400">
          <tr className={label}>
            <th className="w-8 px-2 py-2 text-left">No</th>
            <th className="px-2 py-2 text-left">Item</th>
            <th className="px-2 py-2 text-right">Qty</th>
            <th className="px-2 py-2 text-left">Unit</th>
            <th className="px-2 py-2 text-right">Unit Price</th>
            <th className="px-2 py-2 text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {items.map((i, n) => (
            <tr key={i.podId} className="break-inside-avoid border-b border-slate-200">
              <td className={cell}>{n + 1}</td>
              <td className={`${cell} break-words`}>{i.name}{i.remarks && <div className="text-xs text-slate-500">{i.remarks}</div>}</td>
              <td className={`${cell} whitespace-nowrap text-right tabular-nums`}>{formatQty(i.qty)}</td>
              <td className={cell}>{i.unit}</td>
              <td className={`${cell} whitespace-nowrap text-right tabular-nums`}>{formatMoney(i.unitPrice)}</td>
              <td className={`${cell} whitespace-nowrap text-right tabular-nums`}>{formatMoney(lineTotal(i.qty, i.unitPrice))}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <section className="ml-auto w-72 max-w-full break-inside-avoid space-y-1.5 px-2">
        {o.fees.length > 0 && [{ key: 'items', name: 'Subtotal', amount: sum(items.map((i) => lineTotal(i.qty, i.unitPrice))) }, ...o.fees.map((f) => ({ key: f.feeId, name: f.coaName, amount: f.amount }))].map((r) => (
          <div key={r.key} className="flex justify-between gap-4 text-slate-600"><span>{r.name}</span><span className="whitespace-nowrap tabular-nums">{formatMoney(r.amount)}</span></div>
        ))}
        <div className="flex justify-between gap-4 border-t border-slate-400 pt-1.5 text-sm font-bold"><span>Total</span><span className="whitespace-nowrap tabular-nums">{formatMoney(o.due, o.currency)}</span></div>
      </section>

      {o.remarks && <section className="break-inside-avoid break-words"><div className={label}>Remarks</div><p className="whitespace-pre-line">{o.remarks}</p></section>}
      <section className="break-inside-avoid"><div className={label}>Prepared By</div><div>{o.createdBy}</div></section>
    </div>
  )
}

// /purchasing/purchase-order/:poId/document: shown without the menu, so the print is only the PO
export default function OrderDocumentPage() {
  const { can } = useAuth()
  const { poId = '' } = useParams()
  const [order, setOrder] = useState<Order>()
  const [error, setError] = useState<Error>()
  useEffect(() => {
    getOrder(poId).then(setOrder, setError)
  }, [poId])

  if (!can('purchase_order:view')) return <div className="p-4"><NoAccess /></div>
  const cancelled = order?.status === 'cancelled'
  return (
    <PrintPage fileName={poId} back={{ to: `/purchasing/purchase-order/${poId}`, label: 'Back to the PO' }} ready={!!order && !cancelled}>
      {!order ? <LoadState data={order} error={error} /> : cancelled ? <p>This PO was cancelled, so it has no document.</p> : <Document order={order} />}
    </PrintPage>
  )
}
