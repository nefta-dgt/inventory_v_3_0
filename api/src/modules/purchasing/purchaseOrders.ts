import { Router } from "express";
import { z } from "zod";
import { pool } from "../../core/db.js";
import { generateId } from "../../core/ids.js";
import { PERM, requirePermission } from "../../core/permissions.js";

export const purchaseOrdersRouter = Router();

// --- Opsi untuk form (vendor, pegawai, gudang, SKU) ---------------------

purchaseOrdersRouter.get(
  "/purchase-orders/form-options",
  requirePermission(PERM.purchaseOrder.create),
  async (_req, res, next) => {
    try {
      const [vendors, employees, warehouses, skus] = await Promise.all([
        pool.query(
          "select vendor_id, vendor_name from inventory.vendor where is_active order by vendor_name",
        ),
        pool.query(
          "select employee_id, full_name from hr.employee where is_active order by full_name",
        ),
        pool.query(
          "select warehouse_id, warehouse_name from inventory.warehouse where is_active order by warehouse_name",
        ),
        pool.query(
          "select sku_id, sku_name, uom, category_code from inventory.sku where is_active order by sku_name",
        ),
      ]);
      res.json({
        vendors: vendors.rows,
        employees: employees.rows,
        warehouses: warehouses.rows,
        skus: skus.rows,
      });
    } catch (err) {
      next(err);
    }
  },
);

// --- Daftar PO ------------------------------------------------------------

purchaseOrdersRouter.get(
  "/purchase-orders",
  requirePermission(PERM.purchaseOrder.view),
  async (_req, res, next) => {
    try {
      const { rows } = await pool.query(
        `select po.po_id, po.order_date, po.currency, po.ex_rate, po.company,
                po.payment_method, po.purchase_type, po.ship_to, po.remarks,
                v.vendor_name, e.full_name as employee_name, w.warehouse_name as destination_name,
                coalesce(sum(pod.qty * pod.unit_price), 0) as total
         from inventory.purchase_order po
         join inventory.vendor v on v.vendor_id = po.vendor_id
         left join hr.employee e on e.employee_id = po.employee_id
         left join inventory.warehouse w on w.warehouse_id = po.destination
         left join inventory.purchase_order_detail pod on pod.po_id = po.po_id
         group by po.po_id, po.order_date, po.currency, po.ex_rate, po.company,
                  po.payment_method, po.purchase_type, po.ship_to, po.remarks,
                  v.vendor_name, e.full_name, w.warehouse_name
         order by po.order_date desc`,
      );
      res.json(rows);
    } catch (err) {
      next(err);
    }
  },
);

// --- Detail PO --------------------------------------------------------------

async function getPurchaseOrder(po_id: string) {
  const header = await pool.query(
    `select po.po_id, po.order_date, po.employee_id, po.vendor_id, po.ship_to,
            po.currency, po.ex_rate, po.remarks,
            po.company, po.header_info, po.purchase_type, po.destination, po.payment_method,
            po.note_ppn, po.payment_terms, po.note_warranty, po.note_installation,
            v.vendor_name, e.full_name as employee_name, w.warehouse_name as destination_name
     from inventory.purchase_order po
     join inventory.vendor v on v.vendor_id = po.vendor_id
     left join hr.employee e on e.employee_id = po.employee_id
     left join inventory.warehouse w on w.warehouse_id = po.destination
     where po.po_id = $1`,
    [po_id],
  );
  if (header.rows.length === 0) return null;

  const lines = await pool.query(
    `select pod.pod_id, pod.sku_id, s.sku_name, s.uom, pod.qty, pod.unit_price, pod.remarks,
            pod.item_date, pod.category, pod.item_name, pod.list_price, pod.tax_type
     from inventory.purchase_order_detail pod
     join inventory.sku s on s.sku_id = pod.sku_id
     where pod.po_id = $1
     order by pod.pod_id`,
    [po_id],
  );

  const fees = await pool.query(
    `select fee_id, category, nominal, inc_cogs
     from inventory.purchase_order_other_fee
     where po_id = $1
     order by fee_id`,
    [po_id],
  );

  return { ...header.rows[0], lines: lines.rows, other_fees: fees.rows };
}

purchaseOrdersRouter.get(
  "/purchase-orders/:po_id",
  requirePermission(PERM.purchaseOrder.view),
  async (req, res, next) => {
    try {
      const po = await getPurchaseOrder(String(req.params.po_id));
      if (!po) return res.status(404).json({ error: "Purchase order tidak ditemukan" });
      res.json(po);
    } catch (err) {
      next(err);
    }
  },
);

// --- Buat PO baru -------------------------------------------------------

const lineSchema = z.object({
  sku_id: z.string().min(1),
  qty: z.coerce.number().positive(),
  unit_price: z.coerce.number().nonnegative(),
  remarks: z.string().trim().optional(),
  item_date: z.string().optional(),
  category: z.string().trim().optional(),
  item_name: z.string().trim().optional(),
  list_price: z.coerce.number().nonnegative().optional(),
  tax_type: z.string().trim().optional(),
});

const feeSchema = z.object({
  category: z.string().min(1),
  nominal: z.coerce.number().nonnegative().default(0),
  inc_cogs: z.boolean().default(false),
});

const createPoSchema = z.object({
  employee_id: z.string().uuid().optional().nullable(),
  vendor_id: z.string().min(1),
  ship_to: z.string().trim().optional(),
  currency: z.string().trim().length(3).default("USD"),
  ex_rate: z.coerce.number().positive().default(1),
  remarks: z.string().trim().optional(),
  order_date: z.string().optional(),
  company: z.string().trim().optional(),
  header_info: z.string().trim().optional(),
  purchase_type: z.enum(["Goods", "Service", "Asset"]).optional(),
  destination: z.string().trim().optional(),
  payment_method: z.enum(["Cash", "Bank Transfer", "Credit Term", "Company Card"]).optional(),
  note_ppn: z.string().trim().optional(),
  payment_terms: z.string().trim().optional(),
  note_warranty: z.string().trim().optional(),
  note_installation: z.string().trim().optional(),
  lines: z.array(lineSchema).min(1),
  other_fees: z.array(feeSchema).default([]),
});

purchaseOrdersRouter.post(
  "/purchase-orders",
  requirePermission(PERM.purchaseOrder.create),
  async (req, res, next) => {
    const parsed = createPoSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Data tidak valid" });
    }
    const body = parsed.data;

    const client = await pool.connect();
    try {
      await client.query("begin");

      const po_id = await generateId(client, "PO", "inventory.po_id_seq");
      await client.query(
        `insert into inventory.purchase_order
           (po_id, employee_id, vendor_id, ship_to, currency, ex_rate, remarks,
            company, header_info, purchase_type, destination, payment_method, order_date,
            note_ppn, payment_terms, note_warranty, note_installation)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12, coalesce($13::timestamptz, now()), $14,$15,$16,$17)`,
        [
          po_id,
          body.employee_id ?? null,
          body.vendor_id,
          body.ship_to || null,
          body.currency,
          body.ex_rate,
          body.remarks || null,
          body.company || null,
          body.header_info || null,
          body.purchase_type || null,
          body.destination || null,
          body.payment_method || null,
          body.order_date || null,
          body.note_ppn || null,
          body.payment_terms || null,
          body.note_warranty || null,
          body.note_installation || null,
        ],
      );

      for (const line of body.lines) {
        const pod_id = await generateId(client, "POD", "inventory.pod_id_seq");
        await client.query(
          `insert into inventory.purchase_order_detail
             (pod_id, po_id, sku_id, qty, unit_price, remarks, item_date, category, item_name, list_price, tax_type)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
          [
            pod_id,
            po_id,
            line.sku_id,
            line.qty,
            line.unit_price,
            line.remarks || null,
            line.item_date || null,
            line.category || null,
            line.item_name || null,
            line.list_price ?? null,
            line.tax_type || null,
          ],
        );
      }

      for (const fee of body.other_fees) {
        const fee_id = await generateId(client, "FEE", "inventory.other_fee_id_seq");
        await client.query(
          `insert into inventory.purchase_order_other_fee (fee_id, po_id, category, nominal, inc_cogs)
           values ($1,$2,$3,$4,$5)`,
          [fee_id, po_id, fee.category, fee.nominal, fee.inc_cogs],
        );
      }

      await client.query("commit");
      res.status(201).json(await getPurchaseOrder(po_id));
    } catch (err) {
      await client.query("rollback");
      next(err);
    } finally {
      client.release();
    }
  },
);
