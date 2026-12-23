import { createHash } from "node:crypto";
import { PoolConnection } from "mysql2/promise";
import { Conn, exec, one, pool, rows } from "@/lib/db";
import { deleteJournal, mutationLines, postJournal } from "@/lib/journal";
import { money } from "@/lib/money";

export type MutationRow = { date: string; description: string; amount: string };

function splitLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (const ch of line) {
    if (ch === '"') quoted = !quoted;
    else if (ch === sep && !quoted) {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  return [...out, cur.trim()];
}

function parseDate(v: string): string | null {
  const m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/) ?? v.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
  if (!m) return null;
  const [y, mo, d] = m[1].length === 4 ? [m[1], m[2], m[3]] : [m[3], m[2], m[1]];
  const iso = `${y}-${mo}-${d}`;
  const t = new Date(`${iso}T00:00:00Z`);
  return !isNaN(t.getTime()) && t.toISOString().slice(0, 10) === iso ? iso : null;
}

const NUM = /^\d[\d.,]*$/;

/** CSV umum rekening koran: tanggal, keterangan, debit (keluar), kredit (masuk). Pemisah ; atau , */
export function parseCsv(text: string): MutationRow[] {
  const sep = text.includes(";") ? ";" : ",";
  const out: MutationRow[] = [];
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return;
    const [tgl = "", description = "", debit = "", kredit = ""] = splitLine(line, sep);
    if (i === 0 && !/\d/.test(tgl)) return;
    const date = parseDate(tgl);
    const ok = date && description && (debit || kredit) && [debit, kredit].every((v) => !v || NUM.test(v));
    if (!ok) throw new Error(`CSV baris ${i + 1} tidak terbaca: "${line.slice(0, 60)}"`);
    out.push({ date: date!, description: description.slice(0, 255), amount: money(kredit).minus(money(debit)).toFixed(2) });
  });
  return out;
}

// Baris kembar di satu file (mis. dua biaya admin sama) dibedakan urutannya; impor ulang file yang sama menghasilkan kunci yang sama.
export function rowKeys(coaId: number, list: MutationRow[]): string[] {
  const seen = new Map<string, number>();
  return list.map((r) => {
    const base = `${coaId}|${r.date}|${r.description}|${r.amount}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return createHash("sha1").update(`${base}|${n}`).digest("hex");
  });
}

export async function importMutations(c: PoolConnection, coaId: number, list: MutationRow[]): Promise<number> {
  if (!(await one("SELECT 1 FROM coa WHERE id = ? AND is_cash = 1", [coaId], c))) throw new Error("Pilih akun kas/bank");
  const keys = rowKeys(coaId, list);
  let added = 0;
  for (const [i, r] of list.entries()) {
    const res = await exec(
      "INSERT IGNORE INTO bank_mutations (coa_id, date, description, amount, row_key) VALUES (?, ?, ?, ?, ?)",
      [coaId, r.date, r.description, r.amount, keys[i]],
      c,
    );
    added += res.affectedRows;
  }
  return added;
}

type Mutation = { id: number; coa_id: number; date: string; amount: string; payment_id: number | null; expense_id: number | null; contra_coa_id: number | null };
export type Candidate = { type: "payment" | "expense"; id: number; date: string; label: string };

async function getMutation(c: Conn, id: number): Promise<Mutation> {
  const m = await one<Mutation>("SELECT id, coa_id, date, amount, payment_id, expense_id, contra_coa_id FROM bank_mutations WHERE id = ?", [id], c);
  if (!m) throw new Error("Mutasi tidak ditemukan");
  return m;
}

/** Pembayaran/beban di akun yang sama, nominal sama, ±7 hari, belum jadi bukti mutasi lain. */
export async function candidates(id: number, c: Conn = pool()): Promise<Candidate[]> {
  const m = await getMutation(c, id);
  const amt = money(m.amount);
  const args = [m.coa_id, amt.abs().toFixed(2), m.date, m.date];
  const near = "BETWEEN DATE_SUB(?, INTERVAL 7 DAY) AND DATE_ADD(?, INTERVAL 7 DAY)";
  const payments = await rows<Candidate>(
    `SELECT 'payment' AS type, p.id, p.date, CONCAT('Pembayaran ', COALESCE(s.number, po.number)) AS label
       FROM payments p LEFT JOIN sales s ON p.kind = 'sale' AND s.id = p.doc_id
       LEFT JOIN purchases po ON p.kind = 'purchase' AND po.id = p.doc_id
      WHERE p.kind = ? AND p.coa_id = ? AND p.amount = ? AND p.date ${near}
        AND NOT EXISTS (SELECT 1 FROM bank_mutations b WHERE b.payment_id = p.id)`,
    [amt.gt(0) ? "sale" : "purchase", ...args],
    c,
  );
  if (amt.gt(0)) return payments;
  const expenses = await rows<Candidate>(
    `SELECT 'expense' AS type, e.id, e.date, CONCAT('Beban: ', e.description) AS label FROM expenses e
      WHERE e.pay_coa_id = ? AND e.amount = ? AND e.date ${near}
        AND NOT EXISTS (SELECT 1 FROM bank_mutations b WHERE b.expense_id = e.id)`,
    args,
    c,
  );
  return [...payments, ...expenses];
}

export async function linkMutation(c: PoolConnection, id: number, target: Pick<Candidate, "type" | "id">): Promise<void> {
  const m = await getMutation(c, id);
  if (m.payment_id || m.expense_id || m.contra_coa_id) throw new Error("Mutasi sudah dicocokkan/dibukukan. Lepas dulu.");
  if (!(await candidates(id, c)).some((x) => x.type === target.type && x.id === target.id))
    throw new Error("Transaksi tidak cocok dengan mutasi ini (akun, nominal, atau tanggal beda)");
  await exec(`UPDATE bank_mutations SET ${target.type}_id = ? WHERE id = ?`, [target.id, id], c);
}

export async function bookMutation(c: PoolConnection, id: number, contraCoaId: number, description: string): Promise<void> {
  const m = await getMutation(c, id);
  if (m.payment_id || m.expense_id || m.contra_coa_id) throw new Error("Mutasi sudah dicocokkan/dibukukan. Lepas dulu.");
  if (contraCoaId === m.coa_id) throw new Error("Akun lawan tidak boleh akun bank yang sama");
  await exec("UPDATE bank_mutations SET contra_coa_id = ? WHERE id = ?", [contraCoaId, id], c);
  await postJournal(c, {
    date: m.date,
    description: `Mutasi bank: ${description}`,
    sourceType: "mutation",
    sourceId: id,
    lines: mutationLines(m.coa_id, contraCoaId, m.amount),
  });
}

export async function unlinkMutation(c: PoolConnection, id: number): Promise<void> {
  await exec("UPDATE bank_mutations SET payment_id = NULL, expense_id = NULL, contra_coa_id = NULL WHERE id = ?", [id], c);
  await deleteJournal(c, "mutation", id);
}

export async function deleteMutation(c: PoolConnection, id: number): Promise<void> {
  await deleteJournal(c, "mutation", id);
  await exec("DELETE FROM bank_mutations WHERE id = ?", [id], c);
}
