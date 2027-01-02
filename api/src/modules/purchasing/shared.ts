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

export const text = (label: string, max: number) =>
  z.string(`${label} is required`).trim().min(1, `${label} is required`).max(max, `${label} is too long`);
// Empty text is saved as null.
export const optionalText = (label: string, max: number) =>
  z.string(`${label} must be text`).trim().max(max, `${label} is too long`).nullish().transform((v) => v || null);
// The limits match the numeric columns in the database.
export const number = (label: string, max: number, decimals: number) =>
  z
    .number(`${label} must be a number`)
    .max(max, `${label} is too large`)
    .refine((n) => Number(n.toFixed(decimals)) === n, `${label} can have at most ${decimals} decimals`);
export const date = (label: string) =>
  z.iso.date(`${label} is not a valid date`).refine((d) => d >= "2000-01-01", `${label} is not a valid date`);

export const reasonSchema = z.object({ reason: text("Reason", 2000) });
export const pageSchema = z.object({
  q: z.string("Invalid search text").trim().max(200, "Search text is too long").default(""),
  page: z.coerce.number("Invalid page").int("Invalid page").min(1, "Invalid page").max(1_000_000, "Invalid page").default(1),
});

// An id that is not a UUID cannot exist.
export function uuidParam(value: unknown, missing: string): string {
  const id = z.uuid().safeParse(value);
  if (!id.success) throw new Rejected(404, missing);
  return id.data;
}

// True when one of the columns contains the text of this parameter. strpos instead of LIKE, so % and _ are ordinary characters.
export const contains = (param: string, ...columns: string[]) => `strpos(lower(concat_ws(' ', ${columns.join(", ")})), lower(${param})) > 0`;

// Rows as JSON made by the database: amounts are numbers, dates stay yyyy-mm-dd, and times keep their microseconds.
export async function jsonRows(sql: string, values: unknown[] = [], db: Pick<PoolClient, "query"> = pool) {
  const { rows } = await db.query(`select row_to_json(t) as row from (${sql}) t`, values);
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
