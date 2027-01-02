import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { PERM, requirePermission } from "../../core/permissions.js";
import { activeVendors, listWaiting } from "./items.js";
import { checkPhotos, PHOTO_DIR, readPhotos } from "./photos.js";
import { addPhotos, createReceipt, findReceipt, listReceipts, photoFile, voidReceipt } from "./receipts.js";
import { parse, Rejected } from "./shared.js";

// Section goods-received: mounted at /api/goods-received.
// Do not import from other sections; only core/ is shared.
export const goodsReceivedRouter = Router();

const MAX_ITEMS = 100; // per GRC
const { view, create, void: voidKey } = PERM.goodsReceived;

// Empty text is saved as null.
const optionalText = (label: string, max: number) =>
  z.string(`${label} must be text`).trim().max(max, `${label} is too long`).nullish().transform((v) => v || null);
// numeric(14,3)
const quantity = (label: string) =>
  z
    .number(`${label} must be a number`)
    .max(99_999_999_999, `${label} is too large`)
    .refine((n) => Number(n.toFixed(3)) === n, `${label} can have at most 3 decimals`);
// The date in Jakarta (WIB), wherever the server runs.
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

const page = z.coerce.number("Invalid page").int("Invalid page").min(1, "Invalid page").max(1_000_000, "Invalid page").default(1);
const q = z.string("Invalid search text").trim().max(200, "Search text is too long").default("");
const day = z.union([z.literal(""), z.iso.date()], "Invalid date").default("");
const ids = z.string("Invalid item").transform((s) => s.split(",").filter(Boolean)).pipe(z.array(z.uuid("Invalid item")).max(MAX_ITEMS, "Too many items"));

const waitingSchema = z.object({ q, page, selected: ids.default([]) }); // selected: items already in the form, separated by commas
const listSchema = z.object({ q, page, status: z.enum(["", "active", "voided"], "Invalid status").default(""), from: day, to: day });
const voidSchema = z.object({ reason: z.string("Reason is required").trim().min(1, "Reason is required").max(2000, "Reason is too long") });
const receiptSchema = z.object({
  vendor_id: z.string("Unknown vendor").trim().max(20, "Unknown vendor").nullish().transform((v) => v || null),
  received_date: z.iso
    .date("Date received is not a valid date")
    .refine((d) => d >= "2000-01-01", "Date received is not a valid date")
    .refine((d) => d <= today(), "The date received cannot be in the future"),
  delivery_note_no: optionalText("Delivery note no.", 100),
  remarks: optionalText("Remarks", 2000),
  items: z
    .array(
      z.object({
        prd_id: z.uuid("Invalid item").toLowerCase(),
        decided_at: z.iso.datetime({ offset: true, error: "Invalid item" }),
        received_before: quantity("Received quantity").min(0, "Invalid item"),
        qty: quantity("Quantity").positive("Quantity must be greater than 0"),
        remarks: optionalText("Item remarks", 2000),
      }),
      "At least one item is required",
    )
    .min(1, "At least one item is required")
    .max(MAX_ITEMS, `A GRC can have at most ${MAX_ITEMS} items`)
    .refine((items) => new Set(items.map((i) => i.prd_id)).size === items.length, "An item can only be added once"),
});

goodsReceivedRouter.get("/items", requirePermission(view), async (req, res) => {
  const f = parse(waitingSchema, req.query);
  res.json(await listWaiting(f.q, f.page, f.selected));
});

goodsReceivedRouter.get("/vendors", requirePermission(create), async (_req, res) => {
  res.json(await activeVendors());
});

goodsReceivedRouter.get("/", requirePermission(view), async (req, res) => {
  res.json(await listReceipts(parse(listSchema, req.query)));
});

goodsReceivedRouter.get("/photos/:photo_id", requirePermission(view), async (req, res, next) => {
  const id = z.uuid().safeParse(req.params.photo_id);
  if (!id.success) throw new Rejected(404, "Photo not found");
  const headers = { "X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=3600" };
  res.sendFile(await photoFile(id.data), { root: PHOTO_DIR, headers, cacheControl: false }, (err) => {
    if (!err || res.headersSent) return; // sent, or the browser stopped loading it
    console.error("Delivery note photo could not be read:", err);
    next(new Rejected(404, "Photo not found"));
  });
});

goodsReceivedRouter.get("/:gr_id", requirePermission(view), async (req, res) => {
  res.json(await findReceipt(String(req.params.gr_id)));
});

// The data field holds the JSON, so the record and its photos are saved together or not at all.
function dataField(req: Request): unknown {
  try {
    return JSON.parse(req.body?.data);
  } catch {
    throw new Rejected(400, "Invalid data");
  }
}

goodsReceivedRouter.post("/", requirePermission(create), readPhotos, async (req, res) => {
  const receipt = parse(receiptSchema, dataField(req));
  const grId = await createReceipt(req.user!.userId, receipt, checkPhotos(req));
  res.status(201).json(await findReceipt(grId));
});

goodsReceivedRouter.post("/:gr_id/photos", requirePermission(create), readPhotos, async (req, res) => {
  const grId = String(req.params.gr_id);
  const photos = checkPhotos(req);
  if (!photos.length) throw new Rejected(400, "Choose at least one photo");
  await addPhotos(req.user!.userId, grId, photos);
  res.json(await findReceipt(grId));
});

goodsReceivedRouter.post("/:gr_id/void", requirePermission(voidKey), async (req, res) => {
  const grId = String(req.params.gr_id);
  await voidReceipt(req.user!.userId, grId, parse(voidSchema, req.body).reason);
  res.json(await findReceipt(grId));
});

goodsReceivedRouter.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (!(err instanceof Rejected)) return next(err);
  res.status(err.status).json({ error: err.message });
});
