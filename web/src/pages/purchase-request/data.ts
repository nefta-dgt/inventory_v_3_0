// Data contoh. Halaman ini belum tersambung ke API: perubahan hilang saat halaman dimuat ulang.
export type Status = 'pending' | 'approved' | 'declined' | 'cancelled'

export interface Item {
  id: string
  sku: string // boleh kosong
  name: string
  unit: string
  qty: string
  remarks: string
}

export interface PurchaseRequest {
  prId: number // pr_id
  no: string
  user: string // akun yang membuat request
  date: string // YYYY-MM-DD
  pic: string
  warehouse: string // warehouse_destination
  note: string
  status: Status
  items: Item[]
}

export const STATUS_LABEL: Record<Status, string> = {
  pending: 'Pending',
  approved: 'Approved',
  declined: 'Declined',
  cancelled: 'Cancelled',
}

// Contoh; nantinya dari tabel warehouse
export const WAREHOUSES = ['Gudang Utama', 'Gudang Workshop', 'Gudang Produksi']

export const SKU: Record<string, { name: string; unit: string }> = {
  'BRG-0001': { name: 'Bearing 6204 ZZ', unit: 'pcs' },
  'OLI-0012': { name: 'Oli Hidrolik ISO 68', unit: 'liter' },
  'KBL-0107': { name: 'Kabel NYY 3x2.5 mm', unit: 'meter' },
}

export const newItem = (sku = '', name = '', unit = '', qty = '', remarks = ''): Item => ({
  id: Math.random().toString(36).slice(2),
  sku,
  name,
  unit,
  qty,
  remarks,
})

export const initialRequests: PurchaseRequest[] = [
  {
    prId: 10, no: 'PR-10', user: 'budi', date: '2026-11-27', pic: 'Budi', warehouse: 'Gudang Workshop', note: 'Overhaul mesin press 2', status: 'pending',
    items: [
      newItem('BRG-0001', 'Bearing 6204 ZZ', 'pcs', '8', 'Poros utama'),
      newItem('OLI-0012', 'Oli Hidrolik ISO 68', 'liter', '60', 'Ganti oli total'),
      newItem('KBL-0107', 'Kabel NYY 3x2.5 mm', 'meter', '25', 'Panel kontrol'),
      newItem('', 'Seal hidrolik 50 mm', 'pcs', '6', 'Silinder utama'),
      newItem('', 'V-belt B-52', 'pcs', '4'),
      newItem('', 'Filter oli hidrolik', 'pcs', '2'),
      newItem('', 'Baut M12 x 50', 'pcs', '48', 'Dudukan mesin'),
      newItem('', 'Mur M12', 'pcs', '48'),
      newItem('', 'Grease EP2', 'kg', '5', 'Pelumasan rutin'),
      newItem('', 'Selang hidrolik 1/2 inch', 'meter', '12'),
      newItem('', 'Kontaktor 25A', 'pcs', '2'),
      newItem('', 'Limit switch', 'pcs', '3'),
      newItem('', 'Majun', 'kg', '10'),
      newItem('', 'Sarung tangan kerja', 'pasang', '12'),
    ],
  },
  {
    prId: 9, no: 'PR-9', user: 'sari', date: '2026-11-25', pic: 'Sari', warehouse: 'Gudang Utama', note: '', status: 'pending',
    items: [
      newItem('', 'Kertas A4 80 gsm', 'rim', '20', 'Kantor admin'),
      newItem('', 'Tinta printer hitam', 'botol', '6'),
    ],
  },
  {
    prId: 8, no: 'PR-8', user: 'rina', date: '2026-11-23', pic: 'Rina', warehouse: 'Gudang Utama', note: 'Stok gudang menipis', status: 'approved',
    items: [
      newItem('', 'Lakban coklat', 'roll', '48', 'Packing gudang'),
      newItem('', 'Plastik wrapping', 'roll', '10'),
      newItem('', 'Kardus 40x30x30', 'pcs', '200'),
    ],
  },
  {
    prId: 7, no: 'PR-7', user: 'andi', date: '2026-11-20', pic: 'Andi', warehouse: 'Gudang Produksi', note: '', status: 'pending',
    items: [
      newItem('KBL-0107', 'Kabel NYY 3x2.5 mm', 'meter', '150', 'Instalasi line 3'),
      newItem('', 'MCB 16A', 'pcs', '8'),
    ],
  },
  {
    prId: 6, no: 'PR-6', user: 'dewi', date: '2026-11-18', pic: 'Dewi', warehouse: 'Gudang Utama', note: 'Perlengkapan K3', status: 'approved',
    items: [
      newItem('', 'Helm safety', 'pcs', '15', 'Karyawan baru'),
      newItem('', 'Sepatu safety', 'pasang', '10'),
      newItem('', 'Kacamata pelindung', 'pcs', '20'),
      newItem('', 'Earplug', 'pasang', '50'),
    ],
  },
  {
    prId: 5, no: 'PR-5', user: 'joko', date: '2026-11-16', pic: 'Joko', warehouse: 'Gudang Workshop', note: 'Anggaran belum tersedia', status: 'declined',
    items: [
      newItem('', 'Mesin bor duduk', 'unit', '1', 'Workshop'),
    ],
  },
  {
    prId: 4, no: 'PR-4', user: 'budi', date: '2026-11-12', pic: 'Budi', warehouse: 'Gudang Workshop', note: '', status: 'pending',
    items: [newItem('BRG-0001', 'Bearing 6204 ZZ', 'pcs', '12', 'Mesin press 2'), newItem('', 'Sarung tangan las', 'pasang', '6')],
  },
  {
    prId: 3, no: 'PR-3', user: 'sari', date: '2026-11-09', pic: 'Sari', warehouse: 'Gudang Produksi', note: 'Untuk servis bulanan', status: 'approved',
    items: [newItem('OLI-0012', 'Oli Hidrolik ISO 68', 'liter', '40')],
  },
  {
    prId: 2, no: 'PR-2', user: 'andi', date: '2026-11-05', pic: 'Andi', warehouse: 'Gudang Produksi', note: 'Stok masih cukup', status: 'declined',
    items: [newItem('KBL-0107', 'Kabel NYY 3x2.5 mm', 'meter', '100')],
  },
  {
    prId: 1, no: 'PR-1', user: 'admin', date: '2026-11-02', pic: 'Tidak diketahui', warehouse: 'Gudang Utama', note: 'Salah input', status: 'cancelled',
    items: [newItem('', 'Lampu sorot LED 50W', 'pcs', '4')],
  },
]
