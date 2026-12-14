import type { PoolClient } from "pg";

// Aturan kode sama dengan pratinjau di web/src/pages/assets/data.ts.
function singkat(nama: string, taken: string[]): string {
  const letters = nama.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const base = (letters[0] ?? "X") + letters.slice(1).replace(/[AIUEO]/g, "");
  let kode = (base + letters).slice(0, 3).padEnd(3, "X");
  let n = 2;
  while (taken.includes(kode)) kode = kode.slice(0, 2) + n++;
  return kode;
}

interface Kategori {
  kode: string;
  nama: string;
}

const match = (list: Kategori[], text: string) => {
  const t = text.toLowerCase();
  return list.find((k) => k.kode.toLowerCase() === t || k.nama.toLowerCase() === t);
};

// Cocokkan teks ke kategori yang ada; kalau belum ada, buat. Panggil di dalam transaksi yang sudah dikunci.
export async function resolveKategori(c: PoolClient, text1: string, text2: string) {
  const all1 = (await c.query<Kategori>("select kode, nama from assets.kategori_1")).rows;
  let k1 = match(all1, text1)?.kode;
  if (!k1) {
    k1 = singkat(text1, all1.map((k) => k.kode));
    await c.query("insert into assets.kategori_1 (kode, nama) values ($1, $2)", [k1, text1]);
  }
  const all2 = (await c.query<Kategori>("select kode, nama from assets.kategori_2 where kategori_1 = $1", [k1])).rows;
  let k2 = match(all2, text2)?.kode;
  if (!k2) {
    k2 = singkat(text2, all2.map((k) => k.kode));
    await c.query("insert into assets.kategori_2 (kategori_1, kode, nama) values ($1, $2, $3)", [k1, k2, text2]);
  }
  return { k1, k2 };
}

// Nomor urut per pasangan kode: KODE1-KODE2-001.
export async function nextSkuId(c: PoolClient, k1: string, k2: string): Promise<string> {
  const prefix = `${k1}-${k2}-`;
  const { rows } = await c.query<{ last: number }>(
    `select coalesce(max(substr(sku_id, length($1) + 1)::int), 0) as last
     from assets.sku_assets
     where starts_with(sku_id, $1) and substr(sku_id, length($1) + 1) ~ '^[0-9]+$'`,
    [prefix],
  );
  return prefix + String(rows[0].last + 1).padStart(3, "0");
}
