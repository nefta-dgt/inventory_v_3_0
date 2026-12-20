import { Router } from "express";
import { purchaseOrdersRouter } from "./purchaseOrders.js";
import { purchaseRequestsRouter } from "./purchaseRequests.js";
import { vendorsRouter } from "./vendors.js";

// Section purchasing: dipasang di /api/purchasing.
// Jangan meng-import dari modules/inventory; yang dipakai bersama hanya core/.
export const purchasingRouter = Router();
purchasingRouter.use(purchaseOrdersRouter);
purchasingRouter.use(purchaseRequestsRouter);
purchasingRouter.use(vendorsRouter);
