import { useState } from 'react'

const empty = { user_id: '', item_name: '', unit: 'unit', serial_number: '', merk: '', remarks: '', foto: null }
const fmtTs = ts => new Date(ts).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' })

export default function SkuAssets({ store }) {
  const { db } = store
  const [form, setForm] = useState(null)
  const [file, setFile] = useState(null)
  const [hapusFoto, setHapusFoto] = useState(false)
  const [preview, setPreview] = useState(null)
  const [q, setQ] = useState('')

  const rows = db.sku.filter(r =>
    [r.sku_id, r.item_name, r.serial_number, r.merk, r.remarks].join(' ').toLowerCase().includes(q.toLowerCase()))

  const open = row => {
    setForm(row ? { ...empty, ...row, user_id: row.user_id || '', serial_number: row.serial_number || '', merk: row.merk || '', remarks: row.remarks || '' } : { ...empty })
    setFile(null)
    setHapusFoto(false)
  }

  const submit = async e => {
    e.preventDefault()
    if (await store.saveSku(form, file, hapusFoto)) setForm(null)
  }
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))
  const shownFoto = file ? URL.createObjectURL(file) : (!hapusFoto && form?.foto)

  return (
    <>
      <div className="head">
        <h1>SKU Assets</h1>
        <button className="btn" onClick={() => open(null)}>+ SKU</button>
      </div>
      <div className="filters">
        <input placeholder="Cari SKU / barang / SN / merk..." value={q} onChange={e => setQ(e.target.value)} />
      </div>
      <div className="card">
        <table>
          <thead>
            <tr><th>Foto</th><th>SKU ID</th><th>Kategori</th><th>Item Name</th><th>Unit</th><th>Serial Number</th><th>Merk</th><th>Remarks</th><th>User</th><th>Timestamp</th><th></th></tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.sku_id}>
                <td>{r.foto
                  ? <img className="thumb" src={r.foto} alt={r.item_name} onClick={() => setPreview(r.foto)} />
                  : <div className="thumb empty-thumb">—</div>}</td>
                <td><strong>{r.sku_id}</strong></td>
                <td>{r.kategori_1 ? <>{r.kategori_1} <small className="muted">/ {r.kategori_2}</small></> : <span className="muted">-</span>}</td>
                <td>{r.item_name}</td><td>{r.unit}</td>
                <td>{r.serial_number || '-'}</td><td>{r.merk || '-'}</td><td>{r.remarks || '-'}</td>
                <td>{r.user_name || '-'}</td>
                <td className="muted">{fmtTs(r.timestamp)}</td>
                <td className="actions">
                  <button className="btn ghost small" onClick={() => open(r)}>Edit</button>
                  <button className="btn danger small" onClick={() => confirm(`Hapus ${r.sku_id} - ${r.item_name}?`) && store.deleteSku(r.sku_id)}>Hapus</button>
                </td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={11} className="empty">Tidak ada data</td></tr>}
          </tbody>
        </table>
      </div>

      {preview && (
        <div className="modal-bg" onClick={() => setPreview(null)}>
          <img className="preview-img" src={preview} alt="Foto aset" />
        </div>
      )}

      {form && (
        <div className="modal-bg" onClick={() => setForm(null)}>
          <form className="modal" onClick={e => e.stopPropagation()} onSubmit={submit}>
            <h2>{form.sku_id ? `Edit ${form.sku_id}` : 'SKU Baru'}</h2>
            {!form.sku_id && <small className="muted">SKU ID dibuat otomatis (AST-xxxxx)</small>}
            <label>User
              <select value={form.user_id} onChange={e => set('user_id', e.target.value)}>
                <option value="">-- tidak ada --</option>
                {db.users.map(u => <option key={u.user_id} value={u.user_id}>{u.employee_name} ({u.username})</option>)}
              </select>
            </label>
            <label>Item Name<input required value={form.item_name} onChange={e => set('item_name', e.target.value)} /></label>
            <div className="grid">
              <label>Unit<input required value={form.unit} onChange={e => set('unit', e.target.value)} /></label>
              <label>Merk<input value={form.merk} onChange={e => set('merk', e.target.value)} /></label>
            </div>
            <label>Serial Number<input value={form.serial_number} onChange={e => set('serial_number', e.target.value)} /></label>
            <label>Remarks<textarea value={form.remarks} onChange={e => set('remarks', e.target.value)} /></label>
            <label>Foto (jpg/png/webp, maks 5MB)
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => { setFile(e.target.files[0] || null); setHapusFoto(false) }} />
            </label>
            {shownFoto && (
              <div className="foto-edit">
                <img className="thumb big" src={shownFoto} alt="Foto" />
                {form.foto && !file && (
                  <button type="button" className="btn danger small" onClick={() => setHapusFoto(true)}>Hapus foto</button>
                )}
              </div>
            )}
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
