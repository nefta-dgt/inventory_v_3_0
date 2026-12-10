import { useState } from 'react'

const empty = { id_ard: '', employee: '', qty: 1, location: '', purpose: '' }

export default function Usage({ store }) {
  const { db, usedQty } = store
  const [form, setForm] = useState(null)
  const [q, setQ] = useState('')
  const detail = id => db.details.find(d => d.id_ard === id)

  const rows = db.usage.filter(u =>
    [u.employee, u.location, u.purpose, detail(u.id_ard)?.nama_barang].join(' ').toLowerCase().includes(q.toLowerCase()))

  const sel = form && detail(Number(form.id_ard))
  const available = sel ? sel.qty - usedQty(sel.id_ard, form.id) : 0

  const submit = async e => {
    e.preventDefault()
    const qty = Number(form.qty)
    if (qty > available) return alert(`Qty melebihi stok tersedia (${available})`)
    if (await store.saveUsage({ ...form, id_ard: Number(form.id_ard), qty })) setForm(null)
  }
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  return (
    <>
      <div className="head">
        <h1>Inventory Assets Usage</h1>
        <button className="btn" onClick={() => setForm({ ...empty })}>+ Pemakaian</button>
      </div>
      <div className="filters">
        <input placeholder="Cari employee / lokasi / barang..." value={q} onChange={e => setQ(e.target.value)} />
      </div>
      <div className="card">
        <table>
          <thead>
            <tr><th>ID</th><th>Barang (ARD)</th><th>Employee</th><th>Qty</th><th>Location</th><th>Purpose</th><th></th></tr>
          </thead>
          <tbody>
            {rows.map(u => {
              const d = detail(u.id_ard)
              return (
                <tr key={u.id}>
                  <td>{u.id}</td>
                  <td>ARD-{u.id_ard} · {d?.nama_barang} <small className="muted">{d?.merk}</small></td>
                  <td>{u.employee}</td><td>{u.qty} {d?.unit}</td><td>{u.location}</td><td>{u.purpose}</td>
                  <td className="actions">
                    <button className="btn ghost small" onClick={() => setForm({ ...u })}>Edit</button>
                    <button className="btn danger small" onClick={() => confirm('Hapus data pemakaian ini?') && store.deleteUsage(u.id)}>Hapus</button>
                  </td>
                </tr>
              )
            })}
            {!rows.length && <tr><td colSpan={7} className="empty">Tidak ada data</td></tr>}
          </tbody>
        </table>
      </div>

      {form && (
        <div className="modal-bg" onClick={() => setForm(null)}>
          <form className="modal" onClick={e => e.stopPropagation()} onSubmit={submit}>
            <h2>{form.id ? `Edit Pemakaian #${form.id}` : 'Pemakaian Baru'}</h2>
            <label>Barang (ID ARD)
              <select required value={form.id_ard} onChange={e => set('id_ard', e.target.value)}>
                <option value="">-- pilih --</option>
                {db.details.map(d => (
                  <option key={d.id_ard} value={d.id_ard}>
                    ARD-{d.id_ard} · {d.nama_barang} ({d.merk}) - sisa {d.qty - usedQty(d.id_ard, form.id)}
                  </option>
                ))}
              </select>
            </label>
            <label>Employee<input required value={form.employee} onChange={e => set('employee', e.target.value)} /></label>
            <label>Qty {sel && <small className="muted">(tersedia {available} {sel.unit})</small>}
              <input type="number" min="1" required value={form.qty} onChange={e => set('qty', e.target.value)} />
            </label>
            <label>Location<input required value={form.location} onChange={e => set('location', e.target.value)} /></label>
            <label>Purpose<textarea value={form.purpose} onChange={e => set('purpose', e.target.value)} /></label>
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
