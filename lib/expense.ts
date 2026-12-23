import { PoolConnection } from "mysql2/promise";
import { exec } from "@/lib/db";
import { deleteJournal, expenseLines, postJournal } from "@/lib/journal";
import { money, toDb } from "@/lib/money";

type ExpenseInput = {
  date: string;
  coaId: number;
  payCoaId: number;
  amount: string;
  description: string;
};

export async function saveExpense(c: PoolConnection, id: number | null, e: ExpenseInput): Promise<number> {
  if (!money(e.amount).gt(0)) throw new Error("Nominal harus lebih dari 0");
  if (e.coaId === e.payCoaId) throw new Error("Akun beban dan akun pembayar tidak boleh sama");
  const vals = [e.date, e.coaId, e.payCoaId, toDb(e.amount), e.description];
  if (id) {
    const r = await exec(
      "UPDATE expenses SET date = ?, coa_id = ?, pay_coa_id = ?, amount = ?, description = ? WHERE id = ?",
      [...vals, id],
      c,
    );
    if (!r.affectedRows) throw new Error("Beban tidak ditemukan");
  } else {
    const r = await exec(
      "INSERT INTO expenses (date, coa_id, pay_coa_id, amount, description) VALUES (?, ?, ?, ?, ?)",
      vals,
      c,
    );
    id = r.insertId;
  }
  await postJournal(c, {
    date: e.date,
    description: `Beban: ${e.description}`,
    sourceType: "expense",
    sourceId: id,
    lines: expenseLines(e.coaId, e.payCoaId, e.amount),
  });
  return id;
}

export async function deleteExpense(c: PoolConnection, id: number): Promise<void> {
  await deleteJournal(c, "expense", id);
  await exec("DELETE FROM expenses WHERE id = ?", [id], c);
}
