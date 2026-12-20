import { Router } from "express";
import type { Request, Response } from "express";
import type { PoolClient } from "pg";
import { z } from "zod";
import { pool } from "../../core/db.js";
import { PERM, can, requirePermission } from "../../core/permissions.js";

export const purchaseRequestsRouter = Router();

const DEPARTMENTS = ["inventory", "machining", "maintenance", "other"] as const;

const text = (label: string, max: number) =>
  z.string(`${label} wajib diisi`).trim().min(1, `${label} wajib diisi`).max(max, `${label} terlalu panjang`);
const optional = z.string().trim().max(2000, "Teks terlalu panjang").optional();

const lineSchema = z.object({
  prd_id: z.uuid("Baris barang tidak valid").optional(),
  sku_id: z.string().trim().max(20, "SKU tidak dikenal").optional(),
  item_description: text("Nama barang", 255),
  // numeric(14,3)
  qty: z.coerce.number("Qty harus angka").min(0.001, "Qty harus lebih dari 0").max(99_999_999_999, "Qty terlalu besar"),
  unit: text("Satuan", 20),
  remarks: optional,
  request_by: text("Request by", 150),
  requested_department: z.enum(DEPARTMENTS, "Departemen tidak valid"),
});

const bodySchema = z.object({
  date: z.iso.date("Tanggal tidak valid"),
  purchase_purpose: optional,
  remarks: optional,
  lines: z.array(lineSchema).min(1, "Minimal satu barang"),
});
type Body = z.infer<typeof bodySchema>;

// Tanpa izin approve, user hanya melihat PR miliknya.
const ownerFilter = (req: Request) => (can(req.user!, PERM.purchaseRequest.approve) ? null : req.user!.userId);

async function findRequests(userId: string, owner: string | null, prId: string | null = null) {
  const { rows } = await pool.query(
    `select pr.pr_id, pr.pr_no, to_char(pr.date, 'YYYY-MM-DD') as date, pr.purchase_purpose, pr.remarks, pr.status,
            u.username as created_by, pr.user_id = $1 as is_owner,
            coalesce((
              select json_agg(json_build_object(
                       'prd_id', d.prd_id, 'sku_id', d.sku_id, 'item_description', d.item_description,
                       'qty', d.qty, 'unit', d.unit, 'remarks', d.remarks,
                       'request_by', d.request_by, 'requested_department', d.requested_department)
                     order by d.item_description, d.prd_id)
              from inventory.purchase_request_detail d
              where d.pr_id = pr.pr_id and d.status = 'active'
            ), '[]') as lines
     from inventory.purchase_request pr
     join hr.users u on u.user_id = pr.user_id
     where ($2::uuid is null or pr.user_id = $2) and ($3::uuid is null or pr.pr_id = $3)
     order by pr.created_at desc`,
    [userId, owner, prId],
  );
  return rows;
}

// Kesalahan yang pesannya boleh dikirim ke klien.
class Rejected extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function checkSkus(client: PoolClient, lines: Body["lines"]) {
  const ids = [...new Set(lines.flatMap((l) => (l.sku_id ? [l.sku_id] : [])))];
  if (!ids.length) return;
  const { rows } = await client.query("select sku_id from inventory.sku where sku_id = any($1)", [ids]);
  if (rows.length !== ids.length) throw new Rejected(400, "SKU tidak dikenal");
}

const lineValues = (l: Body["lines"][number]) => [
  l.sku_id || null,
  l.item_description,
  l.qty,
  l.unit,
  l.remarks || null,
  l.request_by,
  l.requested_department,
];

async function insertLine(client: PoolClient, prId: string, line: Body["lines"][number]) {
  await client.query(
    `insert into inventory.purchase_request_detail (pr_id, sku_id, item_description, qty, unit, remarks, request_by, requested_department)
     values ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [prId, ...lineValues(line)],
  );
}

const headerValues = (b: Body) => [b.date, b.purchase_purpose || null, b.remarks || null];

// Validasi body, jalankan dalam satu transaksi, lalu kirim PR hasilnya.
async function save(req: Request, res: Response, status: number, work: (client: PoolClient, body: Body) => Promise<string>) {
  const parsed = bodySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Data tidak valid" });

  const client = await pool.connect();
  let prId: string;
  try {
    await client.query("begin");
    await checkSkus(client, parsed.data.lines);
    prId = await work(client, parsed.data);
    await client.query("commit");
  } catch (err) {
    await client.query("rollback");
    if (err instanceof Rejected) return res.status(err.status).json({ error: err.message });
    throw err;
  } finally {
    client.release();
  }
  const [saved] = await findRequests(req.user!.userId, null, prId);
  res.status(status).json(saved);
}

purchaseRequestsRouter.get("/purchase-requests/form-options", requirePermission(PERM.purchaseRequest.create), async (_req, res) => {
  const { rows } = await pool.query("select sku_id, sku_name, uom from inventory.sku where is_active order by sku_name");
  res.json({ skus: rows, departments: DEPARTMENTS });
});

purchaseRequestsRouter.get("/purchase-requests", requirePermission(PERM.purchaseRequest.view), async (req, res) => {
  res.json(await findRequests(req.user!.userId, ownerFilter(req)));
});

purchaseRequestsRouter.get("/purchase-requests/:id", requirePermission(PERM.purchaseRequest.view), async (req, res) => {
  const id = z.uuid().safeParse(req.params.id);
  const [found] = id.success ? await findRequests(req.user!.userId, ownerFilter(req), id.data) : [];
  if (!found) return res.status(404).json({ error: "Purchase request tidak ditemukan" });
  res.json(found);
});

purchaseRequestsRouter.post("/purchase-requests", requirePermission(PERM.purchaseRequest.create), async (req, res) => {
  await save(req, res, 201, async (client, body) => {
    const { rows } = await client.query<{ pr_id: string }>(
      `insert into inventory.purchase_request (date, purchase_purpose, remarks, user_id)
       values ($1,$2,$3,$4) returning pr_id`,
      [...headerValues(body), req.user!.userId],
    );
    for (const line of body.lines) await insertLine(client, rows[0].pr_id, line);
    return rows[0].pr_id;
  });
});

// Hanya pembuat yang boleh mengubah. Barang yang dihapus ditandai cancelled, tidak dihapus.
purchaseRequestsRouter.patch("/purchase-requests/:id", requirePermission(PERM.purchaseRequest.edit), async (req, res) => {
  const id = z.uuid().safeParse(req.params.id);
  if (!id.success) return res.status(404).json({ error: "Purchase request tidak ditemukan" });

  await save(req, res, 200, async (client, body) => {
    const updated = await client.query(
      `update inventory.purchase_request
       set date = $1, purchase_purpose = $2, remarks = $3
       where pr_id = $4 and user_id = $5`,
      [...headerValues(body), id.data, req.user!.userId],
    );
    if (!updated.rowCount) throw new Rejected(404, "Purchase request tidak ditemukan");

    const kept = body.lines.flatMap((l) => (l.prd_id ? [l.prd_id] : []));
    await client.query(
      "update inventory.purchase_request_detail set status = 'cancelled' where pr_id = $1 and status = 'active' and prd_id <> all($2::uuid[])",
      [id.data, kept],
    );
    for (const line of body.lines) {
      if (!line.prd_id) {
        await insertLine(client, id.data, line);
        continue;
      }
      const result = await client.query(
        `update inventory.purchase_request_detail
         set sku_id = $1, item_description = $2, qty = $3, unit = $4, remarks = $5, request_by = $6, requested_department = $7
         where prd_id = $8 and pr_id = $9 and status = 'active'`,
        [...lineValues(line), line.prd_id, id.data],
      );
      if (!result.rowCount) throw new Rejected(400, "Baris barang tidak valid");
    }
    return id.data;
  });
});
