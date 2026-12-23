import { Decimal } from "decimal.js";
import { PoolConnection } from "mysql2/promise";
import { exec, one, rows } from "@/lib/db";
import { assetLines, deleteJournal, depreciationLines, postJournal } from "@/lib/journal";
import { money, toDb } from "@/lib/money";

type Asset = { date: string; cost: Decimal.Value; residual: Decimal.Value; life_months: number };
export type AssetInput = {
  name: string;
  date: string;
  cost: string;
  residual: string;
  lifeMonths: number;
  assetCoaId: number;
  accumCoaId: number;
  expenseCoaId: number;
  payCoaId: number | null;
};

const monthIndex = (ym: string) => Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7));

export function depreciationFor(a: Asset, month: string): Decimal {
  const i = monthIndex(month) - monthIndex(a.date.slice(0, 7));
  if (i < 0 || i >= a.life_months) return new Decimal(0);
  const base = money(a.cost).minus(money(a.residual));
  const monthly = base.div(a.life_months).toDecimalPlaces(2, Decimal.ROUND_DOWN);
  return i === a.life_months - 1 ? base.minus(monthly.times(a.life_months - 1)) : monthly;
}

export async function hasDepreciation(c: PoolConnection, id: number): Promise<boolean> {
  return !!(await one("SELECT 1 FROM depreciation WHERE asset_id = ? LIMIT 1", [id], c));
}

export async function saveAsset(c: PoolConnection, id: number | null, a: AssetInput): Promise<number> {
  // Angka aset yang sudah disusutkan dikunci, supaya jurnal penyusutan lama tetap benar.
  if (id && (await hasDepreciation(c, id))) throw new Error("Aset sudah disusutkan: hanya nama yang bisa diubah");
  if (!money(a.cost).gt(0)) throw new Error("Harga perolehan harus lebih dari 0");
  if (money(a.residual).isNegative() || money(a.residual).gte(money(a.cost))) throw new Error("Nilai residu harus di antara 0 dan harga perolehan");
  if (!(a.lifeMonths > 0)) throw new Error("Umur manfaat minimal 1 bulan");
  if (a.payCoaId && !(await one("SELECT 1 FROM coa WHERE id = ? AND is_cash = 1", [a.payCoaId], c))) throw new Error("Akun pembayar harus kas/bank");

  const v = [a.name, a.date, toDb(a.cost), toDb(a.residual), a.lifeMonths, a.assetCoaId, a.accumCoaId, a.expenseCoaId, a.payCoaId];
  if (id) {
    await exec(
      "UPDATE assets SET name = ?, date = ?, cost = ?, residual = ?, life_months = ?, asset_coa_id = ?, accum_coa_id = ?, expense_coa_id = ?, pay_coa_id = ? WHERE id = ?",
      [...v, id],
      c,
    );
  } else {
    id = (await exec("INSERT INTO assets (name, date, cost, residual, life_months, asset_coa_id, accum_coa_id, expense_coa_id, pay_coa_id) VALUES (?)", [v], c)).insertId;
  }
  if (a.payCoaId) {
    await postJournal(c, { date: a.date, description: `Pembelian aset: ${a.name}`, sourceType: "asset", sourceId: id, lines: assetLines(a.assetCoaId, a.payCoaId, a.cost) });
  } else {
    await deleteJournal(c, "asset", id);
  }
  return id;
}

export async function deleteAsset(c: PoolConnection, id: number): Promise<void> {
  if (await hasDepreciation(c, id)) throw new Error("Aset sudah disusutkan. Batalkan penyusutannya dulu.");
  await deleteJournal(c, "asset", id);
  await exec("DELETE FROM assets WHERE id = ?", [id], c);
}

/** Aman diulang: tiap aset per bulan hanya sekali (UNIQUE asset_id + month). */
export async function runDepreciation(c: PoolConnection, month: string): Promise<number> {
  const list = await rows<Asset & { id: number; name: string; accum_coa_id: number; expense_coa_id: number }>(
    "SELECT id, name, date, cost, residual, life_months, accum_coa_id, expense_coa_id FROM assets WHERE date <= LAST_DAY(?)",
    [`${month}-01`],
    c,
  );
  let n = 0;
  for (const a of list) {
    const amount = depreciationFor(a, month);
    if (amount.isZero()) continue;
    const r = await exec("INSERT IGNORE INTO depreciation (asset_id, month, amount) VALUES (?, ?, ?)", [a.id, month, toDb(amount)], c);
    if (!r.affectedRows) continue;
    const last = await one<{ d: string }>("SELECT LAST_DAY(?) AS d", [`${month}-01`], c);
    await postJournal(c, {
      date: last!.d,
      description: `Penyusutan ${a.name} ${month}`,
      sourceType: "depreciation",
      sourceId: r.insertId,
      lines: depreciationLines(a.accum_coa_id, a.expense_coa_id, amount),
    });
    n++;
  }
  return n;
}

export async function cancelDepreciation(c: PoolConnection, month: string): Promise<void> {
  for (const d of await rows<{ id: number }>("SELECT id FROM depreciation WHERE month = ?", [month], c)) {
    await deleteJournal(c, "depreciation", d.id);
    await exec("DELETE FROM depreciation WHERE id = ?", [d.id], c);
  }
}
