import type { PoolClient } from "pg";
import { pool } from "./db.js";

type Queryable = Pick<PoolClient, "query"> | typeof pool;

// Nomor berurutan dari sequence Postgres, format "<PREFIX>-000001".
// Sequence harus schema-qualified (mis. "inventory.po_id_seq").
export async function generateId(
  client: Queryable,
  prefix: string,
  seqName: string,
  pad = 6,
): Promise<string> {
  const { rows } = await client.query<{ n: string }>("select nextval($1) as n", [seqName]);
  return `${prefix}-${rows[0].n.padStart(pad, "0")}`;
}
