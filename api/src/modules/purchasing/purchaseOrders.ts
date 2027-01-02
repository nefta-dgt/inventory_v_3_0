import { Router } from "express";
import type { Request } from "express";
import { can, PERM, requirePermission } from "../../core/permissions.js";
import { cancelOrder, cancelSchema, createOrder, createSchema, findOrder, formOptions, listOrders, listSchema, updateOrder, updateSchema } from "./orders.js";
import { parse, Rejected, uuidParam } from "./shared.js";

export const purchaseOrdersRouter = Router();

purchaseOrdersRouter.get("/purchase-orders/form-options", async (req, res) => {
  const user = req.user!;
  if (!can(user, PERM.purchaseOrder.create) && !can(user, PERM.purchaseOrder.edit)) throw new Rejected(403, "Permission denied");
  res.json(await formOptions());
});

purchaseOrdersRouter.get("/purchase-orders", requirePermission(PERM.purchaseOrder.view), async (req, res) => {
  res.json(await listOrders(parse(listSchema, req.query)));
});

// A number in another form cannot exist.
function poIdOf(req: Request): string {
  const id = String(req.params.po_id);
  if (!/^PO-\d{6,17}$/.test(id)) throw new Rejected(404, "Purchase order not found");
  return id;
}

purchaseOrdersRouter.get("/purchase-orders/:po_id", requirePermission(PERM.purchaseOrder.view), async (req, res) => {
  res.json(await findOrder(poIdOf(req)));
});

// Every action answers with the whole updated PO.
purchaseOrdersRouter.post("/purchase-orders", requirePermission(PERM.purchaseOrder.create), async (req, res) => {
  const poId = await createOrder(req.user!.userId, parse(createSchema, req.body));
  res.status(201).json(await findOrder(poId));
});

purchaseOrdersRouter.put("/purchase-orders/:po_id", requirePermission(PERM.purchaseOrder.edit), async (req, res) => {
  const poId = poIdOf(req);
  await updateOrder(req.user!.userId, poId, parse(updateSchema, req.body));
  res.json(await findOrder(poId));
});

purchaseOrdersRouter.post("/purchase-orders/:po_id/cancel", requirePermission(PERM.purchaseOrder.cancel), async (req, res) => {
  const poId = poIdOf(req);
  await cancelOrder(req.user!.userId, poId, parse(cancelSchema, req.body));
  res.json(await findOrder(poId));
});

purchaseOrdersRouter.post("/purchase-orders/:po_id/items/:pod_id/cancel", requirePermission(PERM.purchaseOrder.cancel), async (req, res) => {
  const poId = poIdOf(req);
  const podId = uuidParam(req.params.pod_id, "Item not found");
  await cancelOrder(req.user!.userId, poId, parse(cancelSchema, req.body), podId);
  res.json(await findOrder(poId));
});
