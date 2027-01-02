import { Router } from "express";
import { z } from "zod";
import { pool } from "../../core/db.js";
import { generateId } from "../../core/ids.js";
import { PERM, requirePermission } from "../../core/permissions.js";
import { contains, optionalText, pageOf, pageSchema, parse, Rejected, text, uuidParam } from "./shared.js";

// Vendors, owners, delivery addresses, and cost of accounting. Same rules for all four.

interface Master {
  path: string;
  table: string;
  id: string;
  name: string; // column to sort by
  fields: z.ZodObject; // keys are column names
  usedIn: [table: string, column: string][]; // used data can only be deactivated
  typedId?: z.ZodType<string>; // the user types the id of a new row
  newId?: () => Promise<string>; // without typedId and newId the database makes the id
}

const MASTERS: Master[] = [
  {
    path: "/vendors",
    table: "inventory.vendor",
    id: "vendor_id",
    name: "vendor_name",
    fields: z.object({
      vendor_name: text("Vendor name", 150),
      type: optionalText("Type", 20),
      contact_name: optionalText("Contact name", 100),
      phone: optionalText("Phone", 60),
      email: optionalText("Email", 150),
      address: optionalText("Address", 2000),
      remarks: optionalText("Remarks", 2000),
    }),
    usedIn: [["inventory.purchase_order", "vendor_id"], ["inventory.purchase_order_old", "vendor_id"], ["inventory.goods_received", "vendor_id"], ["inventory.goods_received_old", "vendor_id"]],
    newId: () => generateId(pool, "VEN", "inventory.vendor_id_seq"),
  },
  {
    path: "/owners",
    table: "inventory.owner",
    id: "owner_id",
    name: "name",
    fields: z.object({ name: text("Name", 150), npwp: text("NPWP", 30), phone: text("Phone", 60), address: text("Address", 2000) }),
    usedIn: [["inventory.purchase_order", "owner_id"]],
  },
  {
    path: "/ship-tos",
    table: "inventory.ship_to",
    id: "ship_to_id",
    name: "address_name",
    fields: z.object({ address_name: text("Address name", 150), type: z.enum(["workshop", "other"], "Invalid type"), address: text("Address", 2000) }),
    usedIn: [["inventory.purchase_order", "ship_to_id"]],
  },
  {
    path: "/cost-of-accounting",
    table: "finance.cost_of_accounting",
    id: "coa_id",
    name: "name",
    fields: z.object({
      name: text("Name", 150),
      category_1: text("Category 1", 150),
      category_2: text("Category 2", 150),
      category_3: text("Category 3", 150),
      remarks: optionalText("Remarks", 2000),
    }),
    usedIn: [["inventory.purchase_order_detail", "coa_id"], ["inventory.purchase_order_other_fee", "coa_id"]],
    typedId: text("COA ID", 20),
  },
];

const NOT_FOUND = "Data not found";
const listSchema = pageSchema.extend({ status: z.enum(["active", "inactive", ""], "Invalid status").default("") });
const errorCode = (err: unknown) => (err as { code?: string }).code;

export const mastersRouter = Router();

for (const m of MASTERS) {
  const columns = Object.keys(m.fields.shape);
  const used = m.usedIn.map(([table, column]) => `exists (select 1 from ${table} where ${column} = m.${m.id})`).join(" or ");
  const select = `select m.${m.id}, ${columns.map((c) => `m.${c}`).join(", ")}, m.is_active, (${used}) as used from ${m.table} m`;
  const idOf = (value: unknown) => (m.newId || m.typedId ? String(value) : uuidParam(value, NOT_FOUND));
  const one = async (id: string) => (await pageOf(`${select} where m.${m.id} = $1`, [id], m.id, 1)).rows[0];
  const allowed = requirePermission(PERM.purchasingMaster.manage);

  mastersRouter.get(m.path, allowed, async (req, res) => {
    const { q, page, status } = parse(listSchema, req.query);
    const where = [contains("$1", `m.${m.id}::text`, ...columns.map((c) => `m.${c}`))];
    if (status) where.push(status === "active" ? "m.is_active" : "not m.is_active");
    res.json(await pageOf(`${select} where ${where.join(" and ")}`, [q], `lower(${m.name}), ${m.id}`, page));
  });

  mastersRouter.post(m.path, allowed, async (req, res) => {
    const values: Record<string, unknown> = parse(m.fields, req.body);
    if (m.typedId) values[m.id] = parse(z.object({ [m.id]: m.typedId }), req.body)[m.id];
    if (m.newId) values[m.id] = await m.newId();
    const keys = Object.keys(values);
    try {
      const { rows } = await pool.query(
        `insert into ${m.table} (${keys.join(", ")}) values (${keys.map((_, i) => `$${i + 1}`).join(", ")}) returning ${m.id} as id`,
        Object.values(values),
      );
      res.status(201).json(await one(rows[0].id));
    } catch (err) {
      if (errorCode(err) === "23505") throw new Rejected(409, `${values[m.id]} already exists`);
      throw err;
    }
  });

  // Only the fields that are sent are changed.
  const patchSchema = m.fields.partial().extend({ is_active: z.boolean("Invalid status").optional() });
  mastersRouter.patch(`${m.path}/:id`, allowed, async (req, res) => {
    const id = idOf(req.params.id);
    const changes = Object.entries(parse(patchSchema, req.body)).filter(([key]) => key in (req.body ?? {}));
    if (!changes.length) throw new Rejected(400, "Nothing to change");
    const { rowCount } = await pool.query(
      `update ${m.table} set ${changes.map(([key], i) => `${key} = $${i + 2}`).join(", ")} where ${m.id} = $1`,
      [id, ...changes.map(([, value]) => value)],
    );
    if (!rowCount) throw new Rejected(404, NOT_FOUND);
    res.json(await one(id));
  });

  // The foreign keys in the database refuse to delete data that is in use.
  mastersRouter.delete(`${m.path}/:id`, allowed, async (req, res) => {
    try {
      const { rowCount } = await pool.query(`delete from ${m.table} where ${m.id} = $1`, [idOf(req.params.id)]);
      if (!rowCount) throw new Rejected(404, NOT_FOUND);
    } catch (err) {
      if (errorCode(err) === "23503") throw new Rejected(409, "This data is already in use. Deactivate it instead");
      throw err;
    }
    res.json({ ok: true });
  });
}
