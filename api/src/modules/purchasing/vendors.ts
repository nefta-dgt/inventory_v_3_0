import { Router } from "express";
import { pool } from "../../core/db.js";
import { PERM, requirePermission } from "../../core/permissions.js";

export const vendorsRouter = Router();

vendorsRouter.get("/vendors", requirePermission(PERM.masterData.view), async (req, res, next) => {
  try {
    const search = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const { rows } = await pool.query(
      search
        ? `select vendor_id, vendor_name, contact_name, email, phone, address, type, is_active
           from inventory.vendor
           where vendor_name ilike $1 or vendor_id ilike $1 or contact_name ilike $1
           order by vendor_name
           limit 200`
        : `select vendor_id, vendor_name, contact_name, email, phone, address, type, is_active
           from inventory.vendor
           order by vendor_name
           limit 200`,
      search ? [`%${search}%`] : [],
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});
