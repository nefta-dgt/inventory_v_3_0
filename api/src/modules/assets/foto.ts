import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { unlink } from "node:fs/promises";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import multer from "multer";
import { pool } from "../../core/db.js";

// Foto aset disimpan di api/uploads (tidak ikut Git), diakses lewat /api/assets/uploads/<file>.
export const UPLOAD_DIR = fileURLToPath(new URL("../../../uploads/", import.meta.url));
mkdirSync(UPLOAD_DIR, { recursive: true });

const EXT: Record<string, string> = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };

export const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (_req, file, cb) => cb(null, randomUUID() + EXT[file.mimetype]),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 5 },
  fileFilter: (_req, file, cb) => {
    if (EXT[file.mimetype]) cb(null, true);
    else cb(Object.assign(new Error("Photo must be JPG, PNG, or WEBP"), { status: 400 }));
  },
});

export const fotoUrl = (file: Express.Multer.File) => `/api/assets/uploads/${file.filename}`;

export const removeFile = (url: string) => unlink(join(UPLOAD_DIR, basename(url))).catch(() => {});

// Satu file bisa dipakai SKU dan stock opname sekaligus; hapus hanya kalau tidak dipakai lagi.
export async function removeIfUnused(url: string) {
  const { rows } = await pool.query<{ used: boolean }>(
    `select exists (select 1 from assets.sku_assets where foto = $1)
         or exists (select 1 from assets.stock_opname_assets where $1 = any(foto))
         or exists (select 1 from assets.movement_assets where $1 = any(foto)) as used`,
    [url],
  );
  if (!rows[0].used) await removeFile(url);
}
