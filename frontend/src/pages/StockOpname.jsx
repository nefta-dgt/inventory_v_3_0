import { useState } from 'react'
import { CONDITIONS } from '../data/store'

const empty = () => ({ user_id: '', so_date: new Date().toISOString().slice(0, 10), sku_id: '', qty: 0, condition: 'Baik', location: '', pic: '' })
const fmtTs = ts => new Date(ts).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' })
const condClass = { Baik: 'green', 'Rusak Ringan': 'yellow', 'Rusak Berat': 'red', Hilang: 'red' }

export default function StockOpname({ store }) {
  const { db } = store
  const [form, setForm] = useState(null)
  const [q, setQ] = useState('')
  const [cond, setCond] = useState('')
  const [soDate, setSoDate] = useState('')

  const dates = [...new Set(db.opname.map(r => r.so_date))]
  const rows = db.opname.filter(r =>
    (!cond || r.condition === cond) &&
    (!soDate || r.so_date === soDate) &&
    [r.sku_id, r.item_name, r.location, r.pic].join(' ').toLowerCase().includes(q.toLowerCase()))

  const submit = async e => {
    e.preventDefault()
    if (await store.saveOpname({ ...form, qty: Number(form.qty) })) setForm(null)
  }
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  // Isi lokasi dari initial assets saat SKU dipilih (kalau masih kosong)
  const pickSku = sku_id => setForm(f => ({
    ...f,
    sku_id,
    location: f.location || db.initial.find(i => i.sku_id === sku_id)?.location || '',
  }))

  return (
    <>
      <div className="head">
        <h1>Stock Opname Assets</h1>
        <button className="btn" onClick={() => setForm(empty())}>+ Stock Opname</button>
      </div>
      <div className="filters">
        <input placeholder="Cari SKU / barang / lokasi / PIC..." value={q} onChange={e => setQ(e.target.value)} />
        <select value={soDate} onChange={e => setSoDate(e.target.value)}>
          <option value="">Semua tanggal SO</option>
          {dates.map(d => <option key={d}>{d}</option>)}
        </select>
        <select value={cond} onChange={e => setCond(e.target.value)}>
          <option value="">Semua kondisi</option>
          {CONDITIONS.map(c => <option key={c}>{c}</option>)}
        </select>
      </div>
      <div className="card">
        <table>
          <thead>
            <tr><th>SO Date</th><th>SKU ID</th><th>Item</th><th>Qty</th><th>Condition</th><th>Location</th><th>PIC</th><th>Foto</th><th>User</th><th>Timestamp</th><th></th></tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id}>
                <td>{r.so_date}</td><td><strong>{r.sku_id}</strong></td>
                <td>{r.item_name} <small className="muted">{r.merk}</small></td>
                <td>{r.qty} {r.unit}</td>
                <td><span className={`badge ${condClass[r.condition]}`}>{r.condition}</span></td>
                <td>{r.location}</td><td>{r.pic}</td>
                <td><div className="thumbs">{r.foto?.length ? r.foto.map(src => <a key={src} href={src} target="_blank" rel="noreferrer"><img className="thumb" src={src} alt="Foto" /></a>) : <span className="muted">-</span>}</div></td>
                <td>{r.user_name || '-'}</td>
                <td className="muted">{fmtTs(r.timestamp)}</td>
                <td className="actions">
                  <button className="btn ghost small" onClick={() => setForm({ ...r, user_id: r.user_id || '' })}>Edit</button>
                  <button className="btn danger small" onClick={() => confirm('Hapus data stock opname ini?') && store.deleteOpname(r.id)}>Hapus</button>
                </td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={11} className="empty">Tidak ada data</td></tr>}
          </tbody>
        </table>
      </div>

      {form && (
        <div className="modal-bg" onClick={() => setForm(null)}>
          <form className="modal" onClick={e => e.stopPropagation()} onSubmit={submit}>
            <h2>{form.id ? `Edit Stock Opname #${form.id}` : 'Stock Opname Baru'}</h2>
            <label>User
              <select value={form.user_id} onChange={e => set('user_id', e.target.value)}>
                <option value="">-- tidak ada --</option>
                {db.users.map(u => <option key={u.user_id} value={u.user_id}>{u.employee_name} ({u.username})</option>)}
              </select>
            </label>
            <label>SO Date<input type="date" required value={form.so_date} onChange={e => set('so_date', e.target.value)} /></label>
            <label>SKU
              <select required value={form.sku_id} onChange={e => pickSku(e.target.value)}>
                <option value="">-- pilih SKU --</option>
                {db.sku.map(s => (
                  <option key={s.sku_id} value={s.sku_id}>{s.sku_id} · {s.item_name}{s.serial_number ? ` (${s.serial_number})` : ''}</option>
                ))}
              </select>
            </label>
            <div className="grid">
              <label>Qty<input type="number" min="0" required value={form.qty} onChange={e => set('qty', e.target.value)} /></label>
              <label>Condition
                <select value={form.condition} onChange={e => set('condition', e.target.value)}>
                  {CONDITIONS.map(c => <option key={c}>{c}</option>)}
                </select>
              </label>
            </div>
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
