import express, { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import type { PoolClient } from "pg";
import { z } from "zod";
import { pool } from "../../core/db.js";
import { PERM, requirePermission } from "../../core/permissions.js";
import { fotoUrl, removeFile, removeIfUnused, upload, UPLOAD_DIR } from "./foto.js";
import { nextSkuId, resolveKategori } from "./kategori.js";

// Section assets (inventaris aset kantor/proyek): dipasang di /api/assets.
// Jangan meng-import dari modules/purchasing atau modules/inventory; yang dipakai bersama hanya core/.
export const assetsRouter = Router();

const view = requirePermission(PERM.asset.view);
const create = requirePermission(PERM.asset.create);
const edit = requirePermission(PERM.asset.edit);

const text = (max: number) => z.string().trim().min(1).max(max);
const optional = (max: number) =>
  z.string().trim().max(max).optional().transform((v) => v || null);
const date = z.iso.date();
const condition = z.enum(["Baik", "Rusak Ringan", "Rusak Berat", "Hilang"]);
const availability = z.enum(["In Use", "Stock", "Maintenance", "Disposed"]);
const MAX_INT = 2147483647;

// Availability di form (bahasa Inggris) -> assets.asset_status_enum di database.
const ASSET_STATUS: Record<z.infer<typeof availability>, string> = {
  "In Use": "in_use",
  Stock: "available",
  Maintenance: "maintenance",
  Disposed: "gone",
};

const skuBody = z.object({
  item_name: text(150),
  unit: text(20),
  serial_number: optional(100),
  merk: optional(100),
  remarks: optional(2000),
  hapus_foto: z.string().optional(),
});

// Field Movement (langkah 3 form Initial Stock): dicatat di assets.movement_assets.
// Kalau availability "Stock", field-field ini tidak perlu diisi (form tidak menampilkannya).
const movementFields = {
  availability,
  assigned_to: optional(100),
  movement_qty: z.coerce.number().int().positive().max(MAX_INT).optional(),
  movement_remarks: optional(2000),
};
const movementBody = z.object(movementFields);

const hasLetter = text(100).regex(/[A-Za-z0-9]/);
const initialBody = z.object({
  kategori1: hasLetter,
  kategori2: hasLetter,
  nama_barang: text(150),
  unit: text(20),
  serial_number: optional(100),
  merk: optional(100),
  remarks: optional(2000),
  date,
  qty: z.coerce.number().int().positive().max(MAX_INT),
  condition,
  location: text(150),
  pic: text(100),
  ...movementFields,
});

const initialExistingBody = z.object({
  sku_id: text(20),
  date,
  qty: z.coerce.number().int().positive().max(MAX_INT),
  condition,
  location: text(150),
  pic: text(100),
  ...movementFields,
});

const parseKeepFoto = (raw: unknown): string[] => {
  if (typeof raw !== "string" || !raw) return [];
  const parsed = JSON.parse(raw);
  return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
};

const initialEditBody = z.object({
  date,
  qty: z.coerce.number().int().positive().max(MAX_INT),
  condition: condition.optional(),
  location: text(150),
  pic: text(100),
  keep_foto: z.string().optional(),
});

const movementEditBody = z.object({
  date,
  asset_status: z.enum(["in_use", "available", "return", "maintenance", "gone"]),
  location: optional(150),
  assigned_to: optional(100),
  condition: condition.nullable().optional(),
  qty: z.coerce.number().int().positive().max(MAX_INT).nullable().optional(),
  remarks: optional(2000),
  keep_foto: z.string().optional(),
});

const opnameBody = z.object({
  sku_id: text(20),
  so_date: date,
  qty: z.number().int().min(0).max(MAX_INT),
  condition,
  location: text(150),
  pic: text(100),
});

// timestamp tanpa zona di database dikirim sebagai waktu pasti agar tidak bergeser di browser.
const TS = `"timestamp" at time zone current_setting('TimeZone') as "timestamp"`;

async function transaction<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  try {
    await c.query("begin");
    const result = await fn(c);
    await c.query("commit");
    return result;
  } catch (err) {
    await c.query("rollback");
    throw err;
  } finally {
    c.release();
  }
}

assetsRouter.use("/uploads", view, express.static(UPLOAD_DIR, { fallthrough: false }));

assetsRouter.get("/kategori", view, async (_req, res) => {
  const { rows } = await pool.query(`
    select k1.kode, k1.nama,
           coalesce(json_agg(json_build_object('kode', k2.kode, 'nama', k2.nama) order by k2.nama)
                    filter (where k2.kode is not null), '[]') as sub
    from assets.kategori_1 k1
    left join assets.kategori_2 k2 on k2.kategori_1 = k1.kode
    group by k1.kode
    order by k1.nama`);
  res.json(rows);
});

assetsRouter.get("/sku", view, async (_req, res) => {
  const { rows } = await pool.query(`
    select sku_id, ${TS}, user_id, kategori_1, kategori_2, item_name, unit, serial_number, merk, remarks, foto
    from assets.sku_assets order by sku_id`);
  res.json(rows);
});

assetsRouter.put("/sku/:id", edit, upload.single("foto"), async (req, res) => {
  const added = req.file ? fotoUrl(req.file) : null;
  let old: string | null;
  try {
    const b = skuBody.parse(req.body);
    old = await transaction(async (c) => {
      const { rows } = await c.query<{ foto: string | null }>(
        "select foto from assets.sku_assets where sku_id = $1 for update",
        [req.params.id],
      );
      if (!rows[0]) throw Object.assign(new Error("SKU tidak ditemukan"), { status: 404 });
      const foto = added ?? (b.hapus_foto === "true" ? null : rows[0].foto);
      await c.query(
        `update assets.sku_assets
         set item_name = $1, unit = $2, serial_number = $3, merk = $4, remarks = $5, foto = $6
         where sku_id = $7`,
        [b.item_name, b.unit, b.serial_number, b.merk, b.remarks, foto, req.params.id],
      );
      return rows[0].foto !== foto ? rows[0].foto : null;
    });
  } catch (err) {
    if (added) await removeFile(added);
    throw err;
  }
  if (old) await removeIfUnused(old);
  res.json({ ok: true });
});

assetsRouter.get("/initial-balance", view, async (_req, res) => {
  const { rows } = await pool.query(`
    select sku_id, ${TS}, date::text as date, qty, location, pic
    from assets.initial_assets order by sku_id`);
  res.json(rows);
});

assetsRouter.get("/movement", view, async (_req, res) => {
  const { rows } = await pool.query(`
    select id, ${TS}, user_id, sku_id, date::text as date, asset_status, location, assigned_to, condition, remarks, qty, foto
    from assets.movement_assets order by id desc`);
  res.json(rows);
});

assetsRouter.put("/initial-balance/:skuId", edit, upload.array("foto", 5), async (req, res) => {
  const added = ((req.files as Express.Multer.File[]) ?? []).map(fotoUrl);
  let removed: string[] = [];
  try {
    const skuId = text(20).parse(req.params.skuId);
    const b = initialEditBody.parse(req.body);
    const keep = parseKeepFoto(b.keep_foto);
    removed = await transaction(async (c) => {
      const { rowCount: movCount } = await c.query(
        "select 1 from assets.movement_assets where sku_id = $1 limit 1",
        [skuId],
      );
      if (movCount) {
        throw Object.assign(
          new Error("Initial balance tidak bisa diubah atau dihapus selama masih ada stock movement untuk SKU ini"),
          { status: 409 },
        );
      }
      const { rowCount } = await c.query(
        `update assets.initial_assets
         set date = $1, qty = $2, location = $3, pic = $4
         where sku_id = $5`,
        [b.date, b.qty, b.location, b.pic, skuId],
      );
      if (!rowCount) throw Object.assign(new Error("Initial stock tidak ditemukan"), { status: 404 });

      const { rows: soRows } = await c.query<{ foto: string[] }>(
        "select foto from assets.stock_opname_assets where sku_id = $1 and sumber = 'initial_balance' for update",
        [skuId],
      );
      const prevFotos = soRows.flatMap((r) => r.foto);
      const kept = prevFotos.filter((f) => keep.includes(f));
      const nextFotos = [...kept, ...added].slice(0, 5);
      await c.query(
        `update assets.stock_opname_assets
         set so_date = $1, qty = $2, location = $3, pic = $4, condition = coalesce($5, condition), foto = $6
         where sku_id = $7 and sumber = 'initial_balance'`,
        [b.date, b.qty, b.location, b.pic, b.condition ?? null, nextFotos, skuId],
      );
      return prevFotos.filter((f) => !nextFotos.includes(f));
    });
  } catch (err) {
    await Promise.all(added.map(removeFile));
    throw err;
  }
  await Promise.all(removed.map(removeIfUnused));
  res.json({ ok: true });
});

assetsRouter.delete("/initial-balance/:skuId", edit, async (req, res) => {
  const skuId = text(20).parse(req.params.skuId);
  const fotos = await transaction(async (c) => {
    const { rowCount: movCount } = await c.query(
      "select 1 from assets.movement_assets where sku_id = $1 limit 1",
      [skuId],
    );
    if (movCount) {
      throw Object.assign(
        new Error("Initial balance tidak bisa diubah atau dihapus selama masih ada stock movement untuk SKU ini"),
        { status: 409 },
      );
    }
    const { rowCount } = await c.query("delete from assets.initial_assets where sku_id = $1", [skuId]);
    if (!rowCount) throw Object.assign(new Error("Initial stock tidak ditemukan"), { status: 404 });
    const { rows } = await c.query<{ foto: string[] }>(
      "delete from assets.stock_opname_assets where sku_id = $1 and sumber = 'initial_balance' returning foto",
      [skuId],
    );
    return rows.flatMap((r) => r.foto);
  });
  await Promise.all(fotos.map(removeIfUnused));
  res.json({ ok: true });
});

assetsRouter.put("/movement/:id", edit, upload.array("foto", 5), async (req, res) => {
  const added = ((req.files as Express.Multer.File[]) ?? []).map(fotoUrl);
  let removed: string[] = [];
  try {
    const id = z.coerce.number().int().positive().max(MAX_INT).parse(req.params.id);
    const b = movementEditBody.parse(req.body);
    const keep = parseKeepFoto(b.keep_foto);
    removed = await transaction(async (c) => {
      const { rows } = await c.query<{ foto: string[] }>(
        "select foto from assets.movement_assets where id = $1 for update",
        [id],
      );
      if (!rows[0]) throw Object.assign(new Error("Data movement tidak ditemukan"), { status: 404 });
      const prevFotos = rows[0].foto;
      const kept = prevFotos.filter((f) => keep.includes(f));
      const nextFotos = [...kept, ...added].slice(0, 5);
      await c.query(
        `update assets.movement_assets
         set date = $1, asset_status = $2, location = $3, assigned_to = $4, condition = $5, qty = $6, remarks = $7, foto = $8
         where id = $9`,
        [
          b.date,
          b.asset_status,
          b.location,
          b.assigned_to,
          b.condition ?? null,
          b.qty ?? null,
          b.remarks,
          nextFotos,
          id,
        ],
      );
      return prevFotos.filter((f) => !nextFotos.includes(f));
    });
  } catch (err) {
    await Promise.all(added.map(removeFile));
    throw err;
  }
  await Promise.all(removed.map(removeIfUnused));
  res.json({ ok: true });
});

assetsRouter.delete("/movement/:id", edit, async (req, res) => {
  const id = z.coerce.number().int().positive().max(MAX_INT).parse(req.params.id);
  const { rows } = await pool.query<{ foto: string[] }>(
    "delete from assets.movement_assets where id = $1 returning foto",
    [id],
  );
  if (!rows[0]) return res.status(404).json({ error: "Data movement tidak ditemukan" });
  await Promise.all(rows[0].foto.map(removeIfUnused));
  res.json({ ok: true });
});

async function insertMovement(
  c: PoolClient,
  userId: string,
  sku_id: string,
  b: z.infer<typeof movementBody> & { date: string },
  location: string,
  cond: z.infer<typeof condition>,
  fotos: string[],
) {
  await c.query(
    `insert into assets.movement_assets
       (user_id, sku_id, date, asset_status, location, assigned_to, condition, remarks, qty, foto)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [
      userId,
      sku_id,
      b.date,
      ASSET_STATUS[b.availability],
      location,
      b.availability === "In Use" ? b.assigned_to : null,
      cond,
      b.movement_remarks,
      b.movement_qty ?? null,
      fotos,
    ],
  );
}

// SKU baru, initial_assets, stock opname awal, dan movement awal disimpan dalam satu transaksi.
assetsRouter.post("/initial-balance", create, upload.array("foto", 5), async (req, res) => {
  const fotos = ((req.files as Express.Multer.File[]) ?? []).map(fotoUrl);
  try {
    const b = initialBody.parse(req.body);
    const sku_id = await transaction(async (c) => {
      // Kunci supaya dua penyimpanan bersamaan tidak membuat kode atau nomor yang sama.
      await c.query("select pg_advisory_xact_lock(hashtext('assets:sku'))");
      const { k1, k2 } = await resolveKategori(c, b.kategori1, b.kategori2);
      const id = await nextSkuId(c, k1, k2);
      const userId = req.user!.userId;
      await c.query(
        `insert into assets.sku_assets
           (sku_id, user_id, kategori_1, kategori_2, item_name, unit, serial_number, merk, remarks, foto)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [id, userId, k1, k2, b.nama_barang, b.unit, b.serial_number, b.merk, b.remarks, fotos[0] ?? null],
      );
      await c.query(
        "insert into assets.initial_assets (sku_id, date, qty, location, pic) values ($1,$2,$3,$4,$5)",
        [id, b.date, b.qty, b.location, b.pic],
      );
      await c.query(
        `insert into assets.stock_opname_assets
           (sku_id, user_id, so_date, qty, condition, location, pic, foto, sumber)
         values ($1,$2,$3,$4,$5,$6,$7,$8,'initial_balance')`,
        [id, userId, b.date, b.qty, b.condition, b.location, b.pic, fotos],
      );
      await insertMovement(c, userId, id, b, b.location, b.condition, fotos);
      return id;
    });
    res.status(201).json({ sku_id });
  } catch (err) {
    await Promise.all(fotos.map(removeFile));
    throw err;
  }
});

// Initial stock untuk SKU yang sudah ada (belum pernah di-opname). initial_assets.sku_id adalah
// primary key, jadi satu SKU hanya boleh punya satu baris initial stock.
assetsRouter.post("/initial-balance/existing", create, upload.array("foto", 5), async (req, res) => {
  const fotos = ((req.files as Express.Multer.File[]) ?? []).map(fotoUrl);
  try {
    const b = initialExistingBody.parse(req.body);
    await transaction(async (c) => {
      const { rows } = await c.query(
        "select 1 from assets.sku_assets where sku_id = $1 for update",
        [b.sku_id],
      );
      if (!rows[0]) throw Object.assign(new Error("SKU tidak ditemukan"), { status: 404 });
      const { rowCount } = await c.query(
        "select 1 from assets.initial_assets where sku_id = $1",
        [b.sku_id],
      );
      if (rowCount) {
        throw Object.assign(new Error("SKU ini sudah punya initial stock"), { status: 409 });
      }
      const userId = req.user!.userId;
      await c.query(
        "insert into assets.initial_assets (sku_id, user_id, date, qty, location, pic) values ($1,$2,$3,$4,$5,$6)",
        [b.sku_id, userId, b.date, b.qty, b.location, b.pic],
      );
      await c.query(
        `insert into assets.stock_opname_assets
           (sku_id, user_id, so_date, qty, condition, location, pic, foto, sumber)
         values ($1,$2,$3,$4,$5,$6,$7,$8,'initial_balance')`,
        [b.sku_id, userId, b.date, b.qty, b.condition, b.location, b.pic, fotos],
      );
      await insertMovement(c, userId, b.sku_id, b, b.location, b.condition, fotos);
    });
    res.status(201).json({ sku_id: b.sku_id });
  } catch (err) {
    await Promise.all(fotos.map(removeFile));
    throw err;
  }
});

assetsRouter.get("/stock-opname", view, async (_req, res) => {
  const { rows } = await pool.query(`
    select id, ${TS}, user_id, so_date::text as so_date, sku_id, qty, condition, location, pic, foto, sumber
    from assets.stock_opname_assets order by id`);
  res.json(rows);
});

assetsRouter.post("/stock-opname", create, async (req, res) => {
  const b = opnameBody.parse(req.body);
  const { rows } = await pool.query(
    `insert into assets.stock_opname_assets (user_id, sku_id, so_date, qty, condition, location, pic)
     values ($1,$2,$3,$4,$5,$6,$7) returning id`,
    [req.user!.userId, b.sku_id, b.so_date, b.qty, b.condition, b.location, b.pic],
  );
  res.status(201).json({ id: rows[0].id });
});

// Foto dan sumber tidak diubah di sini.
assetsRouter.put("/stock-opname/:id", edit, async (req, res) => {
  const id = z.coerce.number().int().positive().max(MAX_INT).parse(req.params.id);
  const b = opnameBody.parse(req.body);
  const { rowCount } = await pool.query(
    `update assets.stock_opname_assets
     set sku_id = $1, so_date = $2, qty = $3, condition = $4, location = $5, pic = $6
     where id = $7`,
    [b.sku_id, b.so_date, b.qty, b.condition, b.location, b.pic, id],
  );
  if (!rowCount) return res.status(404).json({ error: "Data tidak ditemukan" });
  res.json({ ok: true });
});

assetsRouter.use((err: any, _req: Request, res: Response, next: NextFunction) => {
  if (err instanceof z.ZodError) {
    return res.status(400).json({ error: `Isian tidak valid: ${err.issues.map((i) => i.path.join(".")).join(", ")}` });
  }
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: "Foto maksimal 5 file, masing-masing 5 MB" });
  }
  if (err?.code === "23503") return res.status(400).json({ error: "SKU tidak ditemukan" });
  if (err?.status === 400 || err?.status === 404 || err?.status === 409) {
    return res.status(err.status).json({ error: err.expose ? "File tidak ditemukan" : err.message });
  }
  next(err);
});
