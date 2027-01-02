import type { PoolClient } from "pg";
import { z } from "zod";
import { pool } from "../../core/db.js";
import { lockRequestItems, lockRequests, receivedItems } from "./requestItems.js";
import { contains, date, jsonRows, number, optionalText, pageOf, pageSchema, reasonSchema, Rejected, text, transaction } from "./shared.js";

// Database access for purchase orders. The rules are in purchase-order_architecture.id.md.

export const MAX_ITEMS = 100;
const MAX_FEES = 20;
const PURCHASE_TYPES = ["rental", "maintenance", "manufacture"] as const;
const PAYMENT_METHODS = ["Cash", "Bank Transfer", "Credit Term", "Company Card"] as const;

// ---- Input ----

const reference = (label: string) => z.string(`${label} is required`).trim().min(1, `${label} is required`).max(20, `Unknown ${label}`);
const headerFields = {
  vendor_id: reference("Vendor"),
  owner_id: z.uuid("Owner is required"),
  ship_to_id: z.uuid("Ship To is required"),
  order_date: date("Order date"),
  currency: z.string("Currency is required").regex(/^[A-Z]{3}$/, "Invalid currency"),
  exchange_rate: number("Exchange rate", 999_999_999_999, 6).positive("Exchange rate must be greater than 0"),
  purchase_type: z.enum(PURCHASE_TYPES, "Invalid purchase type"),
  payment_method: z.enum(PAYMENT_METHODS, "Invalid payment method"),
  remarks: optionalText("Remarks", 2000),
};
const itemFields = z.object({
  sku_id: z.string("Unknown SKU").trim().max(20, "Unknown SKU").nullish().transform((v) => v || null),
  coa_id: reference("COA"),
  item_name: text("Item name", 255),
  qty: number("Qty", 99_999_999_999, 3).positive("Qty must be greater than 0"),
  unit: text("Unit", 20),
  unit_price: number("Unit price", 99_999_999_999_999, 4).nonnegative("Unit price cannot be negative"),
  remarks: optionalText("Item remarks", 2000),
});
const newItem = itemFields.extend({ prd_id: z.uuid("Invalid item"), decided_at: z.iso.datetime({ offset: true, error: "Invalid item" }) });
const keptItem = itemFields.extend({ pod_id: z.uuid("Invalid item") });
const feeSchema = z.object({
  coa_id: reference("COA"),
  amount: number("Fee amount", 9_999_999_999_999_999, 2).min(-9_999_999_999_999_999, "Fee amount is too large").refine((n) => n !== 0, "Fee amount cannot be 0"),
  inc_cogs: z.boolean("In COGS must be true or false").default(false),
});

const list = <T extends z.ZodType>(item: T) =>
  z.array(item, "At least one item is required").min(1, "At least one item is required").max(MAX_ITEMS, `A PO can have at most ${MAX_ITEMS} items`);
const fees = z.array(feeSchema, "Invalid fees").max(MAX_FEES, `A PO can have at most ${MAX_FEES} other fees`).default([]);
const idrRate = (d: { currency: string; exchange_rate: number }) => d.currency !== "IDR" || d.exchange_rate === 1;
const IDR_RATE = "The exchange rate of IDR must be 1";
const versionSchema = z.object({ version: z.string("Version is required").regex(/^\d{1,18}$/, "Invalid version") });

export const createSchema = z.object({ ...headerFields, items: list(newItem), other_fees: fees }).refine(idrRate, IDR_RATE);
// Items already in the PO are sent with pod_id, new items with prd_id.
export const updateSchema = z
  .object({ ...headerFields, ...versionSchema.shape, items: list(z.looseObject({}, "Invalid item")), other_fees: fees })
  .refine(idrRate, IDR_RATE)
  .transform((d, ctx) => {
    const items = d.items.map((i) => {
      const parsed = (i.pod_id ? keptItem : newItem).safeParse(i);
      if (!parsed.success) ctx.addIssue(parsed.error.issues[0].message);
      return parsed.data!;
    });
    return { ...d, items };
  });
export const cancelSchema = reasonSchema.extend(versionSchema.shape);

const day = (label: string) => z.union([z.literal(""), date(label)], `${label} is not a valid date`).default("");
const choice = <const T extends string>(label: string, values: readonly T[]) => z.enum(["", ...values], `Invalid ${label}`).default("" as never);
export const listSchema = pageSchema.extend({
  status: choice("status", ["awaiting_receipt", "cancelled"]),
  payment_status: choice("payment status", ["unpaid", "partially_paid", "paid"]),
  purchase_type: choice("purchase type", PURCHASE_TYPES),
  from: day("From date"),
  to: day("To date"),
});

type Header = z.infer<z.ZodObject<typeof headerFields>>;
type ItemValues = z.infer<typeof itemFields>;
type NewItem = z.infer<typeof newItem>;
type KeptItem = z.infer<typeof keptItem>;
type Fee = z.infer<typeof feeSchema>;
type Changes = Record<string, { old: unknown; new: unknown }>;

// ---- Reading ----

// Every list, detail, and check uses these totals. Items are rounded one by one, so outstanding can reach exactly 0.
// A cancelled PO has nothing to pay. Status Received is added with the Goods Received module.
export const ORDERS = `
  select po.po_id, po.vendor_id, v.vendor_name, po.owner_id, o.name as owner_name, po.ship_to_id, s.address_name as ship_to_name,
         po.order_date, po.currency, po.exchange_rate, po.purchase_type, po.payment_method, po.remarks, po.created_by, po.created_at,
         i.pr_nos, i.item_names, case when i.active then 'awaiting_receipt' else 'cancelled' end as status,
         t.due, p.paid, t.due - p.paid as outstanding,
         case when t.due <= p.paid then 'paid' when p.paid = 0 then 'unpaid' else 'partially_paid' end as payment_status
  from inventory.purchase_order po
  join inventory.vendor v on v.vendor_id = po.vendor_id
  join inventory.owner o on o.owner_id = po.owner_id
  join inventory.ship_to s on s.ship_to_id = po.ship_to_id
  cross join lateral (
    select bool_or(pod.cancelled_at is null) as active, array_agg(distinct pr.pr_no) as pr_nos, array_agg(pod.item_name) as item_names,
           coalesce(sum(round(pod.qty * pod.unit_price, 2)) filter (where pod.cancelled_at is null), 0) as amount
    from inventory.purchase_order_detail pod
    join inventory.purchase_request_detail d on d.prd_id = pod.prd_id
    join inventory.purchase_request pr on pr.pr_id = d.pr_id
    where pod.po_id = po.po_id) i
  cross join lateral (select coalesce(sum(amount), 0) as amount from inventory.purchase_order_other_fee where po_id = po.po_id) f
  cross join lateral (select coalesce(sum(amount), 0) as paid from inventory.purchase_order_payment where po_id = po.po_id and cancelled_at is null) p
  cross join lateral (select case when i.active then i.amount + f.amount else 0 end as due) t`;

export const NEWEST_FIRST = "order_date desc, po_id desc";

export function listOrders(f: z.infer<typeof listSchema>) {
  const values: unknown[] = [f.q];
  const where = [contains("$1", "t.po_id", "t.vendor_name", "array_to_string(t.pr_nos, ' ')", "array_to_string(t.item_names, ' ')")];
  const add = (condition: string, value: string) => value && where.push(condition.replace("?", `$${values.push(value)}`));
  add("t.status = ?", f.status);
  add("t.payment_status = ? and t.status <> 'cancelled'", f.payment_status);
  add("t.purchase_type = ?", f.purchase_type);
  add("t.order_date >= ?::date", f.from);
  add("t.order_date <= ?::date", f.to);
  return pageOf(`select * from (${ORDERS}) t where ${where.join(" and ")}`, values, NEWEST_FIRST, f.page);
}

const note = (alias: string, user: string) =>
  `case when ${alias}.cancelled_at is not null then json_build_object('reason', ${alias}.cancel_reason, 'by', ${user}.employee_name, 'at', ${alias}.cancelled_at) end`;

export const PAYMENTS = `
  select p.payment_id, p.po_id, v.vendor_name, po.currency, p.cj_id, p.amount, p.payment_date, p.remarks,
         creator.employee_name as created_by, p.created_at, ${note("p", "canceller")} as cancelled
  from inventory.purchase_order_payment p
  join inventory.purchase_order po on po.po_id = p.po_id
  join inventory.vendor v on v.vendor_id = po.vendor_id
  join hr.users creator on creator.user_id = p.created_by
  left join hr.users canceller on canceller.user_id = p.cancelled_by`;

// The whole PO. Log entries of the items a PO started with are left out: they only repeat the item list.
export async function findOrder(poId: string) {
  const [order] = await jsonRows(
    `select t.po_id, t.vendor_id, t.vendor_name, t.owner_id, t.owner_name, t.ship_to_id, t.ship_to_name,
            t.order_date, t.currency, t.exchange_rate, t.purchase_type, t.payment_method, t.remarks, t.created_at,
            t.pr_nos, t.status, t.due, t.paid, t.outstanding, t.payment_status,
            u.employee_name as created_by, s.address as ship_to_address,
            (select max(log_id)::text from inventory.purchase_order_log where po_id = t.po_id) as version,
            json_build_object('address', v.address, 'contact_name', v.contact_name, 'phone', v.phone, 'email', v.email) as vendor,
            json_build_object('address', o.address, 'phone', o.phone, 'npwp', o.npwp) as owner,
            (select json_agg(json_build_object(
                      'pod_id', pod.pod_id, 'prd_id', pod.prd_id, 'pr_no', pr.pr_no, 'sku_id', pod.sku_id, 'coa_id', pod.coa_id, 'coa_name', c.name,
                      'item_name', pod.item_name, 'qty', pod.qty, 'unit', pod.unit, 'unit_price', pod.unit_price, 'remarks', pod.remarks,
                      'cancelled', ${note("pod", "canceller")}) order by added.log_id)
             from inventory.purchase_order_detail pod
             join inventory.purchase_request_detail d on d.prd_id = pod.prd_id
             join inventory.purchase_request pr on pr.pr_id = d.pr_id
             join finance.cost_of_accounting c on c.coa_id = pod.coa_id
             join inventory.purchase_order_log added on added.pod_id = pod.pod_id and added.action = 'create'
             left join hr.users canceller on canceller.user_id = pod.cancelled_by
             where pod.po_id = t.po_id) as items,
            coalesce((select json_agg(json_build_object('fee_id', f.fee_id, 'coa_id', f.coa_id, 'coa_name', c.name, 'amount', f.amount, 'inc_cogs', f.inc_cogs)
                                      order by f.amount < 0, f.coa_id, f.fee_id)
                      from inventory.purchase_order_other_fee f join finance.cost_of_accounting c on c.coa_id = f.coa_id
                      where f.po_id = t.po_id), '[]') as other_fees,
            coalesce((select json_agg(row_to_json(p) order by p.payment_date, p.created_at, p.payment_id) from (${PAYMENTS} where p.po_id = $1) p), '[]') as payments,
            (select json_agg(json_build_object('log_id', l.log_id, 'action', l.action,
                                               'subject', coalesce(pod.item_name, l.changes->'cj_id'->>'new', l.changes->'cj_id'->>'old'),
                                               'changes', l.changes, 'by', lu.employee_name, 'at', l.created_at) order by l.log_id desc)
             from inventory.purchase_order_log l
             join hr.users lu on lu.user_id = l.user_id
             left join inventory.purchase_order_detail pod on pod.pod_id = l.pod_id
             where l.po_id = t.po_id and not (l.action = 'create' and l.pod_id is not null and l.created_at = t.created_at)) as log
     from (${ORDERS} where po.po_id = $1) t
     join hr.users u on u.user_id = t.created_by
     join inventory.vendor v on v.vendor_id = t.vendor_id
     join inventory.owner o on o.owner_id = t.owner_id
     join inventory.ship_to s on s.ship_to_id = t.ship_to_id`,
    [poId],
  );
  if (!order) throw new Rejected(404, "Purchase order not found");
  return order;
}

export async function formOptions() {
  const [vendors, owners, shipTos, coas, skus] = await Promise.all([
    pool.query("select vendor_id, vendor_name from inventory.vendor where is_active order by lower(vendor_name), vendor_id"),
    pool.query("select owner_id, name from inventory.owner where is_active order by lower(name), owner_id"),
    pool.query("select ship_to_id, address_name, address from inventory.ship_to where is_active order by lower(address_name), ship_to_id"),
    pool.query("select coa_id, name, category_1, category_2, category_3 from finance.cost_of_accounting where is_active order by lower(name), coa_id"),
    pool.query("select sku_id, sku_name from inventory.sku where is_active order by sku_id"),
  ]);
  return { vendors: vendors.rows, owners: owners.rows, ship_tos: shipTos.rows, cost_of_accounting: coas.rows, skus: skus.rows };
}

// ---- Changing ----

// Must run in the same transaction as the change. podId is null when the PO itself, its fees, or a payment changed.
export async function addLog(client: PoolClient, poId: string, podId: string | null, action: string, changes: Changes, userId: string) {
  await client.query("insert into inventory.purchase_order_log (po_id, pod_id, action, changes, user_id) values ($1,$2,$3,$4,$5)", [
    poId, podId, action, JSON.stringify(changes), userId,
  ]);
}

export const asNew = (values: object): Changes => Object.fromEntries(Object.entries(values).map(([key, value]) => [key, { old: null, new: value }]));

// Only the fields that really change, with their old values.
function diff<T extends object>(before: T, after: T): Changes {
  return Object.fromEntries(
    (Object.keys(after) as (keyof T & string)[])
      .filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]))
      .map((key) => [key, { old: before[key], new: after[key] }]),
  );
}

const REFERENCES = {
  vendor: ["inventory.vendor", "vendor_id", "vendor_name"],
  owner: ["inventory.owner", "owner_id", "name"],
  "ship to": ["inventory.ship_to", "ship_to_id", "address_name"],
  COA: ["finance.cost_of_accounting", "coa_id", "name"],
  SKU: ["inventory.sku", "sku_id", "sku_name"],
};

// Names by id. Inactive data is refused, unless this PO already uses it.
async function namesOf(client: PoolClient, label: keyof typeof REFERENCES, ids: (string | null)[], used: (string | null)[] = []) {
  const [table, id, name] = REFERENCES[label];
  const wanted = [...new Set(ids.filter((x) => x !== null))];
  const { rows } = await client.query<{ id: string; name: string }>(
    `select ${id}::text as id, ${name} as name from ${table} where ${id}::text = any($1) and (is_active or ${id}::text = any($2))`,
    [wanted, used.filter((x) => x !== null)],
  );
  const names = new Map(rows.map((r) => [r.id, r.name]));
  const unknown = wanted.find((x) => !names.has(x));
  if (unknown !== undefined) throw new Rejected(400, `Unknown or inactive ${label}${label === "COA" || label === "SKU" ? ` ${unknown}` : ""}`);
  return names;
}

interface Saved {
  header: Header;
  items: (ItemValues & { pod_id: string; prd_id: string; cancelled: boolean })[];
  fees: Fee[];
}

// The values to save with the names of the master data, so the log can be read without looking up ids.
async function withNames(client: PoolClient, d: { header: Header; items: ItemValues[]; fees: Fee[] }, saved?: Saved) {
  const { header, items, fees } = d;
  const vendor = await namesOf(client, "vendor", [header.vendor_id], [saved?.header.vendor_id ?? null]);
  const owner = await namesOf(client, "owner", [header.owner_id], [saved?.header.owner_id ?? null]);
  const shipTo = await namesOf(client, "ship to", [header.ship_to_id], [saved?.header.ship_to_id ?? null]);
  const coa = await namesOf(client, "COA", [...items, ...fees].map((x) => x.coa_id), [...(saved?.items ?? []), ...(saved?.fees ?? [])].map((x) => x.coa_id));
  await namesOf(client, "SKU", items.map((i) => i.sku_id), saved?.items.map((i) => i.sku_id));
  return {
    header: { ...header, vendor_name: vendor.get(header.vendor_id), owner_name: owner.get(header.owner_id), ship_to_name: shipTo.get(header.ship_to_id) },
    item: (i: ItemValues) => ({ ...itemValues(i), coa_name: coa.get(i.coa_id) }),
    fees: sortFees(fees.map((f) => ({ coa_id: f.coa_id, coa_name: coa.get(f.coa_id), amount: f.amount, inc_cogs: f.inc_cogs }))),
  };
}

const pick = <T extends object, K extends keyof T>(from: T, keys: readonly K[]) => Object.fromEntries(keys.map((k) => [k, from[k]])) as Pick<T, K>;
const HEADER = Object.keys(headerFields) as (keyof Header)[];
const ITEM = Object.keys(itemFields.shape) as (keyof ItemValues)[];
const itemValues = (i: ItemValues) => pick(i, ITEM);
// A fixed order, so the same fees in another order are not seen as a change.
const sortFees = <T extends Fee>(list: T[]) => [...list].sort((a, b) => a.coa_id.localeCompare(b.coa_id) || a.amount - b.amount || Number(a.inc_cogs) - Number(b.inc_cogs));

async function insertItems(client: PoolClient, poId: string, items: NewItem[], named: (i: ItemValues) => object, userId: string) {
  for (const i of items) {
    const { rows } = await client.query<{ pod_id: string }>(
      `insert into inventory.purchase_order_detail (po_id, prd_id, ${ITEM.join(", ")}) values ($1,$2,${ITEM.map((_, n) => `$${n + 3}`).join(",")}) returning pod_id`,
      [poId, i.prd_id, ...ITEM.map((k) => i[k])],
    );
    await addLog(client, poId, rows[0].pod_id, "create", asNew(named(i)), userId);
  }
}

async function insertFees(client: PoolClient, poId: string, list: Fee[]) {
  for (const f of list) await client.query("insert into inventory.purchase_order_other_fee (po_id, coa_id, amount, inc_cogs) values ($1,$2,$3,$4)", [poId, f.coa_id, f.amount, f.inc_cogs]);
}

// Checks that new items can be ordered, and keeps it that way until the transaction ends.
async function claimItems(client: PoolClient, items: NewItem[]) {
  if (!items.length) return;
  if (new Set(items.map((i) => i.prd_id.toLowerCase())).size !== items.length) throw new Rejected(400, "An item can only be added once");
  for (const i of await lockRequestItems(client, items)) {
    const name = `${i.item_name} (${i.pr_no})`;
    if (i.unavailable) throw new Rejected(409, `${name} is marked as unavailable`);
    if (!i.same_decision) throw new Rejected(409, `${name} was just changed in its request. Remove it and add it again`);
  }
}

// Items that have arrived keep the unit they were received in, and are never ordered for less than what arrived.
async function checkReceived(client: PoolClient, items: { prd_id: string; qty: number; unit: string }[]) {
  const ordered = new Map(items.map((i) => [i.prd_id.toLowerCase(), i]));
  for (const r of await receivedItems(client, [...ordered.keys()])) {
    const { qty, unit } = ordered.get(r.prd_id)!;
    if (unit !== r.unit) throw new Rejected(409, `${r.label} has been received in ${r.unit}, so its unit must be ${r.unit}`);
    if (qty < r.received) throw new Rejected(409, `${r.label} already has ${r.received} ${r.unit} received, so its qty cannot be lower`);
  }
}

export async function totalsOf(client: PoolClient, poId: string): Promise<{ due: number; paid: number; outstanding: number }> {
  return (await jsonRows(`select due, paid, outstanding from (${ORDERS} where po.po_id = $1) t`, [poId], client))[0];
}

// Runs after the change and before the commit: a refused total undoes everything.
async function checkTotal(client: PoolClient, poId: string, negative: 400 | 409) {
  const { due, paid } = await totalsOf(client, poId);
  if (due < 0) throw new Rejected(negative, "The total cannot be negative");
  if (due < paid) throw new Rejected(409, "The total would be lower than the amount already paid. Cancel the payment first");
}

export async function createOrder(userId: string, d: z.infer<typeof createSchema>): Promise<string> {
  const header = pick(d, HEADER);
  return transaction(async (client) => {
    await claimItems(client, d.items);
    await checkReceived(client, d.items);
    const named = await withNames(client, { header, items: d.items, fees: d.other_fees });
    const { rows } = await client.query<{ po_id: string }>(
      `insert into inventory.purchase_order (${HEADER.join(", ")}, created_by) values (${HEADER.map((_, n) => `$${n + 1}`).join(",")},$${HEADER.length + 1}) returning po_id`,
      [...HEADER.map((k) => header[k]), userId],
    );
    const poId = rows[0].po_id;
    await addLog(client, poId, null, "create", asNew({ ...named.header, ...(named.fees.length && { other_fees: named.fees }) }), userId);
    await insertItems(client, poId, d.items, named.item, userId);
    await insertFees(client, poId, d.other_fees);
    await checkTotal(client, poId, 400);
    return poId;
  });
}

// Every change to a PO locks it first, so two changes always happen one after the other.
export async function lockOrder(client: PoolClient, poId: string) {
  const { rowCount } = await client.query("select 1 from inventory.purchase_order where po_id = $1 for update", [poId]);
  if (!rowCount) throw new Rejected(404, "Purchase order not found");
}

// Locks a PO for an edit or cancellation, and returns its latest saved values. The requests of its items and of the
// items being added are locked in one step: locking them in two steps could make two changes wait for each other.
async function openOrder(client: PoolClient, poId: string, version: string, added: NewItem[] = []): Promise<Saved> {
  await lockOrder(client, poId);
  const inPo = await client.query<{ prd_id: string }>("select prd_id from inventory.purchase_order_detail where po_id = $1 and cancelled_at is null", [poId]);
  await lockRequests(client, [...inPo.rows, ...added].map((i) => i.prd_id));
  const [header] = await jsonRows(
    `select ${HEADER.join(", ")}, (select max(log_id)::text from inventory.purchase_order_log where po_id = $1) as version
     from inventory.purchase_order where po_id = $1`, [poId], client);
  const items = await jsonRows(`select pod_id, prd_id, ${ITEM.join(", ")}, cancelled_at is not null as cancelled from inventory.purchase_order_detail where po_id = $1`, [poId], client);
  const fees = await jsonRows("select coa_id, amount, inc_cogs from inventory.purchase_order_other_fee where po_id = $1", [poId], client);
  if (header.version !== version) throw new Rejected(409, "This PO was just changed by someone else. Reload the page to see its latest version");
  if (items.every((i) => i.cancelled)) throw new Rejected(409, "This PO can no longer be changed");
  return { header: pick(header as Header, HEADER), items, fees };
}

export async function updateOrder(userId: string, poId: string, d: z.infer<typeof updateSchema>) {
  const header = pick(d, HEADER);
  const kept = d.items.filter((i): i is KeptItem => "pod_id" in i);
  const added = d.items.filter((i): i is NewItem => !("pod_id" in i));
  await transaction(async (client) => {
    const saved = await openOrder(client, poId, d.version, added);
    const active = saved.items.filter((i) => !i.cancelled);
    const sent = new Map(kept.map((i) => [i.pod_id.toLowerCase(), i]));
    // An item that is no longer needed is cancelled with a reason, never left out.
    if (sent.size !== kept.length || sent.size !== active.length || !active.every((i) => sent.has(i.pod_id)))
      throw new Rejected(400, "Send every active item of this PO once. Cancel an item that is no longer needed");
    await claimItems(client, added);
    await checkReceived(client, [...active.map((i) => ({ ...sent.get(i.pod_id)!, prd_id: i.prd_id })), ...added]);
    // Names of the old and the new values. Everything this PO already uses is allowed.
    const before = await withNames(client, saved, saved);
    const after = await withNames(client, { header, items: d.items, fees: d.other_fees }, { ...saved, items: active });

    const changes = diff<object>(before.header, after.header);
    if (JSON.stringify(before.fees) !== JSON.stringify(after.fees)) {
      changes.other_fees = { old: before.fees, new: after.fees };
      await client.query("delete from inventory.purchase_order_other_fee where po_id = $1", [poId]);
      await insertFees(client, poId, d.other_fees);
    }
    if (Object.keys(changes).length) {
      await client.query(`update inventory.purchase_order set ${HEADER.map((k, n) => `${k} = $${n + 2}`).join(", ")} where po_id = $1`, [poId, ...HEADER.map((k) => header[k])]);
      await addLog(client, poId, null, "edit", changes, userId);
    }
    for (const old of active) {
      const next = sent.get(old.pod_id)!;
      const itemChanges = diff<object>(before.item(old), after.item(next));
      if (!Object.keys(itemChanges).length) continue;
      await client.query(`update inventory.purchase_order_detail set ${ITEM.map((k, n) => `${k} = $${n + 2}`).join(", ")} where pod_id = $1`, [old.pod_id, ...ITEM.map((k) => next[k])]);
      await addLog(client, poId, old.pod_id, "edit", itemChanges, userId);
    }
    await insertItems(client, poId, added, after.item, userId);
    await checkTotal(client, poId, 400);
  });
}

// podId: one item. Without it, every active item, so the whole PO.
export async function cancelOrder(userId: string, poId: string, d: z.infer<typeof cancelSchema>, podId?: string) {
  await transaction(async (client) => {
    const { items } = await openOrder(client, poId, d.version);
    const chosen = podId ? items.filter((i) => i.pod_id === podId.toLowerCase()) : items.filter((i) => !i.cancelled);
    if (!chosen.length) throw new Rejected(404, "Item not found");
    if (chosen.some((i) => i.cancelled)) throw new Rejected(409, "This item has already been cancelled");
    const [arrived] = await receivedItems(client, chosen.map((i) => i.prd_id));
    if (arrived) throw new Rejected(409, `${arrived.label} has been received in ${arrived.gr_ids}. Void that record before cancelling`);
    for (const i of chosen) {
      await client.query("update inventory.purchase_order_detail set cancelled_by = $2, cancelled_at = now(), cancel_reason = $3 where pod_id = $1", [i.pod_id, userId, d.reason]);
      await addLog(client, poId, i.pod_id, "cancel", asNew({ cancel_reason: d.reason }), userId);
    }
    await checkTotal(client, poId, 409);
  });
}
