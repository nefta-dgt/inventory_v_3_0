import { useCallback, useEffect, useState } from 'react'
import { api } from '../data/store'
import InitialBalanceForm from './InitialBalanceForm'

const condClass = { Baik: 'green', 'Rusak Ringan': 'yellow', 'Rusak Berat': 'red', Hilang: 'grey' }
const fmtDate = d => new Date(`${d}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
const fmtTs = ts => new Date(ts).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export default function InitialBalanceHistory({ store }) {
  const [rows, setRows] = useState(null)
  const [error, setError] = useState(null)
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState(null)
  const [confirmDel, setConfirmDel] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [preview, setPreview] = useState(null)
  const [toast, setToast] = useState(null)

  const load = useCallback(() => api('/initial-balance').then(setRows).catch(e => setError(e.message)), [])
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load() }, [load])

  const showToast = msg => {
    setToast(msg)
    setTimeout(() => setToast(null), 2600)
  }

  const filtered = (rows || []).filter(r =>
    [r.sku_id, r.nama_barang, r.kategori_1_nama, r.kategori_2_nama, r.location, r.pic, r.condition]
      .join(' ').toLowerCase().includes(q.trim().toLowerCase()))

  const doDelete = async () => {
    setDeleting(true)
    try {
      await api(`/initial-balance/${confirmDel.id}`, { method: 'DELETE' })
      navigator.vibrate?.(40)
      showToast(`Dihapus: ${confirmDel.sku_id}`)
      setConfirmDel(null)
      load()
    } catch (e) {
      showToast(`Gagal menghapus: ${e.message}`)
    } finally {
      setDeleting(false)
    }
  }

  const onEdited = res => {
    setEditing(null)
    if (res) {
      showToast(`Tersimpan ✓ ${res.sku_id}`)
      load()
    }
  }

  return (
    <div className="hist">
      <div className="hist-search">
        <input type="search" placeholder="Cari SKU, barang, lokasi, PIC..." value={q} onChange={e => setQ(e.target.value)} />
        {rows && <span className="hist-count">{filtered.length}</span>}
      </div>

      {error && <div className="alert">{error}</div>}
      {!rows && !error && <div className="skeleton-wrap">{[1, 2, 3].map(i => <div key={i} className="skeleton" />)}</div>}
      {rows && !filtered.length && <div className="hist-empty">{rows.length ? 'Tidak ditemukan' : 'Belum ada data'}</div>}

      <div className="hist-list">
        {filtered.map(r => (
          <article className="hist-card" key={r.id}>
            <div className="hist-top">
              <span className="hist-sku">{r.sku_id}</span>
              <span className={`badge ${condClass[r.condition]}`}>{r.condition}</span>
            </div>
            <h3 className="hist-name">{r.nama_barang}</h3>
            <div className="hist-kat">{r.kategori_1_nama || r.kategori_1} › {r.kategori_2_nama || r.kategori_2}</div>

            <dl className="hist-meta">
              <div><dt>Qty</dt><dd>{r.qty} {r.unit}</dd></div>
              <div><dt>Tanggal</dt><dd>{fmtDate(r.date)}</dd></div>
              <div><dt>Lokasi</dt><dd>{r.location}</dd></div>
              <div><dt>PIC</dt><dd>{r.pic}</dd></div>
            </dl>

            {r.foto.length > 0 && (
              <div className="hist-photos">
                {r.foto.map(src => (
                  <button type="button" key={src} onClick={() => setPreview(src)}><img src={src} alt="Foto" loading="lazy" /></button>
                ))}
              </div>
            )}

            <div className="hist-foot">
              <span className="muted">{fmtTs(r.timestamp)}</span>
              <div className="hist-actions">
                <button type="button" className="btn ghost small" onClick={() => setEditing(r)}>Edit</button>
                <button type="button" className="btn danger small" onClick={() => setConfirmDel(r)}>Hapus</button>
              </div>
            </div>
          </article>
        ))}
      </div>

      {editing && (
        <div className="modal-bg" onClick={() => setEditing(null)}>
          <div className="modal wide edit-modal" onClick={e => e.stopPropagation()}>
            <div className="edit-head">
              <h2>Edit {editing.sku_id}</h2>
              <button type="button" className="icon-close" aria-label="Tutup" onClick={() => setEditing(null)}>✕</button>
            </div>
            <InitialBalanceForm store={store} editing={editing} onDone={onEdited} />
          </div>
        </div>
      )}

      {confirmDel && (
        <div className="modal-bg" onClick={() => !deleting && setConfirmDel(null)}>
          <div className="modal confirm" onClick={e => e.stopPropagation()}>
            <div className="confirm-ic">!</div>
            <h2>Hapus {confirmDel.sku_id}?</h2>
            <p className="muted">{confirmDel.nama_barang} · {confirmDel.qty} {confirmDel.unit}</p>
            <div className="modal-actions">
              <button type="button" className="btn ghost" onClick={() => setConfirmDel(null)} disabled={deleting}>Batal</button>
              <button type="button" className="btn btn-danger" onClick={doDelete} disabled={deleting}>
                {deleting ? <><span className="spinner" /> Menghapus...</> : 'Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}

      {preview && (
        <div className="modal-bg" onClick={() => setPreview(null)}>
          <img className="preview-img" src={preview} alt="Foto" />
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}
