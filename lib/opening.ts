import { Decimal } from "decimal.js";
import { PoolConnection } from "mysql2/promise";
import { exec, one, rows } from "@/lib/db";
import { getMapping, openingLines, postJournal } from "@/lib/journal";
import { money, toDb } from "@/lib/money";
import { moveStock, recalcCost } from "@/lib/trade";

export type OpeningInput = {
  date: string;
  accounts: { coaId: number; debit: string; credit: string }[];
  stock: { productId: number; qty: string; cost: string }[];
};

export async function openingDate(): Promise<string | null> {
  return (await one<{ date: string }>("SELECT date FROM journal_entries WHERE source_type = 'opening'"))?.date ?? null;
}

// Satu jurnal ('opening', 1); disimpan ulang = ditimpa. Persediaan berasal dari stok awal, selisih ke Modal.
export async function saveOpening(c: PoolConnection, o: OpeningInput): Promise<void> {
  const m = await getMapping(c);
  const accounts = o.accounts.filter((a) => money(a.debit).gt(0) || money(a.credit).gt(0));
  if (accounts.some((a) => a.coaId === m.persediaan)) throw new Error("Saldo Persediaan diisi lewat stok awal per produk");
  if (accounts.some((a) => money(a.debit).gt(0) && money(a.credit).gt(0))) throw new Error("Satu akun hanya boleh berisi debit ATAU kredit");

  const stock = o.stock.filter((s) => money(s.qty).gt(0));
  const old = await rows<{ product_id: number; qty: string }>("SELECT product_id, qty FROM opening_stock FOR UPDATE", [], c);
  const delta = new Map<number, Decimal>();
  for (const s of old) delta.set(s.product_id, money(s.qty).negated());
  for (const s of stock) delta.set(s.productId, (delta.get(s.productId) ?? new Decimal(0)).plus(money(s.qty)));

  await exec("DELETE FROM opening_balances", [], c);
  await exec("DELETE FROM opening_stock", [], c);
  for (const a of accounts) await exec("INSERT INTO opening_balances (coa_id, debit, credit) VALUES (?, ?, ?)", [a.coaId, toDb(a.debit), toDb(a.credit)], c);
  for (const s of stock) await exec("INSERT INTO opening_stock (product_id, qty, cost) VALUES (?, ?, ?)", [s.productId, toDb(s.qty), toDb(s.cost)], c);
  for (const [pid, d] of delta) {
    if (!d.isZero()) await moveStock(c, pid, d);
    await recalcCost(c, pid);
  }

  const stockValue = stock.reduce((a, s) => a.plus(money(s.qty).times(money(s.cost))), new Decimal(0));
  const lines = accounts.map((a) => ({ coaId: a.coaId, debit: money(a.debit), credit: money(a.credit) }));
  await postJournal(c, { date: o.date, description: "Saldo awal", sourceType: "opening", sourceId: 1, lines: openingLines(m, lines, stockValue) });
}
