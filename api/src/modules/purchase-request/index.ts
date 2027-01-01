import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { PERM, can, requirePermission } from "../../core/permissions.js";
import {
  addItem,
  cancelItem,
  closeItem,
  createRequest,
  decideItems,
  DEPARTMENTS,
  editItem,
  findRequest,
  formOptions,
  listRequests,
  listSchema,
  MAX_ITEMS,
  Rejected,
  requesterNames,
  returnItem,
  setPurpose,
} from "./store.js";

// Section purchase-request: mounted at /api/purchase-requests.
// Do not import from other sections; only core/ is shared.
export const purchaseRequestRouter = Router();

const text = (label: string, max: number) =>
  z.string(`${label} is required`).trim().min(1, `${label} is required`).max(max, `${label} is too long`);

const itemSchema = z.object({
  sku_id: z.string("Unknown SKU").trim().max(20, "Unknown SKU").nullish().transform((sku) => sku || null),
  item_name: text("Item name", 255),
  // numeric(14,3)
  qty: z
    .number("Qty must be a number")
    .positive("Qty must be greater than 0")
    .max(99_999_999_999, "Qty is too large")
    .refine((n) => Number(n.toFixed(3)) === n, "Qty can have at most 3 decimals"),
  unit: text("Unit", 20),
  pic: text("PIC", 150),
  department: z.enum(DEPARTMENTS, "Invalid department"),
  object: text("Object", 255),
});

const purposeSchema = z.object({ purchase_purpose: text("Purchase purpose", 2000) });
const requestSchema = purposeSchema.extend({
  items: z.array(itemSchema, "At least one item is required").min(1, "At least one item is required").max(MAX_ITEMS, `A request can have at most ${MAX_ITEMS} items`),
});

const selection = z.object({
  prd_ids: z.array(z.uuid("Invalid item"), "Select at least one item").min(1, "Select at least one item").max(MAX_ITEMS, "Too many items"),
  version: z.string("Version is required").regex(/^\d{1,19}$/, "Invalid version"),
});
const acceptSchema = selection.extend({ purchase_by: text("Purchase By", 150) });
const declineSchema = selection.extend({ reason: text("Reason", 2000) });
const closeSchema = z.object({ reason: text("Closing reason", 2000) });

function parse<T extends z.ZodType>(schema: T, data: unknown): z.infer<T> {
  const parsed = schema.safeParse(data ?? {});
  if (!parsed.success) throw new Rejected(400, parsed.error.issues[0]?.message ?? "Invalid data");
  return parsed.data;
}

purchaseRequestRouter.get("/form-options", requirePermission(PERM.purchaseRequest.view), async (_req, res) => {
  res.json(await formOptions());
});

purchaseRequestRouter.get("/mine", requirePermission(PERM.purchaseRequest.view), async (req, res) => {
  const { userId } = req.user!;
  res.json(await listRequests(userId, userId, parse(listSchema, req.query)));
});

purchaseRequestRouter.get("/", requirePermission(PERM.purchaseRequest.viewAll), async (req, res) => {
  const filter = parse(listSchema, req.query);
  const [list, requesters] = await Promise.all([listRequests(req.user!.userId, null, filter), requesterNames()]);
  res.json({ ...list, requesters });
});

// Without view_all, only own requests. Someone else's request looks the same as one that does not exist.
purchaseRequestRouter.get("/:pr_id", async (req, res) => {
  const user = req.user!;
  const all = can(user, PERM.purchaseRequest.viewAll);
  if (!all && !can(user, PERM.purchaseRequest.view)) return res.status(403).json({ error: "Permission denied" });
  const id = z.uuid().safeParse(req.params.pr_id);
  const found = id.success ? await findRequest(user.userId, all ? null : user.userId, id.data) : undefined;
  if (!found) return res.status(404).json({ error: "Purchase request not found" });
  res.json(found);
});

purchaseRequestRouter.post("/", requirePermission(PERM.purchaseRequest.create), async (req, res) => {
  const { userId } = req.user!;
  const body = parse(requestSchema, req.body);
  const prId = await createRequest(userId, body.purchase_purpose, body.items);
  await sendRequest(req, res, prId, 201);
});

// An id that is not a UUID cannot exist.
function idParam(value: unknown, missing: string): string {
  const id = z.uuid().safeParse(value);
  if (!id.success) throw new Rejected(404, missing);
  return id.data;
}
const requestId = (req: Request) => idParam(req.params.pr_id, "Purchase request not found");
const itemId = (req: Request) => idParam(req.params.prd_id, "Item not found");

// Every action answers with the whole updated request.
const sendRequest = async (req: Request, res: Response, prId: string, status = 200) =>
  res.status(status).json(await findRequest(req.user!.userId, null, prId));

// Requester: own requests only, checked in the store.
purchaseRequestRouter.patch("/:pr_id", requirePermission(PERM.purchaseRequest.edit), async (req, res) => {
  const prId = requestId(req);
  const { purchase_purpose } = parse(purposeSchema, req.body);
  await sendRequest(req, res, await setPurpose(req.user!.userId, prId, purchase_purpose));
});

purchaseRequestRouter.post("/:pr_id/items", requirePermission(PERM.purchaseRequest.edit), async (req, res) => {
  const prId = requestId(req);
  await sendRequest(req, res, await addItem(req.user!.userId, prId, parse(itemSchema, req.body)), 201);
});

purchaseRequestRouter.patch("/items/:prd_id", requirePermission(PERM.purchaseRequest.edit), async (req, res) => {
  const prdId = itemId(req);
  await sendRequest(req, res, await editItem(req.user!.userId, prdId, parse(itemSchema, req.body)));
});

purchaseRequestRouter.post("/items/:prd_id/cancel", requirePermission(PERM.purchaseRequest.edit), async (req, res) => {
  await sendRequest(req, res, await cancelItem(req.user!.userId, itemId(req)));
});

// PR Admin: any request.
purchaseRequestRouter.post("/:pr_id/accept", requirePermission(PERM.purchaseRequest.accept), async (req, res) => {
  const prId = requestId(req);
  const { prd_ids, version, purchase_by } = parse(acceptSchema, req.body);
  await sendRequest(req, res, await decideItems(req.user!.userId, prId, prd_ids, version, { purchase_by }));
});

purchaseRequestRouter.post("/:pr_id/decline", requirePermission(PERM.purchaseRequest.decline), async (req, res) => {
  const prId = requestId(req);
  const { prd_ids, version, reason } = parse(declineSchema, req.body);
  await sendRequest(req, res, await decideItems(req.user!.userId, prId, prd_ids, version, { reject_reason: reason }));
});

purchaseRequestRouter.post("/items/:prd_id/return", requirePermission(PERM.purchaseRequest.accept), async (req, res) => {
  await sendRequest(req, res, await returnItem(req.user!.userId, itemId(req)));
});

purchaseRequestRouter.post("/items/:prd_id/close", requirePermission(PERM.purchaseRequest.accept), async (req, res) => {
  const prdId = itemId(req);
  await sendRequest(req, res, await closeItem(req.user!.userId, prdId, parse(closeSchema, req.body).reason));
});

purchaseRequestRouter.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (!(err instanceof Rejected)) return next(err);
  res.status(err.status).json({ error: err.message });
});
