import { useEffect, useMemo, useRef, useState } from 'react'

// Tahap frontend: data masih contoh di memori. Akan diganti panggilan API saat backend dibuat.
interface Sku {
  sku_id: string
  sku_name: string
  category_code: string | null
  brand: string | null
  part_number: string | null
  uom: string
  unit_name: string | null
  is_active: boolean
  created_at: string
}

const CATEGORIES = [
  { code: 'ESBG', name: 'Bearing' },
  { code: 'HYBT', name: 'Hydraulic seal' },
  { code: 'ELKB', name: 'Elektrikal & kabel' },
  { code: 'OLPL', name: 'Oli & pelumas' },
  { code: 'FLTR', name: 'Filter' },
  { code: 'BAUT', name: 'Baut, mur & fastener' },
]
const UOMS = ['EA', 'PCS', 'SET', 'LTR', 'KG', 'MTR', 'ROLL', 'BOX']

// Data contoh sengaja dibuat ekstrem (teks sangat panjang, karakter khusus, field kosong,
// tanggal tepi, jumlah > 1 halaman) untuk menguji tampilan tabel, filter, dan paginasi.
const EXTREME: Sku[] = [
  { sku_id: 'ESBG-0012', sku_name: 'BEARING', category_code: 'ESBG', brand: null, part_number: null, uom: 'PCS', unit_name: null, is_active: false, created_at: '2026-09-15T02:53:00Z' },
  { sku_id: 'ESBG-0014', sku_name: 'BEARING', category_code: 'ESBG', brand: 'SKF', part_number: '6206 LLU', uom: 'PCS', unit_name: null, is_active: false, created_at: '2026-09-15T02:53:45Z' },
  { sku_id: 'HYBT-0008', sku_name: 'DOUBLE ACTING ( O-RING LUAR ) HBT100 x 115.1 x 6.3', category_code: 'HYBT', brand: null, part_number: null, uom: 'PCS', unit_name: null, is_active: true, created_at: '2026-09-07T17:11:20Z' },
  { sku_id: 'HYBT-0009', sku_name: 'ROD SEAL 45 x 55 x 7', category_code: 'HYBT', brand: 'NOK', part_number: null, uom: 'PCS', unit_name: 'Pieces', is_active: true, created_at: '2026-09-08T03:00:00Z' },
  { sku_id: 'HYBT-9999', sku_name: 'SEAL KIT LENGKAP UNTUK SILINDER HIDROLIK BOOM / ARM / BUCKET EXCAVATOR KOMATSU PC200-8 TERMASUK O-RING, BACKUP RING, DUST SEAL, ROD SEAL, PISTON SEAL DAN WEAR RING (ORIGINAL & AFTERMARKET CAMPUR)', category_code: 'HYBT', brand: 'KOMATSU GENUINE PARTS INDONESIA (PT. UNITED TRACTORS TBK)', part_number: '707-99-47570/707-99-47580/707-98-46280-ALT-REV.C', uom: 'SET', unit_name: 'Set lengkap', is_active: true, created_at: '2026-12-31T23:59:59Z' },
  { sku_id: 'ESBG-0001', sku_name: 'X', category_code: 'ESBG', brand: 'Y', part_number: '1', uom: 'EA', unit_name: null, is_active: true, created_at: '2000-01-01T00:00:00Z' },
  { sku_id: 'ELKB-0001', sku_name: 'KABEL NYY 4 x 2.5mm² "HITAM" — 1000V (merk: Supreme/Kabelindo) & <terminal> ½" Ø12', category_code: 'ELKB', brand: 'Supreme & Co.', part_number: '#NYY-4x2.5/1000V', uom: 'MTR', unit_name: 'Meter', is_active: true, created_at: '2026-02-29T00:00:00Z' },
  { sku_id: 'ELKB-0002', sku_name: 'KABELSCHUHVERBINDERABDECKUNGSKAPPENHALTERUNGSMONTAGEWERKZEUGSATZ', category_code: 'ELKB', brand: 'WÜRTH', part_number: 'ÄÖÜ-ß-0000000000000000000000000001', uom: 'SET', unit_name: null, is_active: false, created_at: '2026-06-15T12:00:00Z' },
  { sku_id: 'OLPL-0001', sku_name: '  oli mesin sae 15w-40   (huruf kecil + spasi ekstra)  ', category_code: 'OLPL', brand: 'shell rimula', part_number: '   ', uom: 'LTR', unit_name: 'Liter', is_active: true, created_at: '2026-11-30T16:59:59Z' },
  { sku_id: 'OLPL-0002', sku_name: 'GREASE 🛢️ EP2 – drum 180 kg (emoji test) 日本製 グリース', category_code: 'OLPL', brand: '出光 Idemitsu', part_number: 'EP-2/180', uom: 'KG', unit_name: 'Kilogram', is_active: true, created_at: '2026-10-01T00:00:00Z' },
  { sku_id: 'FLTR-0001', sku_name: "FILTER SOLAR 'O''BRIEN' ; DROP TABLE sku; --", category_code: 'FLTR', brand: "O'Brien", part_number: "'; --", uom: 'PCS', unit_name: null, is_active: true, created_at: '2026-01-01T00:00:00Z' },
  { sku_id: 'FLTR-0002', sku_name: 'FILTER UDARA', category_code: null, brand: null, part_number: null, uom: 'PCS', unit_name: null, is_active: true, created_at: '2026-08-17T08:00:00Z' },
  { sku_id: 'BAUT-0001', sku_name: 'BAUT M8x25 8.8 ZINC', category_code: 'BAUT', brand: null, part_number: null, uom: 'BOX', unit_name: 'Box isi 100', is_active: true, created_at: '2026-03-10T10:10:10Z' },
  { sku_id: 'BAUT-0002', sku_name: 'BAUT M8x25 8.8 ZINC', category_code: 'BAUT', brand: null, part_number: null, uom: 'PCS', unit_name: null, is_active: true, created_at: '2026-03-10T10:10:11Z' },
  { sku_id: 'BAUT-0003', sku_name: 'SELOTIP / LAKBAN HITAM 48mm', category_code: 'BAUT', brand: 'Nachi', part_number: '0000000000000000000000000000000000000000000000000000', uom: 'ROLL', unit_name: null, is_active: false, created_at: '1999-12-31T23:59:59Z' },
]

// Data massal: 120 SKU tambahan agar jumlah melewati 1 halaman (PAGE_SIZE 50).
const BULK: Sku[] = Array.from({ length: 120 }, (_, i) => {
  const cat = CATEGORIES[i % CATEGORIES.length].code
  const day = String((i % 28) + 1).padStart(2, '0')
  const month = String((i % 12) + 1).padStart(2, '0')
  return {
    sku_id: `${cat}-${String(100 + i).padStart(4, '0')}`,
    sku_name: `${CATEGORIES[i % CATEGORIES.length].name.toUpperCase()} TIPE ${String.fromCharCode(65 + (i % 26))}${i}${i % 7 === 0 ? ' — VARIAN DENGAN SPESIFIKASI TEKNIS YANG CUKUP PANJANG UNTUK MENGUJI TRUNCATE' : ''}`,
    category_code: i % 17 === 0 ? null : cat,
    brand: i % 3 === 0 ? null : ['SKF', 'NOK', 'FAG', 'Parker', 'Donaldson', 'Sakura', 'Shell'][i % 7],
    part_number: i % 4 === 0 ? null : `PN-${(i * 7919) % 100000}`,
    uom: UOMS[i % UOMS.length],
    unit_name: i % 5 === 0 ? 'Satuan custom' : null,
    is_active: i % 6 !== 0,
    created_at: `2026-${month}-${day}T0${i % 10}:00:00Z`,
  }
})

const SAMPLE: Sku[] = [...EXTREME, ...BULK]

const PAGE_SIZE = 50

type Form = Omit<Sku, 'sku_id' | 'created_at'>
const emptyForm: Form = { sku_name: '', category_code: CATEGORIES[0].code, brand: '', part_number: '', uom: 'EA', unit_name: '', is_active: true }

function nextId(list: Sku[], cat: string) {
  const max = list
    .filter((s) => s.sku_id.startsWith(cat + '-'))
    .reduce((m, s) => Math.max(m, Number(s.sku_id.split('-')[1]) || 0), 0)
  return `${cat}-${String(max + 1).padStart(4, '0')}`
}

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })

const inputCls =
  'w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-900'
const filterCls = inputCls.replace('w-full ', '')

function RowMenu({ sku, onEdit, onToggle, onDelete }: { sku: Sku; onEdit: () => void; onToggle: () => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])
  const item = 'block w-full px-4 py-2 text-left text-sm text-slate-200 hover:bg-slate-800'
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-label={`Aksi ${sku.sku_id}`} onClick={() => setOpen((o) => !o)} className="rounded-md px-2 py-0.5 text-slate-400 hover:bg-slate-800">⋯</button>
      {open && (
        <div className="absolute right-0 z-20 mt-1 w-36 overflow-hidden rounded-lg border border-slate-700 bg-slate-900 py-1 shadow-xl">
          <button type="button" className={item} onClick={() => { setOpen(false); onEdit() }}>Ubah</button>
          <button type="button" className={item} onClick={() => { setOpen(false); onToggle() }}>{sku.is_active ? 'Nonaktifkan' : 'Aktifkan'}</button>
          <button type="button" className={`${item} text-red-400`} onClick={() => { setOpen(false); onDelete() }}>Hapus</button>
        </div>
      )}
    </div>
  )
}

function SkuModal({ editing, initial, previewId, onClose, onSave }: {
  editing: Sku | null
  initial: Form
  previewId: (cat: string) => string
  onClose: () => void
  onSave: (f: Form) => void
}) {
  const [f, setF] = useState<Form>(initial)
  const [err, setErr] = useState('')
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => ({ ...p, [k]: v }))
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!f.sku_name.trim()) return setErr('Nama barang wajib diisi')
    if (!f.category_code) return setErr('Kategori wajib dipilih')
    onSave({ ...f, sku_name: f.sku_name.trim() })
  }
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [onClose])
  const label = 'mb-1 block text-xs font-semibold text-slate-400'
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form onSubmit={submit} className="w-full max-w-xl rounded-xl border border-slate-800 bg-slate-900 p-5 shadow-xl">
        <h3 className="mb-4 text-base font-bold text-slate-100">{editing ? 'Ubah SKU' : 'SKU baru'}</h3>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={label}>Kategori *</label>
            <select className={inputCls} value={f.category_code ?? ''} disabled={!!editing} onChange={(e) => set('category_code', e.target.value)}>
              {CATEGORIES.map((c) => <option key={c.code} value={c.code}>{c.code} — {c.name}</option>)}
            </select>
          </div>
          <div>
            <label className={label}>ID SKU</label>
            <div className="rounded-lg bg-slate-800 px-3 py-2 font-mono text-slate-200 text-sm">
              {editing ? editing.sku_id : <>{previewId(f.category_code ?? '')} <span className="text-slate-500">(otomatis)</span></>}
            </div>
          </div>
        </div>
        <div className="mt-3">
          <label className={label}>Nama barang *</label>
          <input className={inputCls} value={f.sku_name} onChange={(e) => set('sku_name', e.target.value)} autoFocus />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div><label className={label}>Merek</label><input className={inputCls} value={f.brand ?? ''} onChange={(e) => set('brand', e.target.value)} /></div>
          <div><label className={label}>Part number</label><input className={inputCls} value={f.part_number ?? ''} onChange={(e) => set('part_number', e.target.value)} /></div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div>
            <label className={label}>UoM *</label>
            <select className={inputCls} value={f.uom} onChange={(e) => set('uom', e.target.value)}>
              {UOMS.map((u) => <option key={u}>{u}</option>)}
            </select>
          </div>
          <div><label className={label}>Nama satuan</label><input className={inputCls} value={f.unit_name ?? ''} onChange={(e) => set('unit_name', e.target.value)} placeholder="mis. Pieces" /></div>
        </div>
        <label className="mt-4 flex items-center gap-2 text-sm text-slate-300">
          <input type="checkbox" checked={f.is_active} onChange={(e) => set('is_active', e.target.checked)} /> Aktif (muncul di form PR/PO)
        </label>
        {err && <p className="mt-3 rounded-lg bg-red-950 px-3 py-2 text-sm text-red-300">{err}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm text-slate-200 hover:bg-slate-800">Batal</button>
          <button type="submit" className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-emerald-950 hover:bg-emerald-400">Simpan</button>
        </div>
      </form>
    </div>
  )
}

export default function SkuListPage() {
  const [skus, setSkus] = useState<Sku[]>(SAMPLE)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState<'all' | 'active' | 'inactive'>('active')
  const [page, setPage] = useState(1)
  const [modal, setModal] = useState<{ editing: Sku | null } | null>(null)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return skus.filter((s) =>
      (status === 'all' || (status === 'active' ? s.is_active : !s.is_active)) &&
      (!category || s.category_code === category) &&
      (!q || [s.sku_id, s.sku_name, s.brand, s.part_number].some((v) => v && v.toLowerCase().includes(q))),
    )
  }, [skus, search, category, status])

  useEffect(() => setPage(1), [search, category, status])
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const save = (f: Form) => {
    const clean = { ...f, brand: f.brand || null, part_number: f.part_number || null, unit_name: f.unit_name || null }
    if (modal?.editing) {
      const id = modal.editing.sku_id
      setSkus((l) => l.map((s) => (s.sku_id === id ? { ...s, ...clean } : s)))
    } else {
      setSkus((l) => [{ ...clean, sku_id: nextId(l, f.category_code ?? ''), created_at: new Date().toISOString() }, ...l])
    }
    setModal(null)
  }
  const remove = (s: Sku) => {
    if (confirm(`Hapus SKU ${s.sku_id}? Tindakan ini tidak bisa dibatalkan.`)) setSkus((l) => l.filter((x) => x.sku_id !== s.sku_id))
  }
  const toggle = (s: Sku) => setSkus((l) => l.map((x) => (x.sku_id === s.sku_id ? { ...x, is_active: !x.is_active } : x)))

  const th = 'px-4 py-3'
  const td = 'px-4 py-3 align-middle'
  const dash = <span className="text-slate-600">-</span>

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-slate-100">Master SKU</h2>
          <p className="text-sm text-slate-400">Daftar barang yang dipakai di PR, PO, dan stok · {skus.length.toLocaleString('id-ID')} SKU</p>
        </div>
        <button type="button" onClick={() => setModal({ editing: null })} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-emerald-950 hover:bg-emerald-400">+ SKU baru</button>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
        <div className="flex flex-wrap gap-2 border-b border-slate-800 p-3">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari ID, nama, merek, part number..." className={`${filterCls} min-w-60 flex-1`} />
          <select value={category} onChange={(e) => setCategory(e.target.value)} className={`${filterCls}`}>
            <option value="">Semua kategori</option>
            {CATEGORIES.map((c) => <option key={c.code} value={c.code}>{c.code} — {c.name}</option>)}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className={`${filterCls}`}>
            <option value="active">Aktif</option>
            <option value="inactive">Nonaktif</option>
            <option value="all">Semua status</option>
          </select>
        </div>

        {rows.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-slate-400">Tidak ada SKU yang cocok.</p>
        ) : (
          <div className="max-h-[calc(100vh-20rem)] overflow-auto">
            <table className="w-full border-collapse text-sm">
              <thead className="sticky top-0 z-10 bg-slate-900 shadow-[0_1px_0_0_rgb(30_41_59)]">
                <tr className="border-b border-slate-800 bg-slate-900 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className={th}>ID SKU</th><th className={th}>Nama Barang</th><th className={th}>Kategori</th><th className={th}>Merek</th>
                  <th className={th}>Part No.</th><th className={th}>UoM</th><th className={th}>Status</th><th className={th}>Dibuat</th><th className={th}></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {rows.map((s) => (
                  <tr key={s.sku_id} className="transition hover:bg-slate-800/60">
                    <td className={`${td} font-mono text-xs font-semibold text-emerald-400`}>{s.sku_id}</td>
                    <td className={`${td} max-w-md truncate font-semibold text-slate-100`} title={s.sku_name}>{s.sku_name}</td>
                    <td className={`${td} text-slate-300`}>{s.category_code ?? dash}</td>
                    <td className={`${td} text-slate-300`}>{s.brand ?? dash}</td>
                    <td className={`${td} font-mono text-xs text-slate-300`}>{s.part_number ?? dash}</td>
                    <td className={`${td} text-slate-300`}>{s.uom}</td>
                    <td className={td}>
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${s.is_active ? 'bg-emerald-900/60 text-emerald-300' : 'bg-slate-800 text-slate-400'}`}>
                        {s.is_active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className={`${td} whitespace-nowrap text-slate-400`}>{fmtDate(s.created_at)}</td>
                    <td className={`${td} text-right`}>
                      <RowMenu sku={s} onEdit={() => setModal({ editing: s })} onToggle={() => toggle(s)} onDelete={() => remove(s)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between px-4 py-2.5 text-xs text-slate-400">
          <span>
            {filtered.length === 0 ? '0' : `${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, filtered.length)}`} dari {filtered.length.toLocaleString('id-ID')}
          </span>
          <div className="flex gap-1">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded border border-slate-700 px-2 py-0.5 disabled:opacity-40">‹</button>
            <span className="px-2 py-0.5">{page} / {pages}</span>
            <button type="button" disabled={page >= pages} onClick={() => setPage((p) => p + 1)} className="rounded border border-slate-700 px-2 py-0.5 disabled:opacity-40">›</button>
          </div>
        </div>
      </div>

      {modal && (
        <SkuModal
          editing={modal.editing}
          initial={modal.editing ? { ...modal.editing } : emptyForm}
          previewId={(cat) => nextId(skus, cat)}
          onClose={() => setModal(null)}
          onSave={save}
        />
      )}
    </div>
  )
}
