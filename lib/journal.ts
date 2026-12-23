import { Decimal } from "decimal.js";
import { Conn, exec, rows } from "@/lib/db";
import { money, toDb } from "@/lib/money";

export type Line = { coaId: number; debit: Decimal; credit: Decimal; memo?: string };

export const MAPPING_KEYS = ["piutang", "persediaan", "utang", "pendapatan", "hpp", "retur_penjualan", "modal"] as const;
type MappingKey = (typeof MAPPING_KEYS)[number];
export type Mapping = Record<MappingKey, number>;

export const MAPPING_LABEL: Record<MappingKey, string> = {
  piutang: "Piutang usaha",
  persediaan: "Persediaan barang",
  utang: "Utang usaha",
  pendapatan: "Pendapatan penjualan",
  hpp: "Harga pokok penjualan (HPP)",
  retur_penjualan: "Retur penjualan",
  modal: "Modal (penyeimbang saldo awal)",
};

const D = (coaId: number, v: Decimal.Value): Line => ({ coaId, debit: money(v), credit: new Decimal(0) });
const C = (coaId: number, v: Decimal.Value): Line => ({ coaId, debit: new Decimal(0), credit: money(v) });

export function saleLines(m: Mapping, total: Decimal.Value, cost: Decimal.Value): Line[] {
  return [D(m.piutang, total), C(m.pendapatan, total), D(m.hpp, cost), C(m.persediaan, cost)];
}

export function paymentLines(m: Mapping, kind: "sale" | "purchase", cashCoa: number, amount: Decimal.Value): Line[] {
  return kind === "sale" ? [D(cashCoa, amount), C(m.piutang, amount)] : [D(m.utang, amount), C(cashCoa, amount)];
}

export function receiptLines(m: Mapping, value: Decimal.Value): Line[] {
  return [D(m.persediaan, value), C(m.utang, value)];
}

export function saleReturnLines(m: Mapping, value: Decimal.Value, cost: Decimal.Value): Line[] {
  return [D(m.retur_penjualan, value), C(m.piutang, value), D(m.persediaan, cost), C(m.hpp, cost)];
}

export function purchaseReturnLines(m: Mapping, value: Decimal.Value): Line[] {
  return [D(m.utang, value), C(m.persediaan, value)];
}

// amount bertanda: + uang masuk ke bank, − keluar.
export function mutationLines(bankCoa: number, contraCoa: number, amount: Decimal.Value): Line[] {
  const a = money(amount);
  return a.isNegative() ? [D(contraCoa, a.abs()), C(bankCoa, a.abs())] : [D(bankCoa, a), C(contraCoa, a)];
}

export function openingLines(m: Mapping, accounts: Line[], stockValue: Decimal.Value): Line[] {
  const lines = [...accounts, D(m.persediaan, stockValue)];
  const diff = lines.reduce((a, l) => a.plus(l.debit).minus(l.credit), new Decimal(0));
  return [...lines, diff.isNegative() ? D(m.modal, diff.abs()) : C(m.modal, diff)];
}

export function assetLines(assetCoa: number, payCoa: number, cost: Decimal.Value): Line[] {
  return [D(assetCoa, cost), C(payCoa, cost)];
}

export function depreciationLines(accumCoa: number, expenseCoa: number, amount: Decimal.Value): Line[] {
  return [D(expenseCoa, amount), C(accumCoa, amount)];
}

export function expenseLines(expenseCoa: number, payCoa: number, amount: Decimal.Value): Line[] {
  return [D(expenseCoa, amount), C(payCoa, amount)];
}

export function cleanLines(lines: Line[]): Line[] {
  const out = lines.filter((l) => !l.debit.isZero() || !l.credit.isZero());
  for (const l of out) {
    if (l.debit.isNegative() || l.credit.isNegative()) throw new Error("Nominal jurnal tidak boleh minus");
    if (!l.debit.isZero() && !l.credit.isZero()) throw new Error("Satu baris jurnal hanya boleh debit ATAU kredit");
  }
  const d = out.reduce((a, l) => a.plus(l.debit), new Decimal(0));
  const c = out.reduce((a, l) => a.plus(l.credit), new Decimal(0));
  if (!d.equals(c)) throw new Error(`Jurnal tidak balance: debit ${d.toFixed(2)} ≠ kredit ${c.toFixed(2)}`);
  return out;
}

export async function getMapping(c?: Conn): Promise<Mapping> {
  const r = await rows<{ key: MappingKey; coa_id: number }>("SELECT `key`, coa_id FROM account_mapping", [], c);
  const m = Object.fromEntries(r.map((x) => [x.key, x.coa_id])) as Partial<Mapping>;
  const kurang = MAPPING_KEYS.filter((k) => !m[k]);
  if (kurang.length) throw new Error(`Akun bawaan belum diatur: ${kurang.join(", ")} (halaman COA)`);
  return m as Mapping;
}

export async function postJournal(
  c: Conn,
  p: { date: string; description: string; sourceType: string; sourceId: number; lines: Line[] },
): Promise<void> {
  // Timpa, jangan tambah: menyimpan ulang transaksi tidak boleh menggandakan jurnal.
  await deleteJournal(c, p.sourceType, p.sourceId);
  const lines = cleanLines(p.lines);
  if (!lines.length) return;
  await insertEntry(c, p.date, p.description, p.sourceType, p.sourceId, lines);
}

export async function deleteJournal(c: Conn, sourceType: string, sourceId: number): Promise<void> {
  await exec("DELETE FROM journal_entries WHERE source_type = ? AND source_id = ?", [sourceType, sourceId], c);
}

export async function postManual(c: Conn, date: string, description: string, lines: Line[]): Promise<number> {
  const clean = cleanLines(lines);
  if (clean.length < 2) throw new Error("Jurnal minimal 2 baris dengan nominal");
  return insertEntry(c, date, description, "manual", null, clean);
}

async function insertEntry(
  c: Conn,
  date: string,
  description: string,
  sourceType: string,
  sourceId: number | null,
  lines: Line[],
): Promise<number> {
  const r = await exec(
    "INSERT INTO journal_entries (date, description, source_type, source_id) VALUES (?, ?, ?, ?)",
    [date, description, sourceType, sourceId],
    c,
  );
  await exec(
    "INSERT INTO journal_lines (entry_id, coa_id, debit, credit, memo) VALUES ?",
    [lines.map((l) => [r.insertId, l.coaId, toDb(l.debit), toDb(l.credit), l.memo ?? null])],
    c,
  );
  return r.insertId;
}

export const SOURCE_LABEL: Record<string, string> = {
  manual: "Manual",
  opening: "Saldo awal",
  sale: "Penjualan",
  receipt: "Penerimaan barang",
  payment: "Pembayaran",
  return: "Retur",
  expense: "Beban",
  mutation: "Mutasi bank",
  asset: "Pembelian aset",
  depreciation: "Penyusutan",
};

// Halaman asal tiap jurnal; pembayaran, retur & penerimaan menunjuk ke dokumen induknya.
// CHAR(63) = '?': tanda tanya literal akan dibaca mysql2 sebagai placeholder.
export const SOURCE_HREF_SQL = `CASE e.source_type
  WHEN 'sale' THEN CONCAT('/sales/', e.source_id)
  WHEN 'expense' THEN CONCAT('/expenses/', e.source_id)
  WHEN 'receipt' THEN (SELECT CONCAT('/purchases/', purchase_id) FROM receipts WHERE id = e.source_id)
  WHEN 'payment' THEN (SELECT CONCAT(IF(kind = 'sale', '/sales/', '/purchases/'), doc_id) FROM payments WHERE id = e.source_id)
  WHEN 'return' THEN (SELECT CONCAT(IF(kind = 'sale', '/sales/', '/purchases/'), doc_id) FROM returns WHERE id = e.source_id)
  WHEN 'mutation' THEN (SELECT CONCAT('/bank', CHAR(63 USING utf8mb4), 'akun=', coa_id, '&bulan=', DATE_FORMAT(date, '%Y-%m')) FROM bank_mutations WHERE id = e.source_id)
  WHEN 'opening' THEN '/opening'
  WHEN 'asset' THEN CONCAT('/assets/', e.source_id)
  WHEN 'depreciation' THEN (SELECT CONCAT('/assets/', asset_id) FROM depreciation WHERE id = e.source_id)
END`;
