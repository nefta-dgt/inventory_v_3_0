import express from 'express'
import fs from 'node:fs'
import path from 'node:path'
import multer from 'multer'
import pg from 'pg'
import { resolveKategori } from './kategori.js'

// DATE -> 'YYYY-MM-DD' string (tanpa geser timezone)
pg.types.setTypeParser(1082, v => v)

// PG* env vars dibaca otomatis oleh pg
const pool = new pg.Pool({ options: '-c search_path=inventory,public' })
const app = express()
app.use(express.json())

// Foto SKU disimpan di backend/uploads, diakses via /api/uploads/<file>
const UPLOAD_DIR = path.resolve('uploads')
fs.mkdirSync(UPLOAD_DIR, { recursive: true })
app.use('/api/uploads', express.static(UPLOAD_DIR))
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, /^image\/(jpeg|png|webp)$/.test(file.mimetype)),
})
const removeFoto = foto => foto && fs.promises.unlink(path.join(UPLOAD_DIR, path.basename(foto))).catch(() => {})

const wrap = fn => (req, res, next) => fn(req, res).catch(next)

async function tx(fn) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await fn(client)
    await client.query('COMMIT')
    return result
  } catch (e) {
    await client.query('ROLLBACK')
    throw e
  } finally {
    client.release()
  }
}

// ---------- Received (AR + ARD) ----------
app.get('/api/received', wrap(async (req, res) => {
  const { rows } = await pool.query(`
    SELECT r.id_ar, r.department, r.date, r.pic, r.remarks,
           COALESCE(json_agg(d ORDER BY d.id_ard) FILTER (WHERE d.id_ard IS NOT NULL), '[]') AS items
    FROM inventory_assets_received r
    LEFT JOIN inventory_assets_received_detail d ON d.id_ar = r.id_ar
    GROUP BY r.id_ar ORDER BY r.id_ar DESC`)
  res.json(rows)
}))

async function upsertItems(client, id_ar, items) {
  const keep = items.filter(i => i.id_ard).map(i => i.id_ard)
  await client.query(
    'DELETE FROM inventory_assets_received_detail WHERE id_ar = $1 AND NOT (id_ard = ANY($2::int[]))',
    [id_ar, keep])
  for (const i of items) {
    const vals = [i.nama_barang, i.merk || null, i.sn || null, i.qty, i.unit, i.remarks || null]
    if (i.id_ard) {
      await client.query(`UPDATE inventory_assets_received_detail
        SET nama_barang=$1, merk=$2, sn=$3, qty=$4, unit=$5, remarks=$6, updated_at=NOW()
        WHERE id_ard=$7 AND id_ar=$8`, [...vals, i.id_ard, id_ar])
    } else {
      await client.query(`INSERT INTO inventory_assets_received_detail
        (nama_barang, merk, sn, qty, unit, remarks, id_ar) VALUES ($1,$2,$3,$4,$5,$6,$7)`, [...vals, id_ar])
    }
  }
}

app.post('/api/received', wrap(async (req, res) => {
  const { department, date, pic, remarks, items = [] } = req.body
  const id_ar = await tx(async c => {
    const { rows } = await c.query(
      'INSERT INTO inventory_assets_received (department, date, pic, remarks) VALUES ($1,$2,$3,$4) RETURNING id_ar',
      [department, date, pic, remarks || null])
    await upsertItems(c, rows[0].id_ar, items)
    return rows[0].id_ar
  })
  res.status(201).json({ id_ar })
}))

app.put('/api/received/:id', wrap(async (req, res) => {
  const { department, date, pic, remarks, items = [] } = req.body
  await tx(async c => {
    await c.query(`UPDATE inventory_assets_received
      SET department=$1, date=$2, pic=$3, remarks=$4, updated_at=NOW() WHERE id_ar=$5`,
      [department, date, pic, remarks || null, req.params.id])
    await upsertItems(c, Number(req.params.id), items)
  })
  res.json({ ok: true })
}))

app.delete('/api/received/:id', wrap(async (req, res) => {
  await tx(async c => {
    await c.query(`DELETE FROM inventory_assets_usage WHERE id_ard IN
      (SELECT id_ard FROM inventory_assets_received_detail WHERE id_ar = $1)`, [req.params.id])
    await c.query('DELETE FROM inventory_assets_received WHERE id_ar = $1', [req.params.id])
  })
  res.json({ ok: true })
}))

// ---------- Stock ----------
app.get('/api/stock', wrap(async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM v_asset_stock ORDER BY id_ard')
  res.json(rows.map(r => ({ ...r, qty_used: Number(r.qty_used), qty_available: Number(r.qty_available) })))
}))

// ---------- Usage ----------
app.get('/api/usage', wrap(async (req, res) => {
  const { rows } = await pool.query(`
    SELECT u.id, u.id_ard, u.employee, u.qty, u.location, u.purpose,
           d.nama_barang, d.merk, d.unit
    FROM inventory_assets_usage u
    JOIN inventory_assets_received_detail d ON d.id_ard = u.id_ard
    ORDER BY u.id DESC`)
  res.json(rows)
}))

async function checkStock(c, id_ard, qty, exceptId = null) {
  const { rows } = await c.query(`
    SELECT d.qty - COALESCE((SELECT SUM(qty) FROM inventory_assets_usage
      WHERE id_ard = d.id_ard AND id IS DISTINCT FROM $2), 0) AS available
    FROM inventory_assets_received_detail d WHERE d.id_ard = $1 FOR UPDATE`, [id_ard, exceptId])
  if (!rows.length) throw Object.assign(new Error('Barang tidak ditemukan'), { status: 400 })
  if (qty > Number(rows[0].available))
    throw Object.assign(new Error(`Qty melebihi stok tersedia (${rows[0].available})`), { status: 400 })
}

app.post('/api/usage', wrap(async (req, res) => {
  const { id_ard, employee, qty, location, purpose } = req.body
  const id = await tx(async c => {
    await checkStock(c, id_ard, qty)
    const { rows } = await c.query(`INSERT INTO inventory_assets_usage (id_ard, employee, qty, location, purpose)
      VALUES ($1,$2,$3,$4,$5) RETURNING id`, [id_ard, employee, qty, location, purpose || null])
    return rows[0].id
  })
  res.status(201).json({ id })
}))

app.put('/api/usage/:id', wrap(async (req, res) => {
  const { id_ard, employee, qty, location, purpose } = req.body
  await tx(async c => {
    await checkStock(c, id_ard, qty, Number(req.params.id))
    await c.query(`UPDATE inventory_assets_usage
      SET id_ard=$1, employee=$2, qty=$3, location=$4, purpose=$5, updated_at=NOW() WHERE id=$6`,
      [id_ard, employee, qty, location, purpose || null, req.params.id])
  })
  res.json({ ok: true })
}))

app.delete('/api/usage/:id', wrap(async (req, res) => {
  await pool.query('DELETE FROM inventory_assets_usage WHERE id = $1', [req.params.id])
  res.json({ ok: true })
}))

// ---------- Users (hr.users, untuk pilihan user_id) ----------
app.get('/api/users', wrap(async (req, res) => {
  const { rows } = await pool.query(
    'SELECT user_id, username, employee_name FROM hr.users WHERE is_active ORDER BY employee_name')
  res.json(rows)
}))

// ---------- SKU Assets ----------
app.get('/api/sku-assets', wrap(async (req, res) => {
  const { rows } = await pool.query(`
    SELECT s.*, u.employee_name AS user_name
    FROM sku_assets s LEFT JOIN hr.users u ON u.user_id = s.user_id
    ORDER BY s.sku_id DESC`)
  res.json(rows)
}))

const skuFields = b => [b.user_id || null, b.item_name, b.unit, b.serial_number || null, b.merk || null, b.remarks || null]

app.post('/api/sku-assets', upload.single('foto'), wrap(async (req, res) => {
  const foto = req.file ? `/api/uploads/${req.file.filename}` : null
  const { rows } = await pool.query(`INSERT INTO sku_assets (user_id, item_name, unit, serial_number, merk, remarks, foto)
    VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING sku_id`, [...skuFields(req.body), foto])
  res.status(201).json({ sku_id: rows[0].sku_id })
}))

app.put('/api/sku-assets/:id', upload.single('foto'), wrap(async (req, res) => {
  const { rows: [old] } = await pool.query('SELECT foto FROM sku_assets WHERE sku_id = $1', [req.params.id])
  if (!old) return res.status(404).json({ message: 'SKU tidak ditemukan' })
  let foto = old.foto
  if (req.file) foto = `/api/uploads/${req.file.filename}`
  else if (req.body.hapus_foto === 'true') foto = null
  await pool.query(`UPDATE sku_assets
    SET user_id=$1, item_name=$2, unit=$3, serial_number=$4, merk=$5, remarks=$6, foto=$7, "timestamp"=NOW()
    WHERE sku_id=$8`, [...skuFields(req.body), foto, req.params.id])
  if (foto !== old.foto) removeFoto(old.foto)
  res.json({ ok: true })
}))

app.delete('/api/sku-assets/:id', wrap(async (req, res) => {
  const { rows: [old] } = await pool.query('DELETE FROM sku_assets WHERE sku_id = $1 RETURNING foto', [req.params.id])
  removeFoto(old?.foto)
  res.json({ ok: true })
}))

// ---------- Kategori + nomor SKU ----------
app.get('/api/kategori', wrap(async (req, res) => {
  const { rows } = await pool.query(`
    SELECT k1.kode, k1.nama,
           json_agg(json_build_object('kode', k2.kode, 'nama', k2.nama) ORDER BY k2.nama) AS sub
    FROM kategori_1 k1 JOIN kategori_2 k2 ON k2.kategori_1 = k1.kode
    GROUP BY k1.kode ORDER BY k1.nama`)
  res.json(rows)
}))

// Preview saja (kategori baru belum disimpan); nomor final ditentukan saat insert
app.get('/api/sku-next', wrap(async (req, res) => {
  const { k1, k2 } = await resolveKategori(pool, req.query.k1, req.query.k2)
  const { rows: [r] } = await pool.query('SELECT next_sku_id($1, $2) AS sku_id', [k1.kode, k2.kode])
  res.json({ sku_id: r.sku_id, kategori_1: k1, kategori_2: k2 })
}))

// ---------- Form Initial Balance: SKU baru + stock opname awal ----------
const IB_SUMBER = 'initial_balance'
const IB_REQUIRED = ['kategori_1', 'kategori_2', 'nama_barang', 'unit', 'date', 'qty', 'condition', 'location', 'pic']

// Jalankan fn dalam transaksi; kalau gagal, foto yang baru ter-upload dibuang
async function withUploads(req, res, fn) {
  const fotos = (req.files || []).map(f => `/api/uploads/${f.filename}`)
  const missing = IB_REQUIRED.filter(k => !String(req.body[k] ?? '').trim())
  if (missing.length) {
    fotos.forEach(removeFoto)
    return res.status(400).json({ message: `Field wajib: ${missing.join(', ')}` })
  }
  try {
    return await tx(async c => {
      // Kunci supaya 2 submit bersamaan tidak membuat kode kategori / nomor SKU yang sama
      await c.query("SELECT pg_advisory_xact_lock(hashtext('inventory:sku'))")
      return fn(c, fotos)
    })
  } catch (e) {
    fotos.forEach(removeFoto)
    throw e
  }
}

app.get('/api/initial-balance', wrap(async (req, res) => {
  const { rows } = await pool.query(`
    SELECT so.id, so.sku_id, so.so_date AS date, so.qty, so.condition, so.location, so.pic, so.foto, so."timestamp",
           s.item_name AS nama_barang, s.unit, s.kategori_1, s.kategori_2,
           k1.nama AS kategori_1_nama, k2.nama AS kategori_2_nama
    FROM stock_opname_assets so
    JOIN sku_assets s USING (sku_id)
    LEFT JOIN kategori_1 k1 ON k1.kode = s.kategori_1
    LEFT JOIN kategori_2 k2 ON k2.kategori_1 = s.kategori_1 AND k2.kode = s.kategori_2
    WHERE so.sumber = $1
    ORDER BY so."timestamp" DESC, so.id DESC`, [IB_SUMBER])
  res.json(rows)
}))

app.post('/api/initial-balance', upload.array('foto', 5), wrap(async (req, res) => {
  const b = req.body
  const result = await withUploads(req, res, async (c, fotos) => {
    const { k1, k2 } = await resolveKategori(c, b.kategori_1, b.kategori_2, { create: true })
    const { rows: [sku] } = await c.query(`INSERT INTO sku_assets (sku_id, kategori_1, kategori_2, item_name, unit, user_id)
      VALUES (next_sku_id($1, $2), $1, $2, $3, $4, $5) RETURNING sku_id`,
      [k1.kode, k2.kode, b.nama_barang.trim(), b.unit, b.user_id || null])
    const { rows: [so] } = await c.query(`INSERT INTO stock_opname_assets
      (sku_id, so_date, qty, condition, location, pic, foto, user_id, sumber)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
      [sku.sku_id, b.date, Number(b.qty), b.condition, b.location.trim(), b.pic.trim(), fotos, b.user_id || null, IB_SUMBER])
    return { sku_id: sku.sku_id, stock_opname_id: so.id }
  })
  if (result) res.status(201).json(result)
}))

// Edit semua field. foto_keep = JSON array foto lama yang dipertahankan, file baru via 'foto'.
app.put('/api/initial-balance/:id', upload.array('foto', 5), wrap(async (req, res) => {
  const b = req.body
  let removed = []
  const result = await withUploads(req, res, async (c, fotos) => {
    const { rows: [old] } = await c.query(`
      SELECT so.sku_id, so.foto, s.kategori_1, s.kategori_2
      FROM stock_opname_assets so JOIN sku_assets s USING (sku_id)
      WHERE so.id = $1 AND so.sumber = $2 FOR UPDATE OF so`, [req.params.id, IB_SUMBER])
    if (!old) throw Object.assign(new Error('Data tidak ditemukan'), { status: 404 })

    const keep = JSON.parse(b.foto_keep || '[]').filter(f => old.foto.includes(f))
    const foto = [...keep, ...fotos]
    if (foto.length > 5) throw Object.assign(new Error('Maksimal 5 foto'), { status: 400 })
    removed = old.foto.filter(f => !keep.includes(f))

    const { k1, k2 } = await resolveKategori(c, b.kategori_1, b.kategori_2, { create: true })
    let skuId = old.sku_id
    // Kategori berubah -> nomor SKU ikut berubah (FK di tabel lain ikut ter-update / cascade)
    if (k1.kode !== old.kategori_1 || k2.kode !== old.kategori_2) {
      const { rows: [n] } = await c.query('SELECT next_sku_id($1, $2) AS id', [k1.kode, k2.kode])
      skuId = n.id
    }
    await c.query(`UPDATE sku_assets
      SET sku_id=$1, kategori_1=$2, kategori_2=$3, item_name=$4, unit=$5, "timestamp"=NOW()
      WHERE sku_id=$6`, [skuId, k1.kode, k2.kode, b.nama_barang.trim(), b.unit, old.sku_id])
    await c.query(`UPDATE stock_opname_assets
      SET so_date=$1, qty=$2, condition=$3, location=$4, pic=$5, foto=$6, "timestamp"=NOW()
      WHERE id=$7`, [b.date, Number(b.qty), b.condition, b.location.trim(), b.pic.trim(), foto, req.params.id])
    return { sku_id: skuId, stock_opname_id: Number(req.params.id) }
  })
  if (!result) return
  removed.forEach(removeFoto)
  res.json(result)
}))

// Hapus stock opname + SKU-nya (SKU ikut dihapus kalau tidak dipakai data lain)
app.delete('/api/initial-balance/:id', wrap(async (req, res) => {
  const old = await tx(async c => {
    const { rows: [so] } = await c.query(
      'DELETE FROM stock_opname_assets WHERE id = $1 AND sumber = $2 RETURNING sku_id, foto', [req.params.id, IB_SUMBER])
    if (!so) throw Object.assign(new Error('Data tidak ditemukan'), { status: 404 })
    const { rows: [ref] } = await c.query(`
      SELECT EXISTS (SELECT 1 FROM stock_opname_assets WHERE sku_id = $1)
          OR EXISTS (SELECT 1 FROM initial_assets WHERE sku_id = $1) AS used`, [so.sku_id])
    if (!ref.used) await c.query('DELETE FROM sku_assets WHERE sku_id = $1', [so.sku_id])
    return { ...so, skuDeleted: !ref.used }
  })
  old.foto.forEach(removeFoto)
  res.json({ ok: true, sku_deleted: old.skuDeleted })
}))

// ---------- Initial Assets (PK = sku_id) ----------
app.get('/api/initial-assets', wrap(async (req, res) => {
  const { rows } = await pool.query(`
    SELECT ia.*, s.item_name, s.serial_number, s.merk, s.unit
    FROM initial_assets ia JOIN sku_assets s USING (sku_id)
    ORDER BY ia.sku_id DESC`)
  res.json(rows)
}))

app.post('/api/initial-assets', wrap(async (req, res) => {
  const { sku_id, date, qty, location, pic } = req.body
  await pool.query(`INSERT INTO initial_assets (sku_id, date, qty, location, pic) VALUES ($1,$2,$3,$4,$5)`,
    [sku_id, date, qty, location, pic])
  res.status(201).json({ sku_id })
}))

app.put('/api/initial-assets/:id', wrap(async (req, res) => {
  const { date, qty, location, pic } = req.body
  await pool.query(`UPDATE initial_assets
    SET date=$1, qty=$2, location=$3, pic=$4, "timestamp"=NOW() WHERE sku_id=$5`,
    [date, qty, location, pic, req.params.id])
  res.json({ ok: true })
}))

app.delete('/api/initial-assets/:id', wrap(async (req, res) => {
  await pool.query('DELETE FROM initial_assets WHERE sku_id = $1', [req.params.id])
  res.json({ ok: true })
}))

// ---------- Stock Opname Assets ----------
app.get('/api/stock-opname', wrap(async (req, res) => {
  const { rows } = await pool.query(`
    SELECT so.*, s.item_name, s.merk, s.unit, s.serial_number, u.employee_name AS user_name
    FROM stock_opname_assets so
    JOIN sku_assets s USING (sku_id)
    LEFT JOIN hr.users u ON u.user_id = so.user_id
    ORDER BY so.so_date DESC, so.id DESC`)
  res.json(rows)
}))

const soFields = b => [b.user_id || null, b.so_date, b.sku_id, b.qty, b.condition, b.location, b.pic]

app.post('/api/stock-opname', wrap(async (req, res) => {
  const { rows } = await pool.query(`INSERT INTO stock_opname_assets (user_id, so_date, sku_id, qty, condition, location, pic)
    VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`, soFields(req.body))
  res.status(201).json({ id: rows[0].id })
}))

app.put('/api/stock-opname/:id', wrap(async (req, res) => {
  await pool.query(`UPDATE stock_opname_assets
    SET user_id=$1, so_date=$2, sku_id=$3, qty=$4, condition=$5, location=$6, pic=$7, "timestamp"=NOW()
    WHERE id=$8`, [...soFields(req.body), req.params.id])
  res.json({ ok: true })
}))

app.delete('/api/stock-opname/:id', wrap(async (req, res) => {
  const { rows: [old] } = await pool.query('DELETE FROM stock_opname_assets WHERE id = $1 RETURNING foto', [req.params.id])
  old?.foto.forEach(removeFoto)
  res.json({ ok: true })
}))

app.use((err, req, res, _next) => {
  console.error(err)
  // Pesan ramah untuk error constraint Postgres
  const pgMsg = {
    23505: 'Data sudah ada (duplikat)',
    23503: 'Data masih dipakai / referensi tidak ditemukan',
    23001: 'Data masih dipakai di tabel lain (initial / stock opname)',
    23514: 'Nilai tidak valid',
    '22P02': 'Format data tidak valid',
  }[err.code]
  res.status(err.status || (pgMsg ? 400 : 500)).json({ message: pgMsg ? `${pgMsg}: ${err.detail || err.message}` : err.message })
})

const port = process.env.PORT || 3000
app.listen(port, () => console.log(`API jalan di http://localhost:${port}`))
