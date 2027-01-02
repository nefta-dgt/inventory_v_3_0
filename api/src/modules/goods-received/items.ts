import type { PoolClient } from "pg";
import { pool } from "../../core/db.js";
import { contains, pageOf, Rejected } from "./shared.js";

// Accepted purchase request items that have not fully arrived yet. Tables of Purchase Request and Purchasing
// are only read here, and prices must never be added to these answers: receivers may not see them.

// Total of the GRCs that are not voided.
const RECEIVED = `(select coalesce(sum(grd.qty), 0) from inventory.goods_received_detail grd
  join inventory.goods_received gr on gr.gr_id = grd.gr_id where grd.prd_id = d.prd_id and gr.voided_at is null)`;

// At most one PO of an item is active.
const ITEMS = `
  select d.prd_id, d.pr_id, pr.pr_no, requester.employee_name as requester, d.item_name, d.qty, ${RECEIVED} as received, d.unit,
         d.status, d.decided_at, pod.po_id, po.vendor_id, v.vendor_name,
         (select u.reason from inventory.purchase_item_unavailable u where u.prd_id = d.prd_id and u.cleared_at is null) as unavailable
  from inventory.purchase_request_detail d
  join inventory.purchase_request pr on pr.pr_id = d.pr_id
  join hr.users requester on requester.user_id = pr.requester_id
  left join inventory.purchase_order_detail pod on pod.prd_id = d.prd_id and pod.cancelled_at is null
  left join inventory.purchase_order po on po.po_id = pod.po_id
  left join inventory.vendor v on v.vendor_id = po.vendor_id`;

const WAITING = `select * from (${ITEMS} where d.status = 'accepted') i where i.received < i.qty`;

// selected: items in the form. missing: those of them that can no longer be received.
export async function listWaiting(q: string, page: number, selected: string[]) {
  const [list, open] = await Promise.all([
    pageOf(
      `select prd_id, pr_no, requester, item_name, qty, received, unit, decided_at, po_id, vendor_id, vendor_name, unavailable
       from (${WAITING}) w where ${contains("$1", "pr_no", "requester", "item_name", "po_id", "vendor_name")}`,
      [q],
      "decided_at desc, pr_no desc, item_name, prd_id",
      page,
    ),
    pool.query<{ prd_id: string }>(`select prd_id from (${WAITING}) w where prd_id = any($1::uuid[])`, [selected]),
  ]);
  const found = new Set(open.rows.map((r) => r.prd_id));
  return { ...list, missing: selected.filter((id) => !found.has(id.toLowerCase())) };
}

export async function activeVendors() {
  const { rows } = await pool.query("select vendor_id, vendor_name from inventory.vendor where is_active order by lower(vendor_name), vendor_id");
  return rows;
}

// Locks the requests of these items, as every change in Purchase Request and Purchasing does, so an item cannot be
// returned, closed, ordered, or received by someone else until this transaction ends. Always in the same order.
export async function lockRequests(client: PoolClient, prdIds: string[]) {
  await client.query(
    `select 1 from inventory.purchase_request
     where pr_id in (select pr_id from inventory.purchase_request_detail where prd_id = any($1::uuid[]))
     order by pr_id for update`,
    [prdIds],
  );
}

export interface ReceivedItem {
  prd_id: string;
  decided_at: string;
  received_before: number;
  qty: number;
  remarks: string | null;
}

interface CheckedItem {
  label: string;
  status: string;
  same_decision: boolean; // not returned and accepted again since the form was filled in
  same_received: boolean; // no other GRC was saved or voided since then
  fits: boolean;
  remaining: number;
  unit: string;
  po_id: string | null;
  vendor_id: string | null;
}

// Checks that these items can be received from this vendor, and keeps it that way until the transaction ends.
export async function claimItems(client: PoolClient, items: ReceivedItem[], vendorId: string | null) {
  await lockRequests(client, items.map((i) => i.prd_id));
  // Read after the lock, so these are the latest saved values.
  const { rows } = await client.query<CheckedItem>(
    `select i.item_name || ' (' || i.pr_no || ')' as label, i.status, i.decided_at is not distinct from s.decided_at as same_decision,
            i.received = s.received_before as same_received, i.received + s.qty <= i.qty as fits,
            (i.qty - i.received)::float8 as remaining, i.unit, i.po_id, i.vendor_id
     from unnest($1::uuid[], $2::timestamptz[], $3::numeric[], $4::numeric[]) with ordinality as s(prd_id, decided_at, received_before, qty, n)
     join (${ITEMS}) i on i.prd_id = s.prd_id
     order by s.n`,
    [items.map((i) => i.prd_id), items.map((i) => i.decided_at), items.map((i) => i.received_before), items.map((i) => i.qty)],
  );
  if (rows.length !== items.length) throw new Rejected(404, "Item not found");
  for (const i of rows) {
    if (i.status !== "accepted") throw new Rejected(409, `${i.label} can no longer be received`);
    if (!i.same_decision) throw new Rejected(409, `${i.label} was changed after you chose it. Choose it again`);
    if (!i.same_received) throw new Rejected(409, `The received quantity of ${i.label} has just changed. Choose it again to see the latest quantity`);
    if (!i.fits) throw new Rejected(409, `${i.label} has only ${i.remaining} ${i.unit} left to receive`);
    if (i.po_id && i.vendor_id !== vendorId) throw new Rejected(409, `${i.label} is ordered from another vendor in ${i.po_id}`);
  }
  // The vendor of a PO may have been deactivated since; only a vendor that was chosen here must be active.
  if (vendorId && !rows.some((i) => i.po_id)) {
    const { rowCount } = await client.query("select 1 from inventory.vendor where vendor_id = $1 and is_active", [vendorId]);
    if (!rowCount) throw new Rejected(400, "Unknown vendor");
  }
}
