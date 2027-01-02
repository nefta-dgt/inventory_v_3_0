import { Router } from "express";
import { z } from "zod";
import { PERM, requirePermission } from "../../core/permissions.js";
import { date, jsonRows, parse } from "./shared.js";

const MAX_DAYS = 366;

const periodSchema = z
  .object({ from: date("From date"), to: date("To date") })
  .refine((p) => p.from <= p.to, "From date must be before To date")
  .refine((p) => (Date.parse(p.to) - Date.parse(p.from)) / 86_400_000 < MAX_DAYS, `The period can be at most ${MAX_DAYS} days`);

// One row per active item and one per other fee, so the total of a PO here equals its total everywhere else.
// Cancelled items, and the fees of a cancelled PO, are left out.
const ROWS = `
  select line.key, po.order_date, po.po_id, line.pr_no, v.vendor_name, o.name as owner_name, po.purchase_type, c.name as coa_name,
         line.item_name, line.qty, line.unit, line.unit_price, line.total, po.currency, po.exchange_rate,
         round(line.total * po.exchange_rate, 2) as total_idr
  from inventory.purchase_order po
  join inventory.vendor v on v.vendor_id = po.vendor_id
  join inventory.owner o on o.owner_id = po.owner_id
  cross join lateral (
    select pod.pod_id as key, pr.pr_no, pod.coa_id, pod.item_name, pod.qty, pod.unit, pod.unit_price,
           round(pod.qty * pod.unit_price, 2) as total, added.log_id as position
    from inventory.purchase_order_detail pod
    join inventory.purchase_request_detail d on d.prd_id = pod.prd_id
    join inventory.purchase_request pr on pr.pr_id = d.pr_id
    join inventory.purchase_order_log added on added.pod_id = pod.pod_id and added.action = 'create'
    where pod.po_id = po.po_id and pod.cancelled_at is null
    union all
    select f.fee_id, null, f.coa_id, 'Other fee', null, null, null, f.amount, null
    from inventory.purchase_order_other_fee f
    where f.po_id = po.po_id
      and exists (select 1 from inventory.purchase_order_detail pod where pod.po_id = po.po_id and pod.cancelled_at is null)
  ) line
  join finance.cost_of_accounting c on c.coa_id = line.coa_id
  where po.order_date between $1::date and $2::date
  order by po.order_date, po.po_id, line.position nulls last, line.total < 0, line.coa_id, line.key`;

export const reportsRouter = Router();

reportsRouter.get("/reports/purchase-orders", requirePermission(PERM.purchaseOrder.report), async (req, res) => {
  const { from, to } = parse(periodSchema, req.query);
  const [report] = await jsonRows(
    `select coalesce(json_agg(r), '[]') as rows, coalesce(sum(r.total_idr), 0) as total_idr, count(distinct r.po_id) as orders from (${ROWS}) r`,
    [from, to],
  );
  res.json(report);
});
