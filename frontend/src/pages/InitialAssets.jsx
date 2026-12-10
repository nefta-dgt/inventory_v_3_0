import { useState } from 'react'

const empty = () => ({ sku_id: '', date: new Date().toISOString().slice(0, 10), qty: 1, location: '', pic: '' })
const fmtTs = ts => new Date(ts).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' })

export default function InitialAssets({ store }) {
  const { db } = store
  const [form, setForm] = useState(null) // { ...row, isEdit }
  const [q, setQ] = useState('')

  const rows = db.initial.filter(r =>
    [r.sku_id, r.item_name, r.serial_number, r.location, r.pic].join(' ').toLowerCase().includes(q.toLowerCase()))

  // SKU yang belum punya initial (PK = sku_id, jadi 1 SKU = 1 initial)
  const usedSku = new Set(db.initial.map(r => r.sku_id))
  const skuOptions = db.sku.filter(s => !usedSku.has(s.sku_id))

  const submit = async e => {
    e.preventDefault()
    const { isEdit, ...row } = form
    if (await store.saveInitial({ ...row, qty: Number(row.qty) }, isEdit)) setForm(null)
  }
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  return (
    <>
      <div className="head">
        <h1>Initial Assets</h1>
        <button className="btn" onClick={() => setForm(empty())}>+ Aset Awal</button>
      </div>
      <div className="filters">
        <input placeholder="Cari SKU / barang / SN / lokasi / PIC..." value={q} onChange={e => setQ(e.target.value)} />
      </div>
      <div className="card">
        <table>
          <thead>
            <tr><th>SKU ID</th><th>Date</th><th>Item Name</th><th>Serial Number</th><th>Qty</th><th>Location</th><th>PIC</th><th>Timestamp</th><th></th></tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.sku_id}>
                <td><strong>{r.sku_id}</strong></td><td>{r.date}</td>
                <td>{r.item_name} <small className="muted">{r.merk}</small></td>
                <td>{r.serial_number || '-'}</td><td>{r.qty} {r.unit}</td><td>{r.location}</td><td>{r.pic}</td>
                <td className="muted">{fmtTs(r.timestamp)}</td>
                <td className="actions">
                  <button className="btn ghost small" onClick={() => setForm({ ...r, isEdit: true })}>Edit</button>
                  <button className="btn danger small" onClick={() => confirm(`Hapus aset awal ${r.sku_id}?`) && store.deleteInitial(r.sku_id)}>Hapus</button>
                </td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={9} className="empty">Tidak ada data</td></tr>}
          </tbody>
        </table>
      </div>

      {form && (
        <div className="modal-bg" onClick={() => setForm(null)}>
          <form className="modal" onClick={e => e.stopPropagation()} onSubmit={submit}>
            <h2>{form.isEdit ? `Edit Aset Awal ${form.sku_id}` : 'Aset Awal Baru'}</h2>
            <label>SKU
              {form.isEdit
                ? <input disabled value={`${form.sku_id} · ${form.item_name}`} />
                : (
                  <select required value={form.sku_id} onChange={e => set('sku_id', e.target.value)}>
                    <option value="">-- pilih SKU --</option>
                    {skuOptions.map(s => (
                      <option key={s.sku_id} value={s.sku_id}>{s.sku_id} · {s.item_name}{s.serial_number ? ` (${s.serial_number})` : ''}</option>
                    ))}
                  </select>
                )}
            </label>
            {!form.isEdit && !skuOptions.length && <small className="muted">Semua SKU sudah punya aset awal. Tambah SKU baru dulu di menu SKU Assets.</small>}
            <label>Date<input type="date" required value={form.date} onChange={e => set('date', e.target.value)} /></label>
            <label>Qty<input type="number" min="1" required value={form.qty} onChange={e => set('qty', e.target.value)} /></label>
            <label>Location<input required value={form.location} onChange={e => set('location', e.target.value)} /></label>
            <label>PIC<input required value={form.pic} onChange={e => set('pic', e.target.value)} /></label>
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
