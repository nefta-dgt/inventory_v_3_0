import type { PoolClient } from "pg";
import { z } from "zod";
import { pool } from "../../core/db.js";

// Shared by the files of this section only. Sections do not import from each other.

export const PAGE_SIZE = 20;

// An error whose message may be shown to the user.
export class Rejected extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function parse<T extends z.ZodType>(schema: T, data: unknown): z.infer<T> {
  const parsed = schema.safeParse(data ?? {});
  if (!parsed.success) throw new Rejected(400, parsed.error.issues[0]?.message ?? "Invalid data");
  return parsed.data;
}

// True when one of the columns contains the text of this parameter. strpos instead of LIKE, so % and _ are ordinary characters.
export const contains = (param: string, ...columns: string[]) => `strpos(lower(concat_ws(' ', ${columns.join(", ")})), lower(${param})) > 0`;

// Rows as JSON made by the database: quantities are numbers, dates stay yyyy-mm-dd, and times keep their microseconds.
export async function jsonRows(sql: string, values: unknown[] = []) {
  const { rows } = await pool.query(`select row_to_json(t) as row from (${sql}) t`, values);
  return rows.map((r) => r.row);
}

// orderBy must end with a unique column, so no row is repeated or skipped between pages.
export async function pageOf(sql: string, values: unknown[], orderBy: string, page: number) {
  const [rows, count] = await Promise.all([
    jsonRows(`select * from (${sql}) s order by ${orderBy} limit ${PAGE_SIZE} offset ${(page - 1) * PAGE_SIZE}`, values),
    pool.query<{ n: number }>(`select count(*)::int as n from (${sql}) s`, values),
  ]);
  return { rows, total: count.rows[0].n };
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
