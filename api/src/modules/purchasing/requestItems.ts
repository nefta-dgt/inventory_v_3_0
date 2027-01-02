import { Router } from "express";
import type { PoolClient } from "pg";
import { z } from "zod";
import { pool } from "../../core/db.js";
import { PERM, requirePermission } from "../../core/permissions.js";
import { contains, pageOf, pageSchema, parse, reasonSchema, Rejected, transaction, uuidParam } from "./shared.js";

// Accepted purchase request items that still need a PO. Tables of Purchase Request are only read here.

const ACTIVE_PO = "exists (select 1 from inventory.purchase_order_detail pod where pod.prd_id = d.prd_id and pod.cancelled_at is null)";
const UNAVAILABLE = "exists (select 1 from inventory.purchase_item_unavailable u where u.prd_id = d.prd_id and u.cleared_at is null)";

// One row per request. Items are listed in the order they were added, which the log keeps.
const REQUESTS = `
  select pr.pr_id, pr.pr_no, requester.employee_name as requester, pr.purchase_purpose, pr.created_at,
         json_agg(json_build_object(
           'prd_id', d.prd_id, 'sku_id', d.sku_id, 'item_name', d.item_name, 'qty', d.qty, 'unit', d.unit, 'pic', d.pic,
           'department', d.department, 'object', d.object, 'decided_at', d.decided_at,
           'unavailable', (select json_build_object('reason', u.reason, 'by', marker.employee_name, 'at', u.created_at)
                           from inventory.purchase_item_unavailable u join hr.users marker on marker.user_id = u.created_by
                           where u.prd_id = d.prd_id and u.cleared_at is null),
           'cancellations', coalesce((select json_agg(json_build_object('po_id', pod.po_id, 'reason', pod.cancel_reason,
                                                                        'by', canceller.employee_name, 'at', pod.cancelled_at) order by pod.cancelled_at desc)
                                      from inventory.purchase_order_detail pod join hr.users canceller on canceller.user_id = pod.cancelled_by
                                      where pod.prd_id = d.prd_id and pod.cancelled_at is not null), '[]'))
           order by added.log_id, d.prd_id) as items
  from inventory.purchase_request_detail d
  join inventory.purchase_request pr on pr.pr_id = d.pr_id
  join hr.users requester on requester.user_id = pr.requester_id
  left join inventory.purchase_request_log added on added.prd_id = d.prd_id and added.action = 'create'
  where d.status = 'accepted' and not ${ACTIVE_PO}
    and ${contains("$1", "pr.pr_no", "requester.employee_name", "pr.purchase_purpose", "d.item_name", "d.sku_id", "d.pic", "d.object")}
  group by pr.pr_id, requester.employee_name`;

const ids = z.string().transform((s) => s.split(",").filter(Boolean)).pipe(z.array(z.uuid("Invalid item")).max(100, "Too many items"));
const listSchema = pageSchema.extend({ selected: ids.default([]) }); // items already in the form, separated by commas

export interface LockedItem {
  prd_id: string;
  pr_no: string;
  item_name: string;
  status: string;
  same_decision: boolean; // not returned and accepted again since the form was filled in
  ordered: boolean;
  unavailable: boolean;
}

// Locks the requests of these items, as every change in Purchase Request and Goods Received does, so an item cannot be
// returned, closed, ordered, or received by someone else until this transaction ends. Always in the same order.
export async function lockRequests(client: PoolClient, prdIds: string[]) {
  await client.query(
    `select 1 from inventory.purchase_request
     where pr_id in (select pr_id from inventory.purchase_request_detail where prd_id = any($1::uuid[]))
     order by pr_id for update`,
    [prdIds],
  );
}

// Locks these items and checks that they can be ordered.
export async function lockRequestItems(client: PoolClient, items: { prd_id: string; decided_at?: string }[]) {
  const prdIds = items.map((i) => i.prd_id);
  await lockRequests(client, prdIds);
  // Read after the lock, so these are the latest saved values.
  const { rows } = await client.query<LockedItem>(
    `select d.prd_id, pr.pr_no, d.item_name, d.status, ${ACTIVE_PO} as ordered, ${UNAVAILABLE} as unavailable,
            d.decided_at is not distinct from s.decided_at as same_decision
     from unnest($1::uuid[], $2::timestamptz[]) as s(prd_id, decided_at)
     join inventory.purchase_request_detail d on d.prd_id = s.prd_id
     join inventory.purchase_request pr on pr.pr_id = d.pr_id`,
    [prdIds, items.map((i) => i.decided_at ?? null)],
  );
  if (rows.length !== items.length) throw new Rejected(404, "Item not found");
  for (const i of rows) {
    const name = `${i.item_name} (${i.pr_no})`;
    if (i.ordered) throw new Rejected(409, `${name} has already been ordered`);
    if (i.status !== "accepted") throw new Rejected(409, `${name} is no longer on purchasing`);
  }
  return rows;
}

// What has arrived of these items, only for items with a goods received record (GRC) that is not voided.
// Tables of Goods Received are only read here. Call this after the lock, so no GRC can be added or voided in between.
export async function receivedItems(client: PoolClient, prdIds: string[]) {
  const { rows } = await client.query<{ prd_id: string; label: string; unit: string; received: number; gr_ids: string }>(
    `select d.prd_id, d.item_name || ' (' || pr.pr_no || ')' as label, d.unit, sum(grd.qty)::float8 as received,
            string_agg(gr.gr_id, ', ' order by gr.gr_id) as gr_ids
     from inventory.goods_received_detail grd
     join inventory.goods_received gr on gr.gr_id = grd.gr_id and gr.voided_at is null
     join inventory.purchase_request_detail d on d.prd_id = grd.prd_id
     join inventory.purchase_request pr on pr.pr_id = d.pr_id
     where grd.prd_id = any($1::uuid[])
     group by d.prd_id, pr.pr_no`,
    [prdIds],
  );
  return rows;
}

export const requestItemsRouter = Router();

requestItemsRouter.get("/request-items", requirePermission(PERM.purchaseOrder.view), async (req, res) => {
  const { q, page, selected } = parse(listSchema, req.query);
  const [list, available] = await Promise.all([
    pageOf(REQUESTS, [q], "created_at desc, pr_id", page),
    pool.query<{ prd_id: string }>(
      `select d.prd_id from inventory.purchase_request_detail d
       where d.prd_id = any($1::uuid[]) and d.status = 'accepted' and not ${ACTIVE_PO} and not ${UNAVAILABLE}`,
      [selected],
    ),
  ]);
  const found = new Set(available.rows.map((r) => r.prd_id));
  res.json({ ...list, missing: selected.filter((id) => !found.has(id.toLowerCase())) });
});

requestItemsRouter.post("/request-items/:prd_id/unavailable", requirePermission(PERM.purchaseOrder.create), async (req, res) => {
  const prdId = uuidParam(req.params.prd_id, "Item not found");
  const { reason } = parse(reasonSchema, req.body);
  await transaction(async (client) => {
    const [item] = await lockRequestItems(client, [{ prd_id: prdId }]);
    if (item.unavailable) throw new Rejected(409, "This item is already marked as unavailable");
    await client.query("insert into inventory.purchase_item_unavailable (prd_id, reason, created_by) values ($1,$2,$3)", [prdId, reason, req.user!.userId]);
  });
  res.json({ ok: true });
});

requestItemsRouter.post("/request-items/:prd_id/available", requirePermission(PERM.purchaseOrder.create), async (req, res) => {
  const { rowCount } = await pool.query(
    "update inventory.purchase_item_unavailable set cleared_by = $2, cleared_at = now() where prd_id = $1 and cleared_at is null",
    [uuidParam(req.params.prd_id, "Item not found"), req.user!.userId],
  );
  if (!rowCount) throw new Rejected(409, "This item is not marked as unavailable");
  res.json({ ok: true });
});
