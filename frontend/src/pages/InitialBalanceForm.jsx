import { useEffect, useRef, useState } from 'react'
import Combobox from '../components/Combobox'
import { api, CONDITIONS } from '../data/store'

const UNITS = ['unit', 'pcs', 'set', 'pasang', 'meter', 'batang', 'liter', 'rim']
const COND_ICON = { Baik: '✓', 'Rusak Ringan': '!', 'Rusak Berat': '✕', Hilang: '?' }
const MAX_FOTO = 5

const today = () => new Date().toISOString().slice(0, 10)
const emptyForm = () => ({
  kategori1: '', kategori2: '', nama_barang: '', unit: 'unit',
  date: today(), qty: 1, condition: 'Baik', location: '', pic: '',
})

// Data riwayat -> isi form (mode edit)
const fromRow = r => ({
  kategori1: r.kategori_1_nama || r.kategori_1 || '', kategori2: r.kategori_2_nama || r.kategori_2 || '',
  nama_barang: r.nama_barang, unit: r.unit, date: r.date, qty: r.qty, condition: r.condition,
  location: r.location, pic: r.pic,
})

// editing = baris riwayat yang diedit (null = tambah baru); onDone dipanggil setelah edit tersimpan / batal
export default function InitialBalanceForm({ store, editing = null, onDone }) {
  const isEdit = !!editing
  const [f, setF] = useState(() => (editing ? fromRow(editing) : emptyForm()))
  const [photos, setPhotos] = useState([]) // foto baru: { file, url }
  const [keep, setKeep] = useState(() => editing?.foto || []) // foto lama yang dipertahankan (mode edit)
  const [errors, setErrors] = useState({})
  const [toast, setToast] = useState(null)
  const [saved, setSaved] = useState(null) // { sku_id, stock_opname_id }
  const [saving, setSaving] = useState(false)
  const fileRef = useRef()
  const [kategori, setKategori] = useState([]) // [{ kode, nama, sub: [{ kode, nama }] }]
  const [preview, setPreview] = useState(null) // { sku_id, kategori_1, kategori_2 } dari backend

  const loadKategori = () => fetch('/api/kategori').then(r => r.json()).then(setKategori).catch(() => {})
  useEffect(() => { loadKategori() }, [])

  // Kategori bisa diketik bebas: cocokkan ke kode / nama yang sudah ada
  const match = (list, text) => {
    const t = text.trim().toLowerCase()
    return t ? list.find(k => k.kode.toLowerCase() === t || k.nama.toLowerCase() === t) : undefined
  }
  const sub = match(kategori, f.kategori1)?.sub || []

  // Preview kode kategori + nomor SKU (debounce supaya tidak request tiap ketikan)
  const k1 = f.kategori1.trim()
  const k2 = f.kategori2.trim()
  useEffect(() => {
    if (!k1 || !k2) return
    let cancel = false
    const t = setTimeout(() => {
      fetch(`/api/sku-next?k1=${encodeURIComponent(k1)}&k2=${encodeURIComponent(k2)}`)
        .then(r => (r.ok ? r.json() : null)).then(r => !cancel && setPreview(r)).catch(() => {})
    }, 300)
    return () => { cancel = true; clearTimeout(t) }
  }, [k1, k2, saved])

  const current = preview && k1 && k2 ? preview : null
  // Mode edit: kalau kategori tidak berubah, nomor SKU tetap
  const sameKategori = isEdit && current
    && current.kategori_1.kode === editing.kategori_1 && current.kategori_2.kode === editing.kategori_2
  const shownSku = sameKategori ? editing.sku_id : current?.sku_id
  const totalFoto = keep.length + photos.length

  const set = (k, v) => {
    setF(prev => {
      const next = { ...prev, [k]: v }
      // Nama barang ikut kategori II selama belum diubah manual
      if (k === 'kategori2') {
        const nameOf = txt => match(sub, txt)?.nama || txt.trim()
        if (!prev.nama_barang.trim() || prev.nama_barang === nameOf(prev.kategori2)) next.nama_barang = nameOf(v)
      }
      return next
    })
    setErrors(e => ({ ...e, [k]: undefined, ...(k === 'kategori2' ? { nama_barang: undefined } : {}) }))
  }

  const addPhotos = files => {
    const list = [...files].filter(file => /^image\//.test(file.type)).slice(0, MAX_FOTO - totalFoto)
    setPhotos(p => [...p, ...list.map(file => ({ file, url: URL.createObjectURL(file) }))])
    fileRef.current.value = ''
  }
  const removePhoto = i => {
    URL.revokeObjectURL(photos[i].url)
    setPhotos(p => p.filter((_, j) => j !== i))
  }

  const validate = () => {
    const e = {}
    if (!f.kategori1.trim()) e.kategori1 = 'Wajib diisi'
    if (!f.kategori2.trim()) e.kategori2 = 'Wajib diisi'
    if (!f.nama_barang.trim()) e.nama_barang = 'Nama barang wajib diisi'
    if (!f.date) e.date = 'Tanggal wajib diisi'
    if (!(Number(f.qty) >= 0)) e.qty = 'Qty tidak valid'
    if (!f.location.trim()) e.location = 'Lokasi wajib diisi'
    if (!f.pic.trim()) e.pic = 'PIC wajib diisi'
    return e
  }

  const submit = async e => {
    e.preventDefault()
    if (saving) return
    const errs = validate()
    setErrors(errs)
    if (Object.keys(errs).length) {
      navigator.vibrate?.(60)
      document.querySelector(`[name="${Object.keys(errs)[0]}"]`)?.focus()
      return
    }
    const fd = new FormData()
    fd.append('kategori_1', f.kategori1)
    fd.append('kategori_2', f.kategori2)
    for (const k of ['nama_barang', 'unit', 'date', 'qty', 'condition', 'location', 'pic']) fd.append(k, f[k])
    photos.forEach(p => fd.append('foto', p.file))
    if (isEdit) fd.append('foto_keep', JSON.stringify(keep))

    setSaving(true)
    try {
      if (isEdit) {
        const res = await api(`/initial-balance/${editing.id}`, { method: 'PUT', body: fd })
        navigator.vibrate?.([30, 40, 30])
        onDone?.(res)
        return
      }
      const res = await store.saveInitialBalance(fd)
      navigator.vibrate?.([30, 40, 30])
      reset()
      setSaved(res)
      loadKategori() // kategori baru langsung muncul di pilihan
      showToast(`Tersimpan ✓ ${res.sku_id}`)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      navigator.vibrate?.(120)
      showToast(`Gagal menyimpan: ${err.message}`)
    } finally {
      setSaving(false)
    }
  }

  const reset = () => {
    if (isEdit) {
      setF(fromRow(editing))
      setKeep(editing.foto || [])
    } else setF(emptyForm())
    photos.forEach(p => URL.revokeObjectURL(p.url))
    setPhotos([])
    setErrors({})
    setSaved(null)
  }

  const showToast = msg => {
    setToast(msg)
    setTimeout(() => setToast(null), 2600)
  }

  const err = k => errors[k] && <span className="field-err">{errors[k]}</span>

  return (
    <form className="ib-form" onSubmit={submit} noValidate>
      {!isEdit && (
        <div className="ib-head">
          <h1>Form Initial Balance</h1>
        </div>
      )}

      {saved && (
        <div className="success-card">
          <span className="success-ic">✓</span>
          <div>
            <strong>Tersimpan: {saved.sku_id}</strong>
          </div>
          <button type="button" className="icon-close" aria-label="Tutup" onClick={() => setSaved(null)}>✕</button>
        </div>
      )}

      {/* ---------- New SKU ---------- */}
      <section className="ib-card">
        <div className="ib-card-title">
          <span className="step">1</span>
          <h2>New SKU</h2>
        </div>

        <div className="field">
          <label>SKU</label>
          <div className={`sku-chip ${shownSku ? '' : 'pending'}`}>{shownSku || '—'}</div>
        </div>

        <div className="field-row">
          <div className="field">
            <label htmlFor="kategori1">Kategori I <KodeTag k={current?.kategori_1} /></label>
            <Combobox id="kategori1" name="kategori1" invalid={!!errors.kategori1} value={f.kategori1} onChange={v => set('kategori1', v)}
              options={kategori.map(k => ({ value: k.nama, hint: k.kode }))} />
            {err('kategori1')}
          </div>
          <div className="field">
            <label htmlFor="kategori2">Kategori II <KodeTag k={current?.kategori_2} /></label>
            <Combobox id="kategori2" name="kategori2" invalid={!!errors.kategori2} value={f.kategori2} onChange={v => set('kategori2', v)}
              options={sub.map(k => ({ value: k.nama, hint: k.kode }))} />
            {err('kategori2')}
          </div>
        </div>

        <div className="field">
          <label htmlFor="nama_barang">Nama Barang</label>
          <input id="nama_barang" name="nama_barang" className={errors.nama_barang ? 'invalid' : ''} placeholder="cth. Laptop Lenovo ThinkPad E14" value={f.nama_barang} onChange={e => set('nama_barang', e.target.value)} autoComplete="off" />
          {err('nama_barang')}
        </div>

        <div className="field">
          <label>Unit</label>
          <div className="chips">
            {UNITS.map(u => (
              <button type="button" key={u} className={`chip ${f.unit === u ? 'active' : ''}`} onClick={() => set('unit', u)}>{u}</button>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Stock Opname ---------- */}
      <section className="ib-card">
        <div className="ib-card-title">
          <span className="step">2</span>
          <h2>Stock Opname</h2>
        </div>

        <div className="field-row">
          <div className="field">
            <label htmlFor="date">Date</label>
            <input id="date" name="date" type="date" className={errors.date ? 'invalid' : ''} value={f.date} onChange={e => set('date', e.target.value)} />
            {err('date')}
          </div>
          <div className="field">
            <label>SKU ID</label>
            <input value={shownSku || '—'} disabled />
          </div>
        </div>

        <div className="field">
          <label htmlFor="qty">Qty {f.unit && <span className="muted">({f.unit})</span>}</label>
          <div className="stepper">
            <button type="button" aria-label="Kurangi" onClick={() => set('qty', Math.max(0, Number(f.qty) - 1))}>−</button>
            <input id="qty" name="qty" type="number" inputMode="numeric" min="0" value={f.qty} onChange={e => set('qty', e.target.value)} />
            <button type="button" aria-label="Tambah" onClick={() => set('qty', Number(f.qty) + 1)}>＋</button>
          </div>
          {err('qty')}
        </div>

        <div className="field">
          <label>Condition</label>
          <div className="segmented">
            {CONDITIONS.map(c => (
              <button type="button" key={c} className={`seg ${f.condition === c ? 'active' : ''} c-${c.split(' ')[0].toLowerCase()}${c === 'Rusak Berat' ? '-berat' : ''}`} onClick={() => set('condition', c)}>
                <span className="seg-ic">{COND_ICON[c]}</span>{c}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label htmlFor="location">Location</label>
          <Combobox id="location" name="location" invalid={!!errors.location} value={f.location} onChange={v => set('location', v)} newLabel="Pakai"
            options={[...new Set(store.db.initial.map(i => i.location))].map(l => ({ value: l }))} />
          {err('location')}
        </div>

        <div className="field">
          <label htmlFor="pic">PIC</label>
          <input id="pic" name="pic" className={errors.pic ? 'invalid' : ''} value={f.pic} onChange={e => set('pic', e.target.value)} autoComplete="off" />
          {err('pic')}
        </div>

        <div className="field">
          <label>Photo <span className="muted">({totalFoto}/{MAX_FOTO})</span></label>
          <div className="photo-grid">
            {keep.map(url => (
              <div className="photo" key={url}>
                <img src={url} alt="Foto" />
                <button type="button" aria-label="Hapus foto" onClick={() => setKeep(k => k.filter(x => x !== url))}>✕</button>
              </div>
            ))}
            {photos.map((p, i) => (
              <div className="photo" key={p.url}>
                <img src={p.url} alt={`Foto ${i + 1}`} />
                <button type="button" aria-label="Hapus foto" onClick={() => removePhoto(i)}>✕</button>
              </div>
            ))}
            {totalFoto < MAX_FOTO && (
              <label className="photo-add">
                <input ref={fileRef} type="file" accept="image/*" capture="environment" multiple onChange={e => addPhotos(e.target.files)} />
                <span className="plus">＋</span>
                <span>Add photo</span>
              </label>
            )}
          </div>
        </div>
      </section>

      <div className="ib-actions">
        {isEdit
          ? <button type="button" className="btn ghost lg" onClick={() => onDone?.(null)} disabled={saving}>Batal</button>
          : <button type="button" className="btn ghost lg" onClick={reset} disabled={saving}>Reset</button>}
        <button type="submit" className="btn lg" disabled={saving}>
          {saving ? <><span className="spinner" /> Menyimpan...</> : isEdit ? 'Simpan Perubahan' : 'Simpan'}
        </button>
      </div>

      {toast && <div className="toast">{toast}</div>}
    </form>
  )
}

// Kode kategori hasil pencocokan / singkatan otomatis
function KodeTag({ k }) {
  if (!k) return null
  return <span className={`kode-tag ${k.baru ? 'new' : ''}`}>{k.kode}{k.baru && ' · baru'}</span>
}
