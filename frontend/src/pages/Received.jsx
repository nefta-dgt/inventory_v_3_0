import { Fragment, useState } from 'react'
import { DEPARTMENTS } from '../data/store'

const emptyItem = { nama_barang: '', merk: '', sn: '', qty: 1, unit: 'pcs', remarks: '' }
const emptyHeader = () => ({ department: 'Digital', date: new Date().toISOString().slice(0, 10), pic: '', remarks: '' })

export default function Received({ store }) {
  const { db } = store
  const [form, setForm] = useState(null) // { header, items }
  const [open, setOpen] = useState(null)
  const [q, setQ] = useState('')
  const [dept, setDept] = useState('')

  const rows = db.received.filter(r =>
    (!dept || r.department === dept) &&
    [r.pic, r.remarks, `AR-${r.id_ar}`].join(' ').toLowerCase().includes(q.toLowerCase()))

  const edit = r => setForm({
    header: { ...r },
    items: db.details.filter(d => d.id_ar === r.id_ar).map(d => ({ ...d })),
  })

  const submit = async e => {
    e.preventDefault()
    if (!form.items.length) return alert('Minimal 1 barang')
    if (await store.saveReceived(form.header, form.items.map(i => ({ ...i, qty: Number(i.qty) })))) setForm(null)
  }

  const setH = (k, v) => setForm(f => ({ ...f, header: { ...f.header, [k]: v } }))
  const setI = (idx, k, v) => setForm(f => ({ ...f, items: f.items.map((it, i) => (i === idx ? { ...it, [k]: v } : it)) }))

  return (
    <>
      <div className="head">
        <h1>Inventory Assets Received</h1>
        <button className="btn" onClick={() => setForm({ header: emptyHeader(), items: [{ ...emptyItem }] })}>+ Penerimaan</button>
      </div>
      <div className="filters">
        <input placeholder="Cari ID / PIC / remarks..." value={q} onChange={e => setQ(e.target.value)} />
        <select value={dept} onChange={e => setDept(e.target.value)}>
          <option value="">Semua department</option>
          {DEPARTMENTS.map(d => <option key={d}>{d}</option>)}
        </select>
      </div>
      <div className="card">
        <table>
          <thead>
            <tr><th></th><th>ID AR</th><th>Department</th><th>Date</th><th>PIC</th><th>Item</th><th>Remarks</th><th></th></tr>
          </thead>
          <tbody>
            {rows.map(r => {
              const items = db.details.filter(d => d.id_ar === r.id_ar)
              const isOpen = open === r.id_ar
              return (
                <Fragment key={r.id_ar}>
                  <tr>
                    <td><button className="btn ghost small" onClick={() => setOpen(isOpen ? null : r.id_ar)}>{isOpen ? '▾' : '▸'}</button></td>
                    <td>AR-{r.id_ar}</td><td><span className="badge">{r.department}</span></td><td>{r.date}</td>
                    <td>{r.pic}</td><td>{items.length}</td><td>{r.remarks}</td>
                    <td className="actions">
                      <button className="btn ghost small" onClick={() => edit(r)}>Edit</button>
                      <button className="btn danger small" onClick={() => confirm(`Hapus AR-${r.id_ar} beserta detail & usage-nya?`) && store.deleteReceived(r.id_ar)}>Hapus</button>
                    </td>
                  </tr>
                  {isOpen && (
                    <tr className="detail-row"><td colSpan={8}>
                      <table className="inner">
                        <thead><tr><th>ID ARD</th><th>Nama Barang</th><th>Merk</th><th>SN</th><th>Qty</th><th>Unit</th><th>Remarks</th></tr></thead>
                        <tbody>{items.map(d => (
                          <tr key={d.id_ard}><td>ARD-{d.id_ard}</td><td>{d.nama_barang}</td><td>{d.merk}</td><td>{d.sn || '-'}</td><td>{d.qty}</td><td>{d.unit}</td><td>{d.remarks}</td></tr>
                        ))}</tbody>
                      </table>
                    </td></tr>
                  )}
                </Fragment>
              )
            })}
            {!rows.length && <tr><td colSpan={8} className="empty">Tidak ada data</td></tr>}
          </tbody>
        </table>
      </div>

      {form && (
        <div className="modal-bg" onClick={() => setForm(null)}>
          <form className="modal wide" onClick={e => e.stopPropagation()} onSubmit={submit}>
            <h2>{form.header.id_ar ? `Edit AR-${form.header.id_ar}` : 'Penerimaan Baru'}</h2>
            <div className="grid">
              <label>Department
                <select value={form.header.department} onChange={e => setH('department', e.target.value)}>
                  {DEPARTMENTS.map(d => <option key={d}>{d}</option>)}
                </select>
              </label>
              <label>Date<input type="date" required value={form.header.date} onChange={e => setH('date', e.target.value)} /></label>
              <label>PIC<input required value={form.header.pic} onChange={e => setH('pic', e.target.value)} /></label>
              <label>Remarks<input value={form.header.remarks} onChange={e => setH('remarks', e.target.value)} /></label>
            </div>
            <h3>Detail Barang</h3>
            <div className="items">
              {form.items.map((it, i) => (
                <div className="item-row" key={i}>
                  <input required placeholder="Nama barang" value={it.nama_barang} onChange={e => setI(i, 'nama_barang', e.target.value)} />
                  <input placeholder="Merk" value={it.merk} onChange={e => setI(i, 'merk', e.target.value)} />
                  <input placeholder="SN" value={it.sn} onChange={e => setI(i, 'sn', e.target.value)} />
                  <input type="number" min="1" required value={it.qty} onChange={e => setI(i, 'qty', e.target.value)} />
                  <input required placeholder="Unit" value={it.unit} onChange={e => setI(i, 'unit', e.target.value)} />
                  <input placeholder="Remarks" value={it.remarks} onChange={e => setI(i, 'remarks', e.target.value)} />
                  <button type="button" className="btn danger small" onClick={() => setForm(f => ({ ...f, items: f.items.filter((_, j) => j !== i) }))}>✕</button>
                </div>
              ))}
            </div>
            <button type="button" className="btn ghost small" onClick={() => setForm(f => ({ ...f, items: [...f.items, { ...emptyItem }] }))}>+ Tambah barang</button>
            <div className="modal-actions">
              <button type="button" className="btn ghost" onClick={() => setForm(null)}>Batal</button>
              <button className="btn">Simpan</button>
            </div>
          </form>
        </div>
      )}
    </>
  )
}
