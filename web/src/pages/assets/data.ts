// Data section Assets dari API /api/assets.
// Struktur mengikuti schema database `assets`: sku_assets, initial_assets, kategori_1/2, stock_opname_assets.
import { useEffect, useSyncExternalStore } from 'react'
import { api } from '../../api'

export const CONDITIONS = ['Baik', 'Rusak Ringan', 'Rusak Berat', 'Hilang'] as const
export type Condition = (typeof CONDITIONS)[number]
// Values stored in the database stay as they are; only the display is translated.
export const conditionLabel: Record<Condition, string> = {
  Baik: 'Good',
  'Rusak Ringan': 'Minor Damage',
  'Rusak Berat': 'Major Damage',
  Hilang: 'Lost',
}

export const UNITS = ['unit', 'pcs', 'set', 'pasang', 'meter', 'batang', 'liter', 'rim']

export interface Kategori1 {
  kode: string
  nama: string
  sub: { kode: string; nama: string }[]
}

export interface SkuAsset {
  sku_id: string
  timestamp: string
  user_id: string | null
  kategori_1: string | null
  kategori_2: string | null
  item_name: string
  unit: string
  serial_number: string | null
  merk: string | null
  remarks: string | null
  foto: string | null
}

// Tabel initial_assets: satu baris per SKU.
export interface InitialAsset {
  sku_id: string
  timestamp: string
  date: string
  qty: number
  location: string
  pic: string
}

export interface StockOpname {
  id: number
  timestamp: string
  user_id: string | null
  so_date: string
  sku_id: string
  qty: number
  condition: Condition
  location: string
  pic: string
  foto: string[]
  sumber: 'initial_balance' | 'manual'
}

export type AssetStatus = 'in_use' | 'available' | 'return' | 'maintenance' | 'gone'

export interface MovementAsset {
  id: number
  timestamp: string
  user_id: string | null
  sku_id: string
  date: string
  asset_status: AssetStatus
  location: string | null
  assigned_to: string | null
  condition: Condition | null
  remarks: string | null
  qty: number | null
  foto: string[]
}

interface State {
  kategori: Kategori1[]
  sku: SkuAsset[]
  initial: InitialAsset[]
  opname: StockOpname[]
  movement: MovementAsset[]
  loading: boolean
  error: string | null
}

let state: State = { kategori: [], sku: [], initial: [], opname: [], movement: [], loading: true, error: null }
const listeners = new Set<() => void>()

function setState(next: State) {
  state = next
  listeners.forEach((l) => l())
}

export async function loadAssets() {
  try {
    const [kategori, sku, initial, opname, movement] = await Promise.all([
      api<Kategori1[]>('/assets/categories'),
      api<SkuAsset[]>('/assets/sku'),
      api<InitialAsset[]>('/assets/initial-balance'),
      api<StockOpname[]>('/assets/stock-opname'),
      api<MovementAsset[]>('/assets/movement'),
    ])
    setState({ kategori, sku, initial, opname, movement, loading: false, error: null })
  } catch (e) {
    setState({ ...state, loading: false, error: errorText(e) })
  }
}

export const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong')

// Dimuat ulang setiap halaman Assets dibuka.
export function useAssets(): State {
  useEffect(() => {
    void loadAssets()
  }, [])
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )
}

// ---------- Kategori ----------

const norm = (t: string) => t.trim().toLowerCase()

// Cocokkan teks bebas ke kode atau nama yang sudah ada.
export function matchKategori<T extends { kode: string; nama: string }>(list: T[], text: string): T | undefined {
  const t = norm(text)
  return t ? list.find((k) => k.kode.toLowerCase() === t || k.nama.toLowerCase() === t) : undefined
}

// Singkatan otomatis untuk kategori baru: huruf konsonan pertama, maks `len` huruf.
function singkat(nama: string, len: number, taken: string[]): string {
  const letters = nama.toUpperCase().replace(/[^A-Z0-9]/g, '')
  const base = (letters[0] ?? 'X') + letters.slice(1).replace(/[AIUEO]/g, '')
  let kode = (base + letters).slice(0, len).padEnd(len, 'X')
  let n = 2
  while (taken.includes(kode)) kode = kode.slice(0, len - 1) + n++
  return kode
}

export interface KodeInfo {
  kode: string
  nama: string
  baru: boolean
}

// Pratinjau kode kategori I dan II + nomor SKU berikutnya (format KAT1-KAT2-NNN).
// Kode final ditentukan server saat disimpan.
export function previewSku(k1Text: string, k2Text: string, s: State = state) {
  if (!k1Text.trim() || !k2Text.trim()) return null
  const k1 = matchKategori(s.kategori, k1Text)
  const kategori_1: KodeInfo = k1
    ? { kode: k1.kode, nama: k1.nama, baru: false }
    : { kode: singkat(k1Text, 3, s.kategori.map((k) => k.kode)), nama: k1Text.trim(), baru: true }
  const subs = k1?.sub ?? []
  const k2 = matchKategori(subs, k2Text)
  const kategori_2: KodeInfo = k2
    ? { kode: k2.kode, nama: k2.nama, baru: false }
    : { kode: singkat(k2Text, 3, subs.map((k) => k.kode)), nama: k2Text.trim(), baru: true }
  const prefix = `${kategori_1.kode}-${kategori_2.kode}-`
  const last = s.sku
    .filter((x) => x.sku_id.startsWith(prefix))
    .map((x) => Number(x.sku_id.slice(prefix.length)) || 0)
    .reduce((a, b) => Math.max(a, b), 0)
  return { sku_id: prefix + String(last + 1).padStart(3, '0'), kategori_1, kategori_2 }
}

// ---------- Initial Balance ----------

export const AVAILABILITY = ['In Use', 'Stock', 'Maintenance', 'Disposed'] as const
export type Availability = (typeof AVAILABILITY)[number]

// Field movement (langkah 3 form): dicatat di assets.movement_assets.
// Kalau availability "Stock", field-field selain availability tidak perlu diisi/dikirim.
interface MovementInput {
  availability: Availability
  assigned_to?: string
  movement_qty?: number
  movement_remarks?: string
}

export interface InitialBalanceInput extends MovementInput {
  kategori1: string
  kategori2: string
  nama_barang: string
  unit: string
  serial_number: string
  merk: string
  remarks: string
  date: string
  qty: number
  condition: Condition
  location: string
  pic: string
}

export interface InitialBalanceExistingInput extends MovementInput {
  sku_id: string
  date: string
  qty: number
  condition: Condition
  location: string
  pic: string
}

function toFormData(input: object, foto: File[]): FormData {
  const body = new FormData()
  Object.entries(input).forEach(([k, v]) => {
    if (v !== undefined) body.append(k, String(v))
  })
  foto.forEach((f) => body.append('foto', f))
  return body
}

export async function saveInitialBalance(input: InitialBalanceInput, foto: File[]): Promise<string> {
  const { sku_id } = await api<{ sku_id: string }>('/assets/initial-balance', {
    method: 'POST',
    body: toFormData(input, foto),
  })
  await loadAssets()
  return sku_id
}

export async function saveInitialBalanceExisting(input: InitialBalanceExistingInput, foto: File[]): Promise<string> {
  const { sku_id } = await api<{ sku_id: string }>('/assets/initial-balance/existing', {
    method: 'POST',
    body: toFormData(input, foto),
  })
  await loadAssets()
  return sku_id
}

export async function updateInitialBalance(
  skuId: string,
  input: { date: string; qty: number; condition?: Condition; location: string; pic: string },
  keepFoto: string[],
  newFoto: File[],
) {
  const body = toFormData({ ...input, keep_foto: JSON.stringify(keepFoto) }, newFoto)
  await api(`/assets/initial-balance/${encodeURIComponent(skuId)}`, {
    method: 'PUT',
    body,
  })
  await loadAssets()
}

export async function deleteInitialBalance(skuId: string) {
  await api(`/assets/initial-balance/${encodeURIComponent(skuId)}`, { method: 'DELETE' })
  await loadAssets()
}

export async function updateMovement(
  id: number,
  input: {
    date: string
    asset_status: AssetStatus
    location: string | null
    assigned_to: string | null
    condition: Condition | null
    qty: number | null
    remarks: string | null
  },
  keepFoto: string[],
  newFoto: File[],
) {
  const body = new FormData()
  body.append('date', input.date)
  body.append('asset_status', input.asset_status)
  if (input.location) body.append('location', input.location)
  if (input.assigned_to) body.append('assigned_to', input.assigned_to)
  if (input.condition) body.append('condition', input.condition)
  if (input.qty != null) body.append('qty', String(input.qty))
  if (input.remarks) body.append('remarks', input.remarks)
  body.append('keep_foto', JSON.stringify(keepFoto))
  newFoto.forEach((f) => body.append('foto', f))
  await api(`/assets/movement/${id}`, {
    method: 'PUT',
    body,
  })
  await loadAssets()
}

export async function deleteMovement(id: number) {
  await api(`/assets/movement/${id}`, { method: 'DELETE' })
  await loadAssets()
}

// ---------- SKU dan Stock Opname ----------

// foto: file baru. row.foto kosong tanpa file baru berarti foto dihapus.
export async function saveSku(row: SkuAsset, foto: File | null) {
  const body = new FormData()
  for (const k of ['item_name', 'unit', 'serial_number', 'merk', 'remarks'] as const) body.append(k, row[k] ?? '')
  if (foto) body.append('foto', foto)
  else if (!row.foto) body.append('hapus_foto', 'true')
  await api(`/assets/sku/${encodeURIComponent(row.sku_id)}`, { method: 'PUT', body })
  await loadAssets()
}

export async function saveOpname(row: Omit<StockOpname, 'id' | 'timestamp' | 'user_id' | 'sumber'> & { id?: number }) {
  const { id, sku_id, so_date, qty, condition, location, pic } = row
  await api(id ? `/assets/stock-opname/${id}` : '/assets/stock-opname', {
    method: id ? 'PUT' : 'POST',
    body: { sku_id, so_date, qty, condition, location, pic },
  })
  await loadAssets()
}

// ---------- Format ----------

export const fmtDate = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

export const fmtTs = (ts: string) =>
  new Date(ts).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export const conditionClass: Record<Condition, string> = {
  Baik: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  'Rusak Ringan': 'bg-amber-50 text-amber-700 ring-amber-200',
  'Rusak Berat': 'bg-rose-50 text-rose-700 ring-rose-200',
  Hilang: 'bg-slate-100 text-slate-600 ring-slate-200',
}

export const assetStatusLabel: Record<AssetStatus, string> = {
  in_use: 'In Use',
  available: 'Stock',
  return: 'Return',
  maintenance: 'Maintenance',
  gone: 'Disposed',
}

export const assetStatusClass: Record<AssetStatus, string> = {
  in_use: 'bg-sky-50 text-sky-700 ring-sky-200',
  available: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  return: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  maintenance: 'bg-amber-50 text-amber-700 ring-amber-200',
  gone: 'bg-slate-100 text-slate-600 ring-slate-200',
}
