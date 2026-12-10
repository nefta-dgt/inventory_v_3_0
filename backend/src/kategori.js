// Kategori bisa diketik bebas: dicocokkan ke kode / nama yang sudah ada,
// kalau tidak ada dibuatkan kode singkatan otomatis (Kursi -> KRS, Meja -> MEJ).

const VOWELS = new Set(['A', 'I', 'U', 'E', 'O'])

// Urutan huruf kandidat: huruf pertama, lalu konsonan, lalu vokal (posisi asli tetap terjaga)
function letterPool(name) {
  const words = name.toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').split(/\s+/).filter(Boolean)
  if (!words.length) return []
  if (words.length === 1) {
    const w = words[0]
    const idx = [0]
    for (let i = 1; i < w.length; i++) if (!VOWELS.has(w[i])) idx.push(i)
    for (let i = 1; i < w.length; i++) if (VOWELS.has(w[i])) idx.push(i)
    // 3 huruf pertama dari pool diurutkan sesuai posisi asli, sisanya cadangan
    const head = idx.slice(0, 3).sort((a, b) => a - b)
    return [...head, ...idx.slice(3)].map(i => w[i])
  }
  // Banyak kata: inisial tiap kata, lalu sisa huruf kata terakhir (konsonan dulu)
  const initials = words.map(w => w[0])
  const last = words.at(-1).slice(1).split('')
  return [...initials, ...last.filter(c => !VOWELS.has(c)), ...last.filter(c => VOWELS.has(c))]
}

export function abbreviate(name, taken, len = 3) {
  const pool = letterPool(name)
  if (!pool.length) throw Object.assign(new Error('Nama kategori tidak valid'), { status: 400 })
  const has = code => taken.has(code)
  const base = pool.slice(0, len).join('')
  if (!has(base)) return base
  // Alternatif: huruf pertama tetap, 2 huruf lain dipilih berurutan dari pool
  for (let i = 1; i < pool.length; i++) {
    for (let j = i + 1; j < pool.length; j++) {
      const code = pool[0] + pool[i] + pool[j]
      if (!has(code)) return code
    }
  }
  for (let n = 2; n < 100; n++) {
    const code = base.slice(0, len - 1) + n
    if (!has(code)) return code
  }
  throw new Error('Tidak bisa membuat kode unik')
}

const norm = s => String(s ?? '').trim()

// Resolve input kategori I & II. create=true -> kategori baru langsung disimpan.
export async function resolveKategori(c, k1Input, k2Input, { create = false } = {}) {
  const k1In = norm(k1Input)
  const k2In = norm(k2Input)
  if (!k1In || !k2In) throw Object.assign(new Error('Kategori I dan II wajib diisi'), { status: 400 })

  const { rows: k1Rows } = await c.query('SELECT kode, nama FROM kategori_1')
  let k1 = k1Rows.find(r => r.kode.toUpperCase() === k1In.toUpperCase() || r.nama.toLowerCase() === k1In.toLowerCase())
  if (k1) k1 = { ...k1, baru: false }
  else {
    k1 = { kode: abbreviate(k1In, new Set(k1Rows.map(r => r.kode))), nama: k1In, baru: true }
    if (create) await c.query('INSERT INTO kategori_1 (kode, nama) VALUES ($1, $2)', [k1.kode, k1.nama])
  }

  const { rows: k2Rows } = k1.baru && !create
    ? { rows: [] }
    : await c.query('SELECT kode, nama FROM kategori_2 WHERE kategori_1 = $1', [k1.kode])
  let k2 = k2Rows.find(r => r.kode.toUpperCase() === k2In.toUpperCase() || r.nama.toLowerCase() === k2In.toLowerCase())
  if (k2) k2 = { ...k2, baru: false }
  else {
    k2 = { kode: abbreviate(k2In, new Set(k2Rows.map(r => r.kode))), nama: k2In, baru: true }
    if (create) await c.query('INSERT INTO kategori_2 (kategori_1, kode, nama) VALUES ($1, $2, $3)', [k1.kode, k2.kode, k2.nama])
  }
  return { k1, k2 }
}
