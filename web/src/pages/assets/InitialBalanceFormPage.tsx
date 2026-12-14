import { useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { useAuth } from '../../auth'
import Combobox from './Combobox'
import Modal from './Modal'
import {
  AVAILABILITY,
  CONDITIONS,
  conditionClass,
  errorText,
  matchKategori,
  previewSku,
  saveInitialBalance,
  saveInitialBalanceExisting,
  UNITS,
  useAssets,
} from './data'
import type { Availability, Condition, KodeInfo } from './data'

// Form Initial Stock: pilih SKU yang sudah ada atau tambahkan SKU baru, lalu catat initial stock + movement-nya.
// Mengikuti docs/mockup/mockup-stock-opname-form.html (iterasi terakhir).
const MAX_FOTO = 5
const FOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const today = () => new Date().toISOString().slice(0, 10)

interface SkuDraft {
  kategori1: string
  kategori2: string
  nama_barang: string
  unit: string
  serial_number: string
  merk: string
  remarks: string
}
const emptySkuDraft = (): SkuDraft => ({
  kategori1: '',
  kategori2: '',
  nama_barang: '',
  unit: 'unit',
  serial_number: '',
  merk: '',
  remarks: '',
})

const emptyForm = () => ({
  date: today(),
  location: '',
  qty: 1,
  availability: 'In Use' as Availability,
  assigned_to: '',
  condition: 'Baik' as Condition,
  qty2: 1,
  remarks: '',
})
type Form = ReturnType<typeof emptyForm>

export const inputClass = (invalid?: boolean) =>
  `w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-amber-200 ${
    invalid ? 'border-rose-400' : 'border-slate-300 focus:border-amber-400'
  }`

export default function InitialBalanceFormPage() {
  const db = useAssets()
  const { user } = useAuth()
  const [f, setF] = useState<Form>(emptyForm)
  const [photos, setPhotos] = useState<{ url: string; file: File }[]>([])
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({})
  const [saved, setSaved] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const [skuQuery, setSkuQuery] = useState('')
  const [skuDraft, setSkuDraft] = useState<SkuDraft | null>(null)
  const [skuModal, setSkuModal] = useState(false)

  const existingSku = db.sku.find((s) => s.sku_id.toLowerCase() === skuQuery.trim().toLowerCase())
  const chosenNew = !!skuDraft
  const chosenExisting = !chosenNew && !!existingSku
  const skuPreview = skuDraft ? previewSku(skuDraft.kategori1, skuDraft.kategori2, db) : null

  const clearSku = () => {
    setSkuQuery('')
    setSkuDraft(null)
  }

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setF((prev) => ({ ...prev, [k]: v }))
    setErrors((e) => ({ ...e, [k]: undefined }))
  }

  const addPhotos = (files: FileList | null) => {
    const list = [...(files ?? [])].filter((file) => FOTO_TYPES.includes(file.type)).slice(0, MAX_FOTO - photos.length)
    setPhotos((p) => [...p, ...list.map((file) => ({ file, url: URL.createObjectURL(file) }))])
    if (fileRef.current) fileRef.current.value = ''
  }

  const validate = () => {
    const e: typeof errors = {}
    if (!f.date) e.date = 'Tanggal wajib diisi'
    if (!f.location.trim()) e.location = 'Lokasi/gudang wajib diisi'
    if (!Number.isInteger(Number(f.qty)) || Number(f.qty) <= 0) e.qty = 'Qty harus bilangan bulat lebih dari 0'
    // Availability "Stock": tidak perlu isi apa pun di Assets Movement.
    if (f.availability !== 'Stock' && (!Number.isInteger(Number(f.qty2)) || Number(f.qty2) <= 0))
      e.qty2 = 'Qty harus bilangan bulat lebih dari 0'
    return e
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setFailed(null)
    if (!chosenNew && !chosenExisting) {
      setFailed('Pilih SKU yang sudah ada, atau tambahkan SKU baru terlebih dahulu.')
      return
    }
    const errs = validate()
    setErrors(errs)
    if (Object.keys(errs).length) {
      document.getElementById(Object.keys(errs)[0])?.focus()
      return
    }
    if (saving) return
    setSaving(true)
    setSaved(null)
    const movement =
      f.availability === 'Stock'
        ? { availability: f.availability }
        : {
            availability: f.availability,
            assigned_to: f.assigned_to,
            movement_qty: Number(f.qty2),
            movement_remarks: f.remarks,
          }
    try {
      const sku = chosenExisting
        ? await saveInitialBalanceExisting(
            {
              sku_id: existingSku!.sku_id,
              date: f.date,
              qty: Number(f.qty),
              condition: f.availability === 'In Use' ? f.condition : 'Baik',
              location: f.location,
              pic: user?.name || f.assigned_to || '-',
              ...movement,
            },
            photos.map((p) => p.file),
          )
        : await saveInitialBalance(
            {
              kategori1: skuDraft!.kategori1,
              kategori2: skuDraft!.kategori2,
              nama_barang: skuDraft!.nama_barang,
              unit: skuDraft!.unit,
              serial_number: skuDraft!.serial_number,
              merk: skuDraft!.merk,
              remarks: skuDraft!.remarks,
              date: f.date,
              qty: Number(f.qty),
              condition: f.availability === 'In Use' ? f.condition : 'Baik',
              location: f.location,
              pic: user?.name || f.assigned_to || '-',
              ...movement,
            },
            photos.map((p) => p.file),
          )
      photos.forEach((p) => URL.revokeObjectURL(p.url))
      setF(emptyForm())
      clearSku()
      setPhotos([])
      setSaved(sku)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      setFailed(errorText(err))
    } finally {
      setSaving(false)
    }
  }

  const reset = () => {
    photos.forEach((p) => URL.revokeObjectURL(p.url))
    setF(emptyForm())
    clearSku()
    setPhotos([])
    setErrors({})
    setSaved(null)
    setFailed(null)
  }

  return (
    <form onSubmit={submit} noValidate className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Initial Stock Assets</h1>
        <p className="mt-1 text-sm text-slate-500">
          Catat initial stock aset. Pilih SKU yang sudah ada, atau tambahkan SKU baru.
        </p>
      </div>

      {saved && (
        <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-500 text-white">✓</span>
          <span>
            Tersimpan: <strong className="font-mono">{saved}</strong>
          </span>
          <button type="button" aria-label="Tutup" className="ml-auto text-emerald-700" onClick={() => setSaved(null)}>
            ✕
          </button>
        </div>
      )}

      <Card step={1} title="SKU">
        {!chosenNew && !chosenExisting && (
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[220px] flex-1">
              <label htmlFor="sku-query" className="mb-1.5 block text-sm font-medium text-slate-700">
                SKU
              </label>
              <Combobox
                id="sku-query"
                value={skuQuery}
                onChange={setSkuQuery}
                placeholder="Ketik ID SKU atau nama barang..."
                newLabel="belum ada — pakai tombol Tambah SKU baru"
                options={db.sku.map((s) => ({ value: s.sku_id, hint: s.item_name }))}
              />
            </div>
            <button
              type="button"
              onClick={() => setSkuModal(true)}
              className="whitespace-nowrap pb-2 text-sm font-semibold text-amber-700 hover:text-amber-800"
            >
              + Tambah SKU baru
            </button>
          </div>
        )}

        {chosenNew && skuDraft && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
            <div>
              <div className="font-mono text-sm font-semibold text-emerald-700">
                {skuPreview?.sku_id ?? '—'} · {skuDraft.nama_barang}
              </div>
              <div className="text-xs text-slate-500">SKU baru, belum pernah di-opname.</div>
            </div>
            <button type="button" onClick={clearSku} className="text-xs font-semibold text-emerald-700">
              Ganti
            </button>
          </div>
        )}

        {chosenExisting && existingSku && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2">
            <div>
              <div className="font-mono text-sm font-semibold text-sky-700">
                {existingSku.sku_id} · {existingSku.item_name}
              </div>
              <div className="text-xs text-slate-500">SKU sudah ada.</div>
            </div>
            <button type="button" onClick={clearSku} className="text-xs font-semibold text-sky-700">
              Ganti
            </button>
          </div>
        )}
      </Card>

      <Card step={2} title="Initial Stock">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date" id="date" error={errors.date}>
            <input
              id="date"
              type="date"
              className={inputClass(!!errors.date)}
              value={f.date}
              onChange={(e) => set('date', e.target.value)}
            />
          </Field>
          <Field label="Assets Location / Warehouse" id="location" error={errors.location}>
            <Combobox
              id="location"
              maxLength={150}
              invalid={!!errors.location}
              value={f.location}
              onChange={(v) => set('location', v)}
              newLabel="Pakai"
              options={[...new Set(db.opname.map((o) => o.location))].map((l) => ({ value: l }))}
            />
          </Field>
        </div>
        <Field label="QTY" id="qty" error={errors.qty}>
          <QtyInput value={f.qty} onChange={(v) => set('qty', v)} />
        </Field>
      </Card>

      <Card step={3} title="Assets Movement">
        <Field label="Assets Availability">
          <div className="flex flex-wrap gap-2">
            {AVAILABILITY.map((a) => (
              <button
                type="button"
                key={a}
                onClick={() => set('availability', a)}
                className={`rounded-full border px-3 py-1.5 text-sm ${
                  f.availability === a
                    ? 'border-amber-500 bg-amber-500 font-semibold text-white'
                    : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {a}
              </button>
            ))}
          </div>
        </Field>

        {f.availability === 'In Use' && (
          <>
            <Field label="Assigned To" id="assigned_to">
              <input
                id="assigned_to"
                maxLength={100}
                className={inputClass()}
                placeholder="Nama karyawan yang memakai aset ini"
                value={f.assigned_to}
                onChange={(e) => set('assigned_to', e.target.value)}
                autoComplete="off"
              />
            </Field>
            <Field label="Condition">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {CONDITIONS.map((c) => (
                  <button
                    type="button"
                    key={c}
                    onClick={() => set('condition', c)}
                    className={`rounded-lg px-3 py-2 text-sm ring-1 ${
                      f.condition === c
                        ? `${conditionClass[c]} font-semibold ring-2`
                        : 'text-slate-600 ring-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </Field>
          </>
        )}

        {f.availability !== 'Stock' && (
          <>
            <Field label={`Picture (opsional, ${photos.length}/${MAX_FOTO})`}>
              <div className="flex flex-wrap gap-2">
                {photos.map(({ url }, i) => (
                  <div key={url} className="relative h-20 w-20 overflow-hidden rounded-lg border border-slate-200">
                    <img src={url} alt={`Foto ${i + 1}`} className="h-full w-full object-cover" />
                    <button
                      type="button"
                      aria-label="Hapus foto"
                      onClick={() => {
                        URL.revokeObjectURL(url)
                        setPhotos((p) => p.filter((x) => x.url !== url))
                      }}
                      className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-slate-900/70 text-xs text-white"
                    >
                      ✕
                    </button>
                  </div>
                ))}
                {photos.length < MAX_FOTO && (
                  <label className="grid h-20 w-20 cursor-pointer place-items-center rounded-lg border-2 border-dashed border-slate-300 text-center text-xs text-slate-500 hover:border-amber-400">
                    <input
                      ref={fileRef}
                      type="file"
                      accept={FOTO_TYPES.join(',')}
                      capture="environment"
                      multiple
                      className="hidden"
                      onChange={(e) => addPhotos(e.target.files)}
                    />
                    <span>
                      <span className="block text-lg">＋</span>Tambah foto
                    </span>
                  </label>
                )}
              </div>
            </Field>

            <Field label="QTY" id="qty2" error={errors.qty2}>
              <QtyInput value={f.qty2} onChange={(v) => set('qty2', v)} />
            </Field>

            <Field label="Remarks (opsional)" id="remarks">
              <textarea
                id="remarks"
                rows={2}
                className={inputClass()}
                placeholder="Catatan tambahan..."
                value={f.remarks}
                onChange={(e) => set('remarks', e.target.value)}
              />
            </Field>
          </>
        )}
      </Card>

      {failed && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{failed}</p>}

      <div className="flex justify-end gap-3">
        <button
          type="button"
          onClick={reset}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          Reset
        </button>
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-amber-500 px-5 py-2 text-sm font-semibold text-white hover:bg-amber-600 disabled:opacity-60"
        >
          {saving ? 'Menyimpan...' : 'Simpan'}
        </button>
      </div>

      {skuModal && (
        <SkuBaruModal
          db={db}
          onClose={() => setSkuModal(false)}
          onSave={(draft) => {
            setSkuDraft(draft)
            setSkuQuery('')
            setSkuModal(false)
          }}
        />
      )}
    </form>
  )
}

function SkuBaruModal({
  db,
  onClose,
  onSave,
}: {
  db: ReturnType<typeof useAssets>
  onClose: () => void
  onSave: (draft: SkuDraft) => void
}) {
  const [d, setD] = useState<SkuDraft>(emptySkuDraft)
  const [errors, setErrors] = useState<Partial<Record<keyof SkuDraft, string>>>({})
  const sub = matchKategori(db.kategori, d.kategori1)?.sub ?? []
  const preview = previewSku(d.kategori1, d.kategori2, db)

  const set = <K extends keyof SkuDraft>(k: K, v: SkuDraft[K]) => {
    setD((prev) => {
      const next = { ...prev, [k]: v }
      if (k === 'kategori2') {
        const nameOf = (txt: string) => matchKategori(sub, txt)?.nama ?? txt.trim()
        if (!prev.nama_barang.trim() || prev.nama_barang === nameOf(prev.kategori2))
          next.nama_barang = nameOf(v as string)
      }
      return next
    })
    setErrors((e) => ({ ...e, [k]: undefined, ...(k === 'kategori2' ? { nama_barang: undefined } : {}) }))
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const e2: typeof errors = {}
    if (!d.kategori1.trim()) e2.kategori1 = 'Wajib diisi'
    if (!d.kategori2.trim()) e2.kategori2 = 'Wajib diisi'
    if (!d.nama_barang.trim()) e2.nama_barang = 'Nama barang wajib diisi'
    setErrors(e2)
    if (Object.keys(e2).length) return
    onSave(d)
  }

  return (
    <Modal title="SKU Baru" onClose={onClose} onSubmit={submit}>
      <Field label="SKU (otomatis)">
        <div
          className={`inline-block rounded-lg px-3 py-1.5 font-mono text-sm font-semibold ${
            preview ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-400'
          }`}
        >
          {preview?.sku_id ?? '—'}
        </div>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Kategori I" id="m-kategori1" tag={preview?.kategori_1} error={errors.kategori1}>
          <Combobox
            id="m-kategori1"
            maxLength={100}
            invalid={!!errors.kategori1}
            value={d.kategori1}
            onChange={(v) => set('kategori1', v)}
            options={db.kategori.map((k) => ({ value: k.nama, hint: k.kode }))}
          />
        </Field>
        <Field label="Kategori II" id="m-kategori2" tag={preview?.kategori_2} error={errors.kategori2}>
          <Combobox
            id="m-kategori2"
            maxLength={100}
            invalid={!!errors.kategori2}
            value={d.kategori2}
            onChange={(v) => set('kategori2', v)}
            options={sub.map((k) => ({ value: k.nama, hint: k.kode }))}
          />
        </Field>
      </div>
      <Field label="Nama Barang" id="m-nama_barang" error={errors.nama_barang}>
        <input
          id="m-nama_barang"
          maxLength={150}
          className={inputClass(!!errors.nama_barang)}
          placeholder="cth. Laptop Lenovo ThinkPad E14"
          value={d.nama_barang}
          onChange={(e) => set('nama_barang', e.target.value)}
          autoComplete="off"
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Merk (opsional)" id="m-merk">
          <input
            id="m-merk"
            maxLength={100}
            className={inputClass()}
            value={d.merk}
            onChange={(e) => set('merk', e.target.value)}
            autoComplete="off"
          />
        </Field>
        <Field label="Serial Number (opsional)" id="m-serial_number">
          <input
            id="m-serial_number"
            maxLength={100}
            className={inputClass()}
            value={d.serial_number}
            onChange={(e) => set('serial_number', e.target.value)}
            autoComplete="off"
          />
        </Field>
      </div>
      <Field label="Unit">
        <div className="flex flex-wrap gap-2">
          {UNITS.map((u) => (
            <button
              type="button"
              key={u}
              onClick={() => set('unit', u)}
              className={`rounded-full border px-3 py-1 text-sm ${
                d.unit === u
                  ? 'border-amber-500 bg-amber-500 font-semibold text-white'
                  : 'border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {u}
            </button>
          ))}
        </div>
      </Field>
      <Field label="Keterangan (opsional)" id="m-remarks">
        <textarea
          id="m-remarks"
          rows={2}
          className={inputClass()}
          value={d.remarks}
          onChange={(e) => set('remarks', e.target.value)}
        />
      </Field>
    </Modal>
  )
}

function QtyInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex max-w-[160px]">
      <button
        type="button"
        aria-label="Kurangi"
        onClick={() => onChange(Math.max(1, Number(value) - 1))}
        className="rounded-l-lg border border-slate-300 px-3 hover:bg-slate-100"
      >
        −
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={1}
        value={value}
        onChange={(e) => onChange(e.target.value === '' ? ('' as unknown as number) : Number(e.target.value))}
        className="w-full border-y border-slate-300 px-3 py-2 text-center text-sm outline-none"
      />
      <button
        type="button"
        aria-label="Tambah"
        onClick={() => onChange(Number(value) + 1)}
        className="rounded-r-lg border border-slate-300 px-3 hover:bg-slate-100"
      >
        ＋
      </button>
    </div>
  )
}

function Card({ step, title, children }: { step: number; title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center gap-2.5">
        <span className="grid h-6 w-6 place-items-center rounded-full bg-amber-500 text-xs font-bold text-white">{step}</span>
        <h2 className="font-semibold text-slate-900">{title}</h2>
      </div>
      {children}
    </section>
  )
}

export function Field({
  label,
  id,
  error,
  tag,
  children,
}: {
  label: string
  id?: string
  error?: string
  tag?: KodeInfo
  children: ReactNode
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 flex items-center gap-2 text-sm font-medium text-slate-700">
        {label}
        {tag && (
          <span
            className={`rounded px-1.5 py-0.5 font-mono text-[11px] ${
              tag.baru ? 'bg-sky-50 text-sky-700' : 'bg-slate-100 text-slate-600'
            }`}
          >
            {tag.kode}
            {tag.baru && ' · baru'}
          </span>
        )}
      </label>
      {children}
      {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
    </div>
  )
}
