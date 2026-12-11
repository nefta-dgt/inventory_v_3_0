// Data contoh section Assets (frontend saja, belum tersambung ke API /api/assets).
// Perubahan disimpan di memori dan hilang saat halaman dimuat ulang.
// Referensi struktur: branch inventory-assets (sku_assets, kategori_1/2, stock_opname_assets).
import { useSyncExternalStore } from 'react'

export const CONDITIONS = ['Baik', 'Rusak Ringan', 'Rusak Berat', 'Hilang'] as const
export type Condition = (typeof CONDITIONS)[number]

export const UNITS = ['unit', 'pcs', 'set', 'pasang', 'meter', 'batang', 'liter', 'rim']

export interface Kategori1 {
  kode: string
  nama: string
  sub: { kode: string; nama: string }[]
}

export interface SkuAsset {
  sku_id: string
  kategori_1: string
  kategori_2: string
  item_name: string
  unit: string
  serial_number: string | null
  merk: string | null
  remarks: string | null
  created_at: string
}

export interface StockOpname {
  id: number
  sku_id: string
  so_date: string
  qty: number
  condition: Condition
  location: string
  pic: string
  foto: string[]
  sumber: 'initial_balance' | 'manual'
  created_at: string
}

// Potongan dari master kategori di branch inventory-assets (07_kategori_sku.sql).
const kategoriAwal: Kategori1[] = [
  {
    kode: 'ELK',
    nama: 'Elektronik',
    sub: [
      { kode: 'AC', nama: 'AC' },
      { kode: 'CCTV', nama: 'CCTV' },
      { kode: 'LTP', nama: 'Laptop' },
      { kode: 'MON', nama: 'Monitor' },
      { kode: 'PRN', nama: 'Printer' },
      { kode: 'RTR', nama: 'Router' },
      { kode: 'UPS', nama: 'UPS' },
    ],
  },
  {
    kode: 'FUR',
    nama: 'Furniture',
    sub: [
      { kode: 'KRS', nama: 'Kursi' },
      { kode: 'LMR', nama: 'Lemari' },
      { kode: 'MEJ', nama: 'Meja' },
      { kode: 'RAK', nama: 'Rak' },
    ],
  },
  {
    kode: 'MSN',
    nama: 'Mesin',
    sub: [
      { kode: 'GNS', nama: 'Genset' },
      { kode: 'KMP', nama: 'Kompresor' },
      { kode: 'BOR', nama: 'Mesin Bor' },
      { kode: 'GRD', nama: 'Gerinda' },
    ],
  },
  {
    kode: 'PRL',
    nama: 'Peralatan',
    sub: [
      { kode: 'APR', nama: 'APAR' },
      { kode: 'TGG', nama: 'Tangga' },
      { kode: 'TRL', nama: 'Troli' },
    ],
  },
]

const skuAwal: SkuAsset[] = [
  { sku_id: 'ELK-LTP-001', kategori_1: 'ELK', kategori_2: 'LTP', item_name: 'Laptop Lenovo ThinkPad E14', unit: 'unit', serial_number: 'LNV-E14-0001', merk: 'Lenovo', remarks: 'RAM 16GB', created_at: '2026-12-01T02:10:00Z' },
  { sku_id: 'ELK-LTP-002', kategori_1: 'ELK', kategori_2: 'LTP', item_name: 'Laptop HP ProBook 440', unit: 'unit', serial_number: 'HP-440-7781', merk: 'HP', remarks: null, created_at: '2026-12-01T02:15:00Z' },
  { sku_id: 'ELK-PRN-001', kategori_1: 'ELK', kategori_2: 'PRN', item_name: 'Printer', unit: 'unit', serial_number: 'EPS-L32-5521', merk: 'Epson L3210', remarks: null, created_at: '2026-12-02T03:00:00Z' },
  { sku_id: 'FUR-KRS-001', kategori_1: 'FUR', kategori_2: 'KRS', item_name: 'Kursi Kantor', unit: 'pcs', serial_number: null, merk: 'Chitose', remarks: 'Warna hitam', created_at: '2026-12-03T04:20:00Z' },
  { sku_id: 'MSN-GNS-001', kategori_1: 'MSN', kategori_2: 'GNS', item_name: 'Genset 5 kVA', unit: 'unit', serial_number: 'HND-GS5-0912', merk: 'Honda', remarks: 'Untuk site', created_at: '2026-12-04T01:00:00Z' },
  { sku_id: 'PRL-APR-001', kategori_1: 'PRL', kategori_2: 'APR', item_name: 'APAR 6kg', unit: 'pcs', serial_number: null, merk: 'Yamato', remarks: 'Cek tekanan tiap bulan', created_at: '2026-12-05T06:30:00Z' },
]

const opnameAwal: StockOpname[] = [
  { id: 1, sku_id: 'ELK-LTP-001', so_date: '2026-12-01', qty: 1, condition: 'Baik', location: 'Kantor Pusat - Lt. 2', pic: 'Andi Pratama', foto: [], sumber: 'initial_balance', created_at: '2026-12-01T02:10:00Z' },
  { id: 2, sku_id: 'ELK-LTP-002', so_date: '2026-12-01', qty: 1, condition: 'Rusak Ringan', location: 'Kantor Pusat - Lt. 2', pic: 'Andi Pratama', foto: [], sumber: 'initial_balance', created_at: '2026-12-01T02:15:00Z' },
  { id: 3, sku_id: 'ELK-PRN-001', so_date: '2026-12-02', qty: 1, condition: 'Baik', location: 'Ruang HR', pic: 'Siti Rahma', foto: [], sumber: 'initial_balance', created_at: '2026-12-02T03:00:00Z' },
  { id: 4, sku_id: 'FUR-KRS-001', so_date: '2026-12-03', qty: 10, condition: 'Baik', location: 'Ruang HR', pic: 'Siti Rahma', foto: [], sumber: 'initial_balance', created_at: '2026-12-03T04:20:00Z' },
  { id: 5, sku_id: 'MSN-GNS-001', so_date: '2026-12-04', qty: 2, condition: 'Rusak Berat', location: 'Gudang Cikarang', pic: 'Budi Santoso', foto: [], sumber: 'initial_balance', created_at: '2026-12-04T01:00:00Z' },
  { id: 6, sku_id: 'PRL-APR-001', so_date: '2026-12-05', qty: 6, condition: 'Baik', location: 'Workshop Pompa', pic: 'Joko Susilo', foto: [], sumber: 'initial_balance', created_at: '2026-12-05T06:30:00Z' },
  { id: 7, sku_id: 'FUR-KRS-001', so_date: '2026-12-09', qty: 9, condition: 'Hilang', location: 'Ruang HR', pic: 'Maya Lestari', foto: [], sumber: 'manual', created_at: '2026-12-09T07:00:00Z' },
]

interface State {
  kategori: Kategori1[]
  sku: SkuAsset[]
  opname: StockOpname[]
}

let state: State = { kategori: kategoriAwal, sku: skuAwal, opname: opnameAwal }
const listeners = new Set<() => void>()

function setState(next: State) {
  state = next
  listeners.forEach((l) => l())
}

export function useAssets(): State {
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

// Kode kategori I dan II + nomor SKU berikutnya (format KAT1-KAT2-NNN).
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

function withKategori(s: State, k1: KodeInfo, k2: KodeInfo): Kategori1[] {
  const list = s.kategori.map((k) => ({ ...k, sub: [...k.sub] }))
  let row = list.find((k) => k.kode === k1.kode)
  if (!row) {
    row = { kode: k1.kode, nama: k1.nama, sub: [] }
    list.push(row)
  }
  if (!row.sub.some((x) => x.kode === k2.kode)) row.sub.push({ kode: k2.kode, nama: k2.nama })
  return list
}

// ---------- Initial Balance ----------

export interface InitialBalanceInput {
  kategori1: string
  kategori2: string
  nama_barang: string
  unit: string
  date: string
  qty: number
  condition: Condition
  location: string
  pic: string
  foto: string[]
}

// Satu Initial Balance = satu SKU baru + satu stock opname awal.
export function saveInitialBalance(input: InitialBalanceInput): string {
  const p = previewSku(input.kategori1, input.kategori2)
  if (!p) throw new Error('Kategori wajib diisi')
  const now = new Date().toISOString()
  const id = Math.max(0, ...state.opname.map((o) => o.id)) + 1
  setState({
    kategori: withKategori(state, p.kategori_1, p.kategori_2),
    sku: [
      ...state.sku,
      {
        sku_id: p.sku_id,
        kategori_1: p.kategori_1.kode,
        kategori_2: p.kategori_2.kode,
        item_name: input.nama_barang.trim(),
        unit: input.unit,
        serial_number: null,
        merk: null,
        remarks: null,
        created_at: now,
      },
    ],
    opname: [
      ...state.opname,
      {
        id,
        sku_id: p.sku_id,
        so_date: input.date,
        qty: input.qty,
        condition: input.condition,
        location: input.location.trim(),
        pic: input.pic.trim(),
        foto: input.foto,
        sumber: 'initial_balance',
        created_at: now,
      },
    ],
  })
  return p.sku_id
}

// ---------- SKU dan Stock Opname ----------

export function saveSku(row: SkuAsset) {
  setState({ ...state, sku: state.sku.map((s) => (s.sku_id === row.sku_id ? row : s)) })
}

export function saveOpname(row: Omit<StockOpname, 'id' | 'created_at' | 'sumber'> & { id?: number }) {
  if (row.id) {
    setState({ ...state, opname: state.opname.map((o) => (o.id === row.id ? { ...o, ...row, id: o.id } : o)) })
    return
  }
  const id = Math.max(0, ...state.opname.map((o) => o.id)) + 1
  setState({
    ...state,
    opname: [...state.opname, { ...row, id, sumber: 'manual', created_at: new Date().toISOString() }],
  })
}

// ---------- Format ----------

export const fmtDate = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })

export const fmtTs = (ts: string) =>
  new Date(ts).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export const conditionClass: Record<Condition, string> = {
  Baik: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  'Rusak Ringan': 'bg-amber-50 text-amber-700 ring-amber-200',
  'Rusak Berat': 'bg-rose-50 text-rose-700 ring-rose-200',
  Hilang: 'bg-slate-100 text-slate-600 ring-slate-200',
}
