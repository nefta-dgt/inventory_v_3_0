import { Router } from "express";
import type { Request, Response } from "express";
import type { PoolClient } from "pg";
import { z } from "zod";
import { pool } from "../../core/db.js";
import { PERM, can, requirePermission } from "../../core/permissions.js";

// Section purchase-request: mounted at /api/purchase-requests.
// Do not import from other sections; only core/ is shared.
export const purchaseRequestRouter = Router();

const DEPARTMENTS = ["inventory", "machining", "maintenance", "other"] as const;

const text = (label: string, max: number) =>
  z.string(`${label} is required`).trim().min(1, `${label} is required`).max(max, `${label} is too long`);
const optional = z.string().trim().max(2000, "Text is too long").optional();

const lineSchema = z.object({
  prd_id: z.uuid("Invalid item line").optional(),
  sku_id: z.string().trim().max(20, "Unknown SKU").optional(),
  item_description: text("Item name", 255),
  // numeric(14,3)
  qty: z.coerce.number("Qty must be a number").min(0.001, "Qty must be greater than 0").max(99_999_999_999, "Qty is too large"),
  unit: text("Unit", 20),
  remarks: optional,
  request_by: text("Request by", 150),
  requested_department: z.enum(DEPARTMENTS, "Invalid department"),
});

const bodySchema = z.object({
  date: z.iso.date("Invalid date"),
  purchase_purpose: optional,
  remarks: optional,
  lines: z.array(lineSchema).min(1, "At least one item is required"),
});
type Body = z.infer<typeof bodySchema>;

// Tanpa izin approve, user hanya melihat PR miliknya.
const ownerFilter = (req: Request) => (can(req.user!, PERM.purchaseRequest.approve) ? null : req.user!.userId);

async function findRequests(userId: string, owner: string | null, prId: string | null = null) {
  const { rows } = await pool.query(
    `select pr.pr_id, pr.pr_no, to_char(pr.date, 'YYYY-MM-DD') as date, pr.purchase_purpose, pr.remarks,
            u.username as created_by, pr.user_id = $1 as is_owner,
            coalesce((
              select json_agg(json_build_object(
                       'prd_id', d.prd_id, 'sku_id', d.sku_id, 'item_description', d.item_description,
                       'qty', d.qty, 'unit', d.unit, 'remarks', d.remarks,
                       'request_by', d.request_by, 'requested_department', d.requested_department,
                       'status', case d.decision when 'pending' then 'submitted' else d.decision end,
                       'reject_reason', d.reject_reason)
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
  if (rows.length !== ids.length) throw new Rejected(400, "Unknown SKU");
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

// Runs work in one transaction, then sends the resulting PR.
async function transact(req: Request, res: Response, status: number, work: (client: PoolClient) => Promise<string>) {
  const client = await pool.connect();
  let prId: string;
  try {
    await client.query("begin");
    prId = await work(client);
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

async function save(req: Request, res: Response, status: number, work: (client: PoolClient, body: Body) => Promise<string>) {
  const parsed = bodySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid data" });
  await transact(req, res, status, async (client) => {
    await checkSkus(client, parsed.data.lines);
    return work(client, parsed.data);
  });
}

// Records the admin decision for one item. Each item can be decided only once.
async function decide(req: Request, res: Response, decision: "forwarded" | "rejected", reason: string | null) {
  const id = z.uuid().safeParse(req.params.id);
  if (!id.success) return res.status(404).json({ error: "Item not found" });

  await transact(req, res, 200, async (client) => {
    // Lock the header first, same order as PATCH, so an edit and a decision cannot overlap.
    const { rows } = await client.query<{ pr_id: string }>(
      `select pr.pr_id
       from inventory.purchase_request pr
       join inventory.purchase_request_detail d on d.pr_id = pr.pr_id
       where d.prd_id = $1
       for update of pr`,
      [id.data],
    );
    if (!rows[0]) throw new Rejected(404, "Item not found");
    const updated = await client.query(
      `update inventory.purchase_request_detail
       set decision = $1, decided_by = $2, decided_at = now(), reject_reason = $3
       where prd_id = $4 and status = 'active' and decision = 'pending'`,
      [decision, req.user!.userId, reason, id.data],
    );
    if (!updated.rowCount) throw new Rejected(409, "This item has already been processed. Reload the page to see its latest status");
    return rows[0].pr_id;
  });
}

purchaseRequestRouter.get("/form-options", requirePermission(PERM.purchaseRequest.create), async (_req, res) => {
  const { rows } = await pool.query("select sku_id, sku_name, uom from inventory.sku where is_active order by sku_name");
  res.json({ skus: rows, departments: DEPARTMENTS });
});

purchaseRequestRouter.get("/mine", requirePermission(PERM.purchaseRequest.view), async (req, res) => {
  res.json(await findRequests(req.user!.userId, req.user!.userId));
});

purchaseRequestRouter.get("/", requirePermission(PERM.purchaseRequest.approve), async (req, res) => {
  res.json(await findRequests(req.user!.userId, null));
});

purchaseRequestRouter.get("/:id", requirePermission(PERM.purchaseRequest.view), async (req, res) => {
  const id = z.uuid().safeParse(req.params.id);
  const [found] = id.success ? await findRequests(req.user!.userId, ownerFilter(req), id.data) : [];
  if (!found) return res.status(404).json({ error: "Purchase request not found" });
  res.json(found);
});

purchaseRequestRouter.post("/", requirePermission(PERM.purchaseRequest.create), async (req, res) => {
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
purchaseRequestRouter.patch("/:id", requirePermission(PERM.purchaseRequest.edit), async (req, res) => {
  const id = z.uuid().safeParse(req.params.id);
  if (!id.success) return res.status(404).json({ error: "Purchase request not found" });

  await save(req, res, 200, async (client, body) => {
    const updated = await client.query(
      `update inventory.purchase_request
       set date = $1, purchase_purpose = $2, remarks = $3
       where pr_id = $4 and user_id = $5`,
      [...headerValues(body), id.data, req.user!.userId],
    );
    if (!updated.rowCount) throw new Rejected(404, "Purchase request not found");

    // The update above locks the header row, so no item can be decided while we save.
    const decided = await client.query(
      "select 1 from inventory.purchase_request_detail where pr_id = $1 and status = 'active' and decision <> 'pending' limit 1",
      [id.data],
    );
    if (decided.rowCount) throw new Rejected(409, "This request is already being processed and can no longer be edited");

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
      if (!result.rowCount) throw new Rejected(400, "Invalid item line");
    }
    return id.data;
  });
});

purchaseRequestRouter.post("/items/:id/forward", requirePermission(PERM.purchaseRequest.approve), async (req, res) => {
  await decide(req, res, "forwarded", null);
});

const rejectSchema = z.object({ reason: text("Rejection reason", 2000) });

purchaseRequestRouter.post("/items/:id/reject", requirePermission(PERM.purchaseRequest.approve), async (req, res) => {
  const parsed = rejectSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid data" });
  await decide(req, res, "rejected", parsed.data.reason);
});
