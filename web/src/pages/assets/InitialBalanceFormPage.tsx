import { useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import Combobox from './Combobox'
import {
  CONDITIONS,
  conditionClass,
  errorText,
  matchKategori,
  previewSku,
  saveInitialBalance,
  UNITS,
  useAssets,
} from './data'
import type { Condition, KodeInfo } from './data'

// Form Initial Balance: SKU baru + stock opname awal (referensi: branch inventory-assets).
const MAX_FOTO = 5
const FOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const today = () => new Date().toISOString().slice(0, 10)

const emptyForm = () => ({
  kategori1: '',
  kategori2: '',
  nama_barang: '',
  unit: 'unit',
  serial_number: '',
  merk: '',
  remarks: '',
  date: today(),
  qty: 1,
  condition: 'Baik' as Condition,
  location: '',
  pic: '',
})
type Form = ReturnType<typeof emptyForm>

export const inputClass = (invalid?: boolean) =>
  `w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-amber-200 ${
    invalid ? 'border-rose-400' : 'border-slate-300 focus:border-amber-400'
  }`

export default function InitialBalanceFormPage() {
  const db = useAssets()
  const [f, setF] = useState<Form>(emptyForm)
  const [photos, setPhotos] = useState<{ url: string; file: File }[]>([])
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({})
  const [saved, setSaved] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const sub = matchKategori(db.kategori, f.kategori1)?.sub ?? []
  const preview = previewSku(f.kategori1, f.kategori2, db)

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setF((prev) => {
      const next = { ...prev, [k]: v }
      // Nama barang ikut kategori II selama belum diubah manual.
      if (k === 'kategori2') {
        const nameOf = (txt: string) => matchKategori(sub, txt)?.nama ?? txt.trim()
        if (!prev.nama_barang.trim() || prev.nama_barang === nameOf(prev.kategori2))
          next.nama_barang = nameOf(v as string)
      }
      return next
    })
    setErrors((e) => ({ ...e, [k]: undefined, ...(k === 'kategori2' ? { nama_barang: undefined } : {}) }))
  }

  const addPhotos = (files: FileList | null) => {
    const list = [...(files ?? [])].filter((file) => FOTO_TYPES.includes(file.type)).slice(0, MAX_FOTO - photos.length)
    setPhotos((p) => [...p, ...list.map((file) => ({ file, url: URL.createObjectURL(file) }))])
    if (fileRef.current) fileRef.current.value = ''
  }

  const validate = () => {
    const e: typeof errors = {}
    if (!f.kategori1.trim()) e.kategori1 = 'Wajib diisi'
    if (!f.kategori2.trim()) e.kategori2 = 'Wajib diisi'
    if (!f.nama_barang.trim()) e.nama_barang = 'Nama barang wajib diisi'
    if (!f.date) e.date = 'Tanggal wajib diisi'
    if (!Number.isInteger(Number(f.qty)) || Number(f.qty) <= 0) e.qty = 'Qty harus bilangan bulat lebih dari 0'
    if (!f.location.trim()) e.location = 'Lokasi wajib diisi'
    if (!f.pic.trim()) e.pic = 'PIC wajib diisi'
    return e
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const errs = validate()
    setErrors(errs)
    if (Object.keys(errs).length) {
      document.getElementById(Object.keys(errs)[0])?.focus()
      return
    }
    if (saving) return
    setSaving(true)
    setSaved(null)
    setFailed(null)
    try {
      const sku = await saveInitialBalance(
        { ...f, qty: Number(f.qty) },
        photos.map((p) => p.file),
      )
      photos.forEach((p) => URL.revokeObjectURL(p.url))
      setF(emptyForm())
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
    setPhotos([])
    setErrors({})
    setSaved(null)
    setFailed(null)
  }

  return (
    <form onSubmit={submit} noValidate className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Form Initial Balance</h1>
        <p className="mt-1 text-sm text-slate-500">
          Mendaftarkan aset yang sudah ada sebelum sistem dipakai: SKU baru sekaligus stock opname awalnya.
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

      <Card step={1} title="SKU Baru">
        <Field label="SKU">
          <div
            className={`inline-block rounded-lg px-3 py-1.5 font-mono text-sm font-semibold ${
              preview ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-400'
            }`}
          >
            {preview?.sku_id ?? '—'}
          </div>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Kategori I" id="kategori1" tag={preview?.kategori_1} error={errors.kategori1}>
            <Combobox
              id="kategori1"
              maxLength={100}
              invalid={!!errors.kategori1}
              value={f.kategori1}
              onChange={(v) => set('kategori1', v)}
              options={db.kategori.map((k) => ({ value: k.nama, hint: k.kode }))}
            />
          </Field>
          <Field label="Kategori II" id="kategori2" tag={preview?.kategori_2} error={errors.kategori2}>
            <Combobox
              id="kategori2"
              maxLength={100}
              invalid={!!errors.kategori2}
              value={f.kategori2}
              onChange={(v) => set('kategori2', v)}
              options={sub.map((k) => ({ value: k.nama, hint: k.kode }))}
            />
          </Field>
        </div>
        <Field label="Nama Barang" id="nama_barang" error={errors.nama_barang}>
          <input
            id="nama_barang"
            maxLength={150}
            className={inputClass(!!errors.nama_barang)}
            placeholder="cth. Laptop Lenovo ThinkPad E14"
            value={f.nama_barang}
            onChange={(e) => set('nama_barang', e.target.value)}
            autoComplete="off"
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Merk (opsional)" id="merk">
            <input
              id="merk"
              maxLength={100}
              className={inputClass()}
              value={f.merk}
              onChange={(e) => set('merk', e.target.value)}
              autoComplete="off"
            />
          </Field>
          <Field label="Serial Number (opsional)" id="serial_number">
            <input
              id="serial_number"
              maxLength={100}
              className={inputClass()}
              value={f.serial_number}
              onChange={(e) => set('serial_number', e.target.value)}
              autoComplete="off"
            />
          </Field>
        </div>
        <Field label="Keterangan (opsional)" id="remarks">
          <textarea
            id="remarks"
            rows={2}
            className={inputClass()}
            value={f.remarks}
            onChange={(e) => set('remarks', e.target.value)}
          />
        </Field>
        <Field label="Unit">
          <div className="flex flex-wrap gap-2">
            {UNITS.map((u) => (
              <button
                type="button"
                key={u}
                onClick={() => set('unit', u)}
                className={`rounded-full border px-3 py-1 text-sm ${
                  f.unit === u
                    ? 'border-amber-500 bg-amber-500 font-semibold text-white'
                    : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </Field>
      </Card>

      <Card step={2} title="Stock Opname">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tanggal" id="date" error={errors.date}>
            <input
              id="date"
              type="date"
              className={inputClass(!!errors.date)}
              value={f.date}
              onChange={(e) => set('date', e.target.value)}
            />
          </Field>
          <Field label={`Qty (${f.unit})`} id="qty" error={errors.qty}>
            <div className="flex">
              <button
                type="button"
                aria-label="Kurangi"
                onClick={() => set('qty', Math.max(1, Number(f.qty) - 1))}
                className="rounded-l-lg border border-slate-300 px-3 hover:bg-slate-100"
              >
                −
              </button>
              <input
                id="qty"
                type="number"
                inputMode="numeric"
                min={1}
                value={f.qty}
                onChange={(e) => set('qty', e.target.value === '' ? ('' as unknown as number) : Number(e.target.value))}
                className="w-full border-y border-slate-300 px-3 py-2 text-center text-sm outline-none"
              />
              <button
                type="button"
                aria-label="Tambah"
                onClick={() => set('qty', Number(f.qty) + 1)}
                className="rounded-r-lg border border-slate-300 px-3 hover:bg-slate-100"
              >
                ＋
              </button>
            </div>
          </Field>
        </div>
        <Field label="Kondisi">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {CONDITIONS.map((c) => (
              <button
                type="button"
                key={c}
                onClick={() => set('condition', c)}
                className={`rounded-lg px-3 py-2 text-sm ring-1 ${
                  f.condition === c ? `${conditionClass[c]} font-semibold ring-2` : 'text-slate-600 ring-slate-200 hover:bg-slate-50'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Lokasi" id="location" error={errors.location}>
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
        <Field label="PIC" id="pic" error={errors.pic}>
          <input
            id="pic"
            maxLength={100}
            className={inputClass(!!errors.pic)}
            value={f.pic}
            onChange={(e) => set('pic', e.target.value)}
            autoComplete="off"
          />
        </Field>
        <Field label={`Foto (${photos.length}/${MAX_FOTO})`}>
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
        <button type="submit" disabled={saving} className="rounded-lg bg-amber-500 px-5 py-2 text-sm font-semibold text-white hover:bg-amber-600 disabled:opacity-60">
          {saving ? 'Menyimpan...' : 'Simpan'}
        </button>
      </div>
    </form>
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
