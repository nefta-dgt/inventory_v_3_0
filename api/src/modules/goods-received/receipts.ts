import type { PoolClient } from "pg";
import { pool } from "../../core/db.js";
import { claimItems, lockRequests } from "./items.js";
import type { ReceivedItem } from "./items.js";
import { MAX_PHOTOS, TOO_MANY, withFiles } from "./photos.js";
import type { NewPhoto } from "./photos.js";
import { contains, jsonRows, pageOf, Rejected, transaction } from "./shared.js";

// GRC: one goods received record, which is one delivery. It is never edited: a wrong one is voided and recorded again.

const NOT_FOUND = "Goods received record not found";

// Name and unit come from the request item, and the PO is the one the item is in now.
const RECEIPTS = `
  select gr.gr_id, gr.vendor_id, v.vendor_name, gr.received_date, gr.delivery_note_no, gr.remarks,
         creator.employee_name as created_by, gr.created_at,
         case when gr.voided_at is not null then json_build_object('by', voider.employee_name, 'at', gr.voided_at, 'reason', gr.void_reason) end as voided,
         i.items, i.search_text,
         coalesce((select json_agg(json_build_object('photo_id', p.photo_id) order by p.created_at, p.photo_id)
                   from inventory.goods_received_photo p where p.gr_id = gr.gr_id), '[]') as photos
  from inventory.goods_received gr
  join hr.users creator on creator.user_id = gr.created_by
  left join hr.users voider on voider.user_id = gr.voided_by
  left join inventory.vendor v on v.vendor_id = gr.vendor_id
  cross join lateral (
    select json_agg(json_build_object('grd_id', grd.grd_id, 'prd_id', grd.prd_id, 'pr_no', pr.pr_no, 'po_id', pod.po_id, 'item_name', d.item_name,
                                      'qty', grd.qty, 'unit', d.unit, 'remarks', grd.remarks) order by pr.pr_no, d.item_name, grd.grd_id) as items,
           string_agg(concat_ws(' ', pr.pr_no, pod.po_id, d.item_name), ' ') as search_text
    from inventory.goods_received_detail grd
    join inventory.purchase_request_detail d on d.prd_id = grd.prd_id
    join inventory.purchase_request pr on pr.pr_id = d.pr_id
    left join inventory.purchase_order_detail pod on pod.prd_id = d.prd_id and pod.cancelled_at is null
    where grd.gr_id = gr.gr_id) i`;
const COLUMNS = "gr_id, vendor_id, vendor_name, received_date, delivery_note_no, remarks, created_by, created_at, voided, items, photos";

export interface ReceiptFilter {
  q: string;
  status: "" | "active" | "voided";
  from: string;
  to: string;
  page: number;
}

export function listReceipts(f: ReceiptFilter) {
  const values: unknown[] = [f.q];
  const where = [contains("$1", "gr_id", "delivery_note_no", "vendor_name", "search_text")];
  if (f.status) where.push(f.status === "voided" ? "voided is not null" : "voided is null");
  if (f.from) where.push(`received_date >= $${values.push(f.from)}::date`);
  if (f.to) where.push(`received_date <= $${values.push(f.to)}::date`);
  return pageOf(`select ${COLUMNS} from (${RECEIPTS}) r where ${where.join(" and ")}`, values, "received_date desc, gr_id desc", f.page);
}

export async function findReceipt(grId: string) {
  const [receipt] = await jsonRows(`select ${COLUMNS} from (${RECEIPTS} where gr.gr_id = $1) r`, [grId]);
  if (!receipt) throw new Rejected(404, NOT_FOUND);
  return receipt;
}

export async function photoFile(photoId: string): Promise<string> {
  const { rows } = await pool.query<{ file: string }>("select file from inventory.goods_received_photo where photo_id = $1", [photoId]);
  if (!rows[0]) throw new Rejected(404, "Photo not found");
  return rows[0].file;
}

async function insertPhotos(client: PoolClient, grId: string, photos: NewPhoto[], userId: string) {
  // One by one with the current time, so photos keep the order in which they were chosen.
  for (const p of photos)
    await client.query("insert into inventory.goods_received_photo (gr_id, file, created_by, created_at) values ($1,$2,$3,clock_timestamp())", [grId, p.file, userId]);
}

export interface NewReceipt {
  vendor_id: string | null;
  received_date: string;
  delivery_note_no: string | null;
  remarks: string | null;
  items: ReceivedItem[];
}

export function createReceipt(userId: string, d: NewReceipt, photos: NewPhoto[]): Promise<string> {
  return withFiles(photos, () =>
    transaction(async (client) => {
      await claimItems(client, d.items, d.vendor_id);
      const { rows } = await client.query<{ gr_id: string }>(
        `insert into inventory.goods_received (vendor_id, received_date, delivery_note_no, remarks, created_by)
         values ($1,$2,$3,$4,$5) returning gr_id`,
        [d.vendor_id, d.received_date, d.delivery_note_no, d.remarks, userId],
      );
      const grId = rows[0].gr_id;
      for (const i of d.items)
        await client.query("insert into inventory.goods_received_detail (gr_id, prd_id, qty, remarks) values ($1,$2,$3,$4)", [grId, i.prd_id, i.qty, i.remarks]);
      await insertPhotos(client, grId, photos, userId);
      return grId;
    }),
  );
}

// Every change to a GRC locks it first, so two changes always happen one after the other.
async function lockReceipt(client: PoolClient, grId: string, whenVoided: string) {
  const { rows } = await client.query<{ voided: boolean }>(
    "select voided_at is not null as voided from inventory.goods_received where gr_id = $1 for update",
    [grId],
  );
  if (!rows[0]) throw new Rejected(404, NOT_FOUND);
  if (rows[0].voided) throw new Rejected(409, whenVoided);
}

export function addPhotos(userId: string, grId: string, photos: NewPhoto[]) {
  return withFiles(photos, () =>
    transaction(async (client) => {
      await lockReceipt(client, grId, "Photos cannot be added to a voided GRC");
      const { rows } = await client.query<{ n: number }>("select count(*)::int as n from inventory.goods_received_photo where gr_id = $1", [grId]);
      if (rows[0].n + photos.length > MAX_PHOTOS) throw new Rejected(400, TOO_MANY);
      await insertPhotos(client, grId, photos, userId);
    }),
  );
}

// The whole GRC. Its quantities become waiting again, because only GRCs that are not voided are counted.
export function voidReceipt(userId: string, grId: string, reason: string) {
  return transaction(async (client) => {
    await lockReceipt(client, grId, "This GRC has already been voided");
    const { rows } = await client.query<{ prd_id: string }>("select prd_id from inventory.goods_received_detail where gr_id = $1", [grId]);
    await lockRequests(client, rows.map((r) => r.prd_id));
    await client.query("update inventory.goods_received set voided_by = $2, voided_at = now(), void_reason = $3 where gr_id = $1", [grId, userId, reason]);
  });
}
