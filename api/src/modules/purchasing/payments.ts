import { Router } from "express";
import { z } from "zod";
import { PERM, requirePermission } from "../../core/permissions.js";
import { addLog, asNew, lockOrder, NEWEST_FIRST, ORDERS, PAYMENTS, totalsOf } from "./orders.js";
import { contains, date, jsonRows, number, optionalText, pageOf, pageSchema, parse, reasonSchema, Rejected, text, transaction, uuidParam } from "./shared.js";

const paymentSchema = z.object({
  po_id: text("Purchase order", 20),
  cj_id: text("CJ ID", 50),
  amount: number("Amount", 9_999_999_999_999_999, 2).positive("Amount must be greater than 0"),
  payment_date: date("Payment date"),
  remarks: optionalText("Remarks", 2000),
});

const findPayment = async (paymentId: string) => (await jsonRows(`${PAYMENTS} where p.payment_id = $1`, [paymentId]))[0];

export const paymentsRouter = Router();
const allowed = requirePermission(PERM.purchaseOrder.payment);

paymentsRouter.get("/payments/outstanding", allowed, async (req, res) => {
  const { q, page } = parse(pageSchema, req.query);
  res.json(await pageOf(`select * from (${ORDERS}) t where t.outstanding > 0 and ${contains("$1", "t.po_id", "t.vendor_name")}`, [q], NEWEST_FIRST, page));
});

paymentsRouter.get("/payments", allowed, async (req, res) => {
  const { q, page } = parse(pageSchema, req.query);
  res.json(await pageOf(`${PAYMENTS} where ${contains("$1", "p.po_id", "v.vendor_name", "p.cj_id", "p.remarks")}`, [q], "payment_date desc, created_at desc, payment_id", page));
});

paymentsRouter.post("/payments", allowed, async (req, res) => {
  const { po_id: poId, ...payment } = parse(paymentSchema, req.body);
  const { userId } = req.user!;
  const paymentId = await transaction(async (client) => {
    await lockOrder(client, poId);
    if (payment.amount > (await totalsOf(client, poId)).outstanding) throw new Rejected(409, "The amount is higher than the outstanding amount");
    const { rows } = await client.query<{ payment_id: string }>(
      "insert into inventory.purchase_order_payment (po_id, cj_id, amount, payment_date, remarks, created_by) values ($1,$2,$3,$4,$5,$6) returning payment_id",
      [poId, payment.cj_id, payment.amount, payment.payment_date, payment.remarks, userId],
    );
    await addLog(client, poId, null, "payment", asNew(payment), userId);
    return rows[0].payment_id;
  });
  res.status(201).json(await findPayment(paymentId));
});

paymentsRouter.post("/payments/:payment_id/cancel", allowed, async (req, res) => {
  const paymentId = uuidParam(req.params.payment_id, "Payment not found");
  const { reason } = parse(reasonSchema, req.body);
  const { userId } = req.user!;
  const found = await findPayment(paymentId);
  if (!found) throw new Rejected(404, "Payment not found");
  await transaction(async (client) => {
    await lockOrder(client, found.po_id);
    const { rowCount } = await client.query(
      `update inventory.purchase_order_payment set cancelled_by = $2, cancelled_at = now(), cancel_reason = $3
       where payment_id = $1 and cancelled_at is null`,
      [paymentId, userId, reason],
    );
    if (!rowCount) throw new Rejected(409, "This payment has already been cancelled");
    const changes = { cj_id: { old: found.cj_id, new: null }, amount: { old: found.amount, new: null }, cancel_reason: { old: null, new: reason } };
    await addLog(client, found.po_id, null, "cancel_payment", changes, userId);
  });
  res.json(await findPayment(paymentId));
});
