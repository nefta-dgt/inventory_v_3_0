import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import { mastersRouter } from "./masters.js";
import { paymentsRouter } from "./payments.js";
import { purchaseOrdersRouter } from "./purchaseOrders.js";
import { reportsRouter } from "./reports.js";
import { requestItemsRouter } from "./requestItems.js";
import { Rejected } from "./shared.js";

// Section purchasing: mounted at /api/purchasing.
// Do not import from other sections; only core/ is shared.
export const purchasingRouter = Router();
purchasingRouter.use(requestItemsRouter);
purchasingRouter.use(purchaseOrdersRouter);
purchasingRouter.use(paymentsRouter);
purchasingRouter.use(reportsRouter);
purchasingRouter.use(mastersRouter);

purchasingRouter.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (!(err instanceof Rejected)) return next(err);
  res.status(err.status).json({ error: err.message });
});
