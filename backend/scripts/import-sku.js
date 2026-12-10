// Import daftar SKU awal (database/data/sku_awal.tsv) ke inventory.sku_assets.
// Jalankan: node --env-file=.env scripts/import-sku.js  (dari folder backend)
// Aman dijalankan ulang: SKU yang sudah ada dilewati.
import fs from 'node:fs'
import path from 'node:path'
import pg from 'pg'

const file = path.resolve(import.meta.dirname, '../../database/data/sku_awal.tsv')
const pool = new pg.Pool({ options: '-c search_path=inventory,public' })

const rows = []
const skipped = []
const fixed = []

for (const [i, line] of fs.readFileSync(file, 'utf8').split(/\r?\n/).entries()) {
  if (!line.trim()) continue
  const [rawCode = '', rawName = ''] = line.split('\t')
  const name = rawName.replace(/\s+/g, ' ').trim()
  const code = rawCode.trim().replace(/-+$/, '').toUpperCase()
  if (!code) { skipped.push(`baris ${i + 1}: "${name}" (tanpa kode)`); continue }
  const m = code.match(/^([A-Z0-9]+)-([A-Z0-9]+)-(\d+)$/)
  if (!m) { skipped.push(`baris ${i + 1}: "${rawCode}" format tidak valid`); continue }
  if (code !== rawCode) fixed.push(`"${rawCode}" -> "${code}"`)
  rows.push({ line: i + 1, code, k1: m[1], k2: m[2], name })
}

const client = await pool.connect()
try {
  await client.query('BEGIN')
  const { rows: kats } = await client.query('SELECT kategori_1, kode FROM kategori_2')
  const katSet = new Set(kats.map(k => `${k.kategori_1}-${k.kode}`))
  const { rows: existing } = await client.query('SELECT sku_id FROM sku_assets')
  const used = new Set(existing.map(r => r.sku_id))

  const dupes = []
  let inserted = 0
  let already = 0
  const seen = new Set()

  const insert = async (r, sku) => {
    await client.query(
      `INSERT INTO sku_assets (sku_id, kategori_1, kategori_2, item_name, unit, remarks)
       VALUES ($1,$2,$3,$4,'unit',$5)`,
      [sku, r.k1, r.k2, r.name, r.note || null])
    used.add(sku)
    inserted++
  }

  for (const r of rows) {
    if (!katSet.has(`${r.k1}-${r.k2}`)) { skipped.push(`baris ${r.line}: kategori ${r.k1}-${r.k2} tidak ada`); continue }
    if (seen.has(r.code)) { dupes.push(r); continue } // kode dobel di file: diberi nomor baru di akhir
    seen.add(r.code)
    if (used.has(r.code)) { already++; continue }
    await insert(r, r.code)
  }

  for (const r of dupes) {
    const prefix = `${r.k1}-${r.k2}-`
    const max = Math.max(0, ...[...used].filter(s => s.startsWith(prefix)).map(s => Number(s.slice(prefix.length))))
    const sku = prefix + String(max + 1).padStart(3, '0')
    r.note = `Import: kode asli ${r.code} dobel, diberi nomor baru`
    await insert(r, sku)
    fixed.push(`dobel ${r.code} "${r.name}" -> ${sku}`)
  }

  await client.query('COMMIT')
  console.log(`Masuk: ${inserted}, sudah ada (dilewati): ${already}`)
  if (fixed.length) console.log('Diperbaiki:\n  ' + fixed.join('\n  '))
  if (skipped.length) console.log('Dilewati:\n  ' + skipped.join('\n  '))
} catch (e) {
  await client.query('ROLLBACK')
  console.error('Gagal, tidak ada yang tersimpan:', e.message)
  process.exitCode = 1
} finally {
  client.release()
  await pool.end()
}
