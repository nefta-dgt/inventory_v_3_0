import { Router } from "express";
import { z } from "zod";
import { pool } from "../../core/db.js";
import { generateId } from "../../core/ids.js";
import { PERM, can, effectivePermissions } from "../../core/permissions.js";

export const notificationsRouter = Router();

// Dummy/demo: notifikasi ditujukan ke siapa pun yang punya kunci izin tertentu,
// bukan ke user_id spesifik. Peran sebenarnya menyusul setelah modul Purchase
// Request & assignment per-user diputuskan.

notificationsRouter.get("/notifications", async (req, res, next) => {
  try {
    const user = req.user!;
    const perms = effectivePermissions(user);
    const hasAll = perms.includes("*");

    const { rows } = await pool.query<{
      notification_id: string;
      recipient_permission: string;
      title: string;
      message: string;
      related_po_id: string | null;
      is_read: boolean;
      created_at: string;
    }>(
      hasAll
        ? `select * from inventory.notification order by created_at desc limit 30`
        : `select * from inventory.notification where recipient_permission = any($1) order by created_at desc limit 30`,
      hasAll ? [] : [perms],
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post("/notifications/:id/read", async (req, res, next) => {
  try {
    await pool.query("update inventory.notification set is_read = true where notification_id = $1", [
      String(req.params.id),
    ]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post("/notifications/read-all", async (req, res, next) => {
  try {
    const user = req.user!;
    const perms = effectivePermissions(user);
    const hasAll = perms.includes("*");
    await pool.query(
      hasAll
        ? "update inventory.notification set is_read = true where is_read = false"
        : "update inventory.notification set is_read = true where is_read = false and recipient_permission = any($1)",
      hasAll ? [] : [perms],
    );
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// --- PR disetujui -> beri tahu pemegang izin PO ------------------------------
// "simulate-pr" karena modul Purchase Request belum tersambung ke API (data
// masih contoh di web, lihat web/src/pages/purchase-request/data.ts). Begitu
// PR sungguhan tersambung ke database, endpoint ini tinggal dipanggil dari
// alur approve PR yang sebenarnya dengan pr_number/requested_by asli, seperti
// yang sudah dilakukan PurchaseRequestPage.tsx sekarang.

const simulateSchema = z.object({
  po_id: z.string().optional(),
  pr_number: z.string().optional(),
  requested_by: z.string().optional(),
});

notificationsRouter.post("/notifications/simulate-pr", async (req, res, next) => {
  const user = req.user!;
  if (!can(user, PERM.purchaseRequest.create) && !can(user, PERM.purchaseOrder.view)) {
    return res.status(403).json({ error: "Tidak punya izin" });
  }
  const parsed = simulateSchema.safeParse(req.body ?? {});
  if (!parsed.success) return res.status(400).json({ error: "Data tidak valid" });

  try {
    const notification_id = await generateId(pool, "NOTIF", "inventory.notification_id_seq");
    const prNumber = parsed.data.pr_number || `PR-${String(Math.floor(Math.random() * 900) + 100)}`;
    const requestedBy = parsed.data.requested_by || user.name;
    await pool.query(
      `insert into inventory.notification (notification_id, recipient_permission, title, message, related_po_id)
       values ($1,$2,$3,$4,$5)`,
      [
        notification_id,
        PERM.purchaseOrder.view,
        "Purchase Request baru menunggu PO",
        `${prNumber} dari ${requestedBy} telah disetujui dan menunggu dibuatkan Purchase Order.`,
        parsed.data.po_id || null,
      ],
    );
    res.status(201).json({ ok: true });
  } catch (err) {
    next(err);
  }
});
