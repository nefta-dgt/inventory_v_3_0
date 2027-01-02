import type { PoolClient } from "pg";
import { z } from "zod";
import { pool } from "../../core/db.js";

// Database access for purchase requests. The rules are in purchase-request_architecture.id.md.

export const MAX_ITEMS = 100; // per request
export const DEPARTMENTS = ["inventory", "machining", "maintenance", "other"] as const;

export interface ItemInput {
  sku_id: string | null;
  item_name: string;
  qty: number;
  unit: string;
  pic: string;
  department: string;
  object: string;
}

// An error whose message may be shown to the user.
export class Rejected extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

// Tables of Purchasing are only read here. Prices must never be added to these answers: requesters and PR Admins may not see them.
// At most one PO of an item is active.
const ACTIVE_PO = "(select pod.po_id from inventory.purchase_order_detail pod where pod.prd_id = d.prd_id and pod.cancelled_at is null)";
// Tables of Goods Received are only read here too. Voided GRCs do not count.
const ACTIVE_GRC = `from inventory.goods_received_detail grd join inventory.goods_received gr on gr.gr_id = grd.gr_id
  where grd.prd_id = d.prd_id and gr.voided_at is null`;
const FULLY_RECEIVED = `coalesce((select sum(grd.qty) ${ACTIVE_GRC}), 0) >= d.qty`;
// Received means everything arrived but there is no PO yet; completed means there is one. A partial delivery changes nothing.
const SHOWN_STATUS = `case when d.status <> 'accepted' then d.status
  when ${FULLY_RECEIVED} then case when ${ACTIVE_PO} is null then 'received' else 'completed' end
  when ${ACTIVE_PO} is null then 'on_purchasing' else 'ordered' end`;

// Items are listed in the order they were added, which the log keeps.
const SELECT_REQUEST = `
  select pr.pr_id, pr.pr_no, u.employee_name as requester, pr.requester_id = $1 as is_owner,
         pr.created_at, pr.purchase_purpose,
         (select max(log_id)::text from inventory.purchase_request_log where pr_id = pr.pr_id) as version,
         (select json_agg(json_build_object(
                   'prd_id', d.prd_id, 'sku_id', d.sku_id, 'item_name', d.item_name, 'qty', d.qty, 'unit', d.unit,
                   'pic', d.pic, 'department', d.department, 'object', d.object, 'status', ${SHOWN_STATUS},
                   'decided_by', decider.employee_name, 'decided_at', d.decided_at, 'purchase_by', d.purchase_by,
                   'reject_reason', d.reject_reason,
                   'closed_by', closer.employee_name, 'closed_at', d.closed_at, 'close_reason', d.close_reason,
                   'po_id', ${ACTIVE_PO},
                   'po_cancellations', coalesce((select json_agg(json_build_object('po_id', pod.po_id, 'reason', pod.cancel_reason, 'cancelled_at', pod.cancelled_at)
                                                                 order by pod.cancelled_at desc)
                                                 from inventory.purchase_order_detail pod
                                                 where pod.prd_id = d.prd_id and pod.cancelled_at is not null), '[]'),
                   'unavailable', (select json_build_object('reason', x.reason, 'created_at', x.created_at)
                                   from inventory.purchase_item_unavailable x where x.prd_id = d.prd_id and x.cleared_at is null))
                 order by added.log_id)
          from inventory.purchase_request_detail d
          left join inventory.purchase_request_log added
            on added.pr_id = d.pr_id and added.prd_id = d.prd_id and added.action = 'create'
          left join hr.users decider on decider.user_id = d.decided_by
          left join hr.users closer on closer.user_id = d.closed_by
          where d.pr_id = pr.pr_id) as items
  from inventory.purchase_request pr
  join hr.users u on u.user_id = pr.requester_id`;

// owner: only requests of this user; null = everyone's.
export async function findRequest(userId: string, owner: string | null, prId: string) {
  const { rows } = await pool.query(
    `${SELECT_REQUEST} where pr.pr_id = $2 and ($3::uuid is null or pr.requester_id = $3)`,
    [userId, prId, owner],
  );
  return rows[0];
}

// accepted: at least one accepted item is not completed yet.
const TABS = {
  all: "true",
  active: "(s.pending or s.accepted)",
  review: "s.pending",
  purchasing: "s.accepted",
  finished: "not (s.pending or s.accepted)",
};
const STATUSES = ["pending", "on_purchasing", "ordered", "received", "completed", "rejected", "cancelled", "closed"] as const;
const keys = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

const search = z.string().trim().max(200, "Search text is too long").optional();
const time = z.iso.datetime({ offset: true, error: "Invalid date" }).optional();
export const listSchema = z.object({
  tab: z.enum(keys(TABS), "Invalid tab").default("all"),
  q: search,
  no: search,
  pic: search,
  sku: search,
  requester: search,
  status: z.enum(STATUSES, "Invalid status").optional(),
  from: time,
  to: time,
  page: z.coerce.number("Invalid page").int("Invalid page").min(1, "Invalid page").max(1_000_000, "Invalid page").default(1),
  limit: z.coerce.number("Invalid limit").int("Invalid limit").min(1, "Invalid limit").max(100, "Invalid limit").default(25),
});

const SCOPE = `
  from inventory.purchase_request pr
  join hr.users u on u.user_id = pr.requester_id
  cross join lateral (
    select bool_or(d.status = 'pending') as pending, bool_or(d.status = 'accepted' and ${SHOWN_STATUS} <> 'completed') as accepted
    from inventory.purchase_request_detail d where d.pr_id = pr.pr_id
  ) s
  where ($1::uuid is null or pr.requester_id = $1)`;

export async function listRequests(userId: string, owner: string | null, filter: z.infer<typeof listSchema>) {
  const values: unknown[] = [owner];
  const param = (value: unknown) => `$${values.push(value)}`;
  // strpos instead of LIKE, so % and _ are ordinary characters.
  const has = (column: string, p: string) => `strpos(lower(${column}), lower(${p})) > 0`;
  const anyItem = (condition: string) =>
    `exists (select 1 from inventory.purchase_request_detail d where d.pr_id = pr.pr_id and ${condition})`;

  const where = [TABS[filter.tab]];
  if (filter.q) {
    const p = param(filter.q);
    where.push(`(${has("concat_ws(' ', pr.pr_no, u.employee_name, pr.purchase_purpose)", p)}
      or ${anyItem(has("concat_ws(' ', d.sku_id, d.item_name, d.pic, d.object, d.department)", p))})`);
  }
  if (filter.no) where.push(has("pr.pr_no", param(filter.no)));
  if (filter.requester) where.push(`u.employee_name = ${param(filter.requester)}`);
  if (filter.pic) where.push(anyItem(has("d.pic", param(filter.pic))));
  if (filter.sku) where.push(anyItem(has("d.sku_id", param(filter.sku))));
  if (filter.status) where.push(anyItem(`${SHOWN_STATUS} = ${param(filter.status)}`));
  if (filter.from) where.push(`pr.created_at >= ${param(filter.from)}`);
  if (filter.to) where.push(`pr.created_at < ${param(filter.to)}`);
  const matching = `${SCOPE} and ${where.join(" and ")}`;

  const counts = keys(TABS).map((tab) => `count(*) filter (where ${TABS[tab]})::int as "${tab}"`);
  const [tabs, total, page] = await Promise.all([
    pool.query(`select ${counts.join(", ")} ${SCOPE}`, [owner]),
    pool.query<{ n: number }>(`select count(*)::int as n ${matching}`, values),
    pool.query<{ pr_id: string }>(
      `select pr.pr_id ${matching} order by pr.created_at desc, pr.pr_id
       limit ${filter.limit} offset ${(filter.page - 1) * filter.limit}`,
      values,
    ),
  ]);
  const { rows } = await pool.query(
    `${SELECT_REQUEST} where pr.pr_id = any($2::uuid[]) order by pr.created_at desc, pr.pr_id`,
    [userId, page.rows.map((r) => r.pr_id)],
  );
  return { requests: rows, total: total.rows[0].n, counts: tabs.rows[0] };
}

export async function requesterNames(): Promise<string[]> {
  const { rows } = await pool.query<{ name: string }>(
    `select distinct employee_name as name from hr.users
     where user_id in (select requester_id from inventory.purchase_request) order by 1`,
  );
  return rows.map((r) => r.name);
}

export async function formOptions() {
  const [skus, employees] = await Promise.all([
    pool.query("select sku_id, sku_name, uom from inventory.sku where is_active order by sku_name"),
    pool.query<{ name: string }>("select distinct full_name as name from hr.employee where is_active order by 1"),
  ]);
  return { skus: skus.rows, employees: employees.rows.map((e) => e.name), departments: DEPARTMENTS };
}

// Runs work in one transaction: everything is saved, or nothing.
export async function transaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("begin");
    const result = await work(client);
    await client.query("commit");
    return result;
  } catch (err) {
    await client.query("rollback");
    throw err;
  } finally {
    client.release();
  }
}

type LogAction = "create" | "edit" | "cancel" | "accept" | "reject" | "return_to_pending" | "close";
type Changes = Record<string, { old: unknown; new: unknown }>;

// Must run in the same transaction as the change. prdId is null when the request itself changed.
export async function addLog(client: PoolClient, prId: string, prdId: string | null, action: LogAction, changes: Changes, userId: string) {
  await client.query(
    `insert into inventory.purchase_request_log (pr_id, prd_id, action, changes, user_id) values ($1,$2,$3,$4,$5)`,
    [prId, prdId, action, JSON.stringify(changes), userId],
  );
}

const asNew = (values: object): Changes =>
  Object.fromEntries(Object.entries(values).map(([key, value]) => [key, { old: null, new: value }]));

export async function checkSkus(client: PoolClient, items: ItemInput[]) {
  const ids = [...new Set(items.flatMap((i) => (i.sku_id ? [i.sku_id] : [])))];
  if (!ids.length) return;
  const { rowCount } = await client.query("select 1 from inventory.sku where is_active and sku_id = any($1)", [ids]);
  if (rowCount !== ids.length) throw new Rejected(400, "Unknown SKU");
}

export async function insertItem(client: PoolClient, prId: string, item: ItemInput, userId: string) {
  const { rows } = await client.query<{ prd_id: string }>(
    `insert into inventory.purchase_request_detail (pr_id, sku_id, item_name, qty, unit, pic, department, object)
     values ($1,$2,$3,$4,$5,$6,$7,$8) returning prd_id`,
    [prId, item.sku_id, item.item_name, item.qty, item.unit, item.pic, item.department, item.object],
  );
  await addLog(client, prId, rows[0].prd_id, "create", asNew(item), userId);
}

export async function createRequest(userId: string, purpose: string, items: ItemInput[]): Promise<string> {
  return transaction(async (client) => {
    await checkSkus(client, items);
    const { rows } = await client.query<{ pr_id: string }>(
      "insert into inventory.purchase_request (requester_id, purchase_purpose) values ($1,$2) returning pr_id",
      [userId, purpose],
    );
    const prId = rows[0].pr_id;
    await addLog(client, prId, null, "create", asNew({ purchase_purpose: purpose }), userId);
    for (const item of items) await insertItem(client, prId, item, userId);
    return prId;
  });
}

type StoredStatus = "pending" | "accepted" | "rejected" | "cancelled" | "closed";
interface StoredItem extends ItemInput {
  prd_id: string;
  status: StoredStatus;
  purchase_by: string | null;
  reject_reason: string | null;
  close_reason: string | null;
}

interface Locked {
  prId: string;
  purpose: string;
  version: string;
  now: Date;
  items: StoredItem[];
}

const PROCESSED = "This item has already been processed. Reload the page to see its latest status";

// Locks the request first, so two changes to the same request always happen one after the other.
// owner: the request must belong to this user; null = any request.
async function lock(client: PoolClient, prId: string, owner: string | null): Promise<Locked> {
  const { rows } = await client.query<{ purpose: string; now: Date }>(
    `select purchase_purpose as purpose, now() as now from inventory.purchase_request
     where pr_id = $1 and ($2::uuid is null or requester_id = $2) for update`,
    [prId, owner],
  );
  if (!rows[0]) throw new Rejected(404, "Purchase request not found");
  // Read after the lock, so these are the latest saved values.
  const items = await client.query<StoredItem>(
    `select prd_id, sku_id, item_name, qty::float8 as qty, unit, pic, department, object, status, purchase_by, reject_reason, close_reason
     from inventory.purchase_request_detail where pr_id = $1`,
    [prId],
  );
  const log = await client.query<{ version: string }>(
    "select max(log_id)::text as version from inventory.purchase_request_log where pr_id = $1",
    [prId],
  );
  return { prId, ...rows[0], version: log.rows[0].version, items: items.rows };
}

async function lockItem(client: PoolClient, prdId: string, owner: string | null) {
  const { rows } = await client.query<{ pr_id: string }>(
    `select d.pr_id from inventory.purchase_request_detail d
     join inventory.purchase_request pr on pr.pr_id = d.pr_id
     where d.prd_id = $1 and ($2::uuid is null or pr.requester_id = $2)`,
    [prdId, owner],
  );
  if (!rows[0]) throw new Rejected(404, "Item not found");
  const request = await lock(client, rows[0].pr_id, owner);
  return { request, item: request.items.find((i) => i.prd_id === prdId)! };
}

// Adding items and changing the purpose are allowed until the PR Admin has decided on any item.
function requireOpen({ items }: Locked) {
  const open = items.some((i) => i.status === "pending") && items.every((i) => i.status === "pending" || i.status === "cancelled");
  if (!open) throw new Rejected(409, "This request is already being processed");
}

// Only the fields that really change, with their old values.
function diff<T extends object>(before: T, after: Partial<T>): Changes {
  return Object.fromEntries(
    (Object.keys(after) as (keyof T & string)[])
      .filter((key) => before[key] !== after[key])
      .map((key) => [key, { old: before[key], new: after[key] }]),
  );
}

export async function setPurpose(userId: string, prId: string, purpose: string) {
  return transaction(async (client) => {
    const request = await lock(client, prId, userId);
    requireOpen(request);
    if (request.purpose === purpose) return prId;
    await client.query("update inventory.purchase_request set purchase_purpose = $1 where pr_id = $2", [purpose, prId]);
    await addLog(client, prId, null, "edit", { purchase_purpose: { old: request.purpose, new: purpose } }, userId);
    return prId;
  });
}

export async function addItem(userId: string, prId: string, item: ItemInput) {
  return transaction(async (client) => {
    const request = await lock(client, prId, userId);
    requireOpen(request);
    if (request.items.length >= MAX_ITEMS) throw new Rejected(400, `A request can have at most ${MAX_ITEMS} items`);
    await checkSkus(client, [item]);
    await insertItem(client, prId, item, userId);
    return prId;
  });
}

export async function editItem(userId: string, prdId: string, next: ItemInput) {
  return transaction(async (client) => {
    const { request, item } = await lockItem(client, prdId, userId);
    if (item.status !== "pending") throw new Rejected(409, PROCESSED);
    const changes = diff<ItemInput>(item, next);
    if (!Object.keys(changes).length) return request.prId;
    // An unchanged SKU may have become inactive; that must not block other edits.
    if (changes.sku_id) await checkSkus(client, [next]);
    await client.query(
      `update inventory.purchase_request_detail
       set sku_id = $1, item_name = $2, qty = $3, unit = $4, pic = $5, department = $6, object = $7 where prd_id = $8`,
      [next.sku_id, next.item_name, next.qty, next.unit, next.pic, next.department, next.object, prdId],
    );
    await addLog(client, request.prId, prdId, "edit", changes, userId);
    return request.prId;
  });
}

interface StatusChange {
  status: StoredStatus;
  purchase_by?: string | null;
  reject_reason?: string | null;
  close_reason?: string | null;
}

// Every status change goes through here, so the log and the who/when columns always match the status.
// Columns that are not given keep their value.
async function setStatus(client: PoolClient, request: Locked, item: StoredItem, action: LogAction, change: StatusChange, userId: string) {
  const next = { ...item, ...change };
  const decision = action === "accept" || action === "reject";
  await client.query(
    `update inventory.purchase_request_detail
     set status = $1::varchar, purchase_by = $2, reject_reason = $3, close_reason = $4,
         decided_by = case when $5 then $7::uuid when $1::varchar = 'pending' then null else decided_by end,
         decided_at = case when $5 then $8::timestamptz when $1::varchar = 'pending' then null else decided_at end,
         closed_by = case when $6 then $7::uuid end,
         closed_at = case when $6 then $8::timestamptz end
     where prd_id = $9`,
    [next.status, next.purchase_by, next.reject_reason, next.close_reason, decision, action === "close", userId, request.now, item.prd_id],
  );
  await addLog(client, request.prId, item.prd_id, action, diff<StoredItem>(item, change), userId);
}

export async function cancelItem(userId: string, prdId: string) {
  return transaction(async (client) => {
    const { request, item } = await lockItem(client, prdId, userId);
    if (item.status !== "pending") throw new Rejected(409, PROCESSED);
    await setStatus(client, request, item, "cancel", { status: "cancelled" }, userId);
    return request.prId;
  });
}

// Accepts or declines one or more items together: all of them, or none.
export async function decideItems(
  userId: string,
  prId: string,
  prdIds: string[],
  version: string,
  decision: { purchase_by: string } | { reject_reason: string },
) {
  return transaction(async (client) => {
    const request = await lock(client, prId, null);
    const items = [...new Set(prdIds)].map((id) => request.items.find((i) => i.prd_id === id));
    if (!items.every((i) => i !== undefined)) throw new Rejected(404, "Item not found");
    // The PR Admin must have seen the latest values before deciding.
    if (request.version !== version) throw new Rejected(409, "This request was just changed. Please review it again");
    if (items.some((i) => i.status !== "pending")) throw new Rejected(409, PROCESSED);
    for (const item of items) {
      if ("purchase_by" in decision) await setStatus(client, request, item, "accept", { status: "accepted", ...decision }, userId);
      else await setStatus(client, request, item, "reject", { status: "rejected", ...decision }, userId);
    }
    return prId;
  });
}

// An item in an active PO stays as it is until Purchasing cancels it there.
// Purchasing locks the same request before it orders an item, so no PO can be added after this check.
async function requireNoPo(client: PoolClient, prdId: string) {
  const { rows } = await client.query<{ po_id: string | null }>(`select ${ACTIVE_PO} as po_id from inventory.purchase_request_detail d where d.prd_id = $1`, [prdId]);
  if (rows[0].po_id) throw new Rejected(409, `This item is in ${rows[0].po_id}. Purchasing must cancel it there first`);
}

// Goods Received locks the same request before it records an item, so no GRC can be added after this check.
async function requireNoReceipt(client: PoolClient, prdId: string) {
  const { rows } = await client.query<{ gr_id: string }>(
    `select gr.gr_id from inventory.purchase_request_detail d cross join lateral (select gr.gr_id ${ACTIVE_GRC}) gr where d.prd_id = $1 order by 1 limit 1`,
    [prdId],
  );
  if (rows[0]) throw new Rejected(409, `This item has been received in ${rows[0].gr_id}. That record must be voided first`);
}

export async function returnItem(userId: string, prdId: string) {
  return transaction(async (client) => {
    const { request, item } = await lockItem(client, prdId, null);
    if (item.status !== "accepted" && item.status !== "rejected")
      throw new Rejected(409, "Only accepted or rejected items can be returned to Pending. Reload the page to see the latest status");
    await requireNoPo(client, prdId);
    await requireNoReceipt(client, prdId);
    await setStatus(client, request, item, "return_to_pending", { status: "pending", purchase_by: null, reject_reason: null }, userId);
    return request.prId;
  });
}

// A completed item has an active PO, so it is refused too. An item that was partly or fully received without a PO can be closed.
export async function closeItem(userId: string, prdId: string, reason: string) {
  return transaction(async (client) => {
    const { request, item } = await lockItem(client, prdId, null);
    if (item.status !== "accepted") throw new Rejected(409, "Only accepted items can be closed. Reload the page to see the latest status");
    await requireNoPo(client, prdId);
    await setStatus(client, request, item, "close", { status: "closed", close_reason: reason }, userId);
    return request.prId;
  });
}
