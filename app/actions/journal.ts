"use server";
import { act } from "@/lib/action";
import { exec, one, tx } from "@/lib/db";
import { FormState } from "@/lib/form";
import { Line, postManual } from "@/lib/journal";
import { money } from "@/lib/money";

export async function saveManualJournalAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const date = String(fd.get("date") ?? "");
  const description = String(fd.get("description") ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Tanggal wajib diisi" };
  if (!description) return { error: "Keterangan wajib diisi" };
  let lines: Line[];
  try {
    const raw = JSON.parse(String(fd.get("lines") ?? "[]")) as { coaId: string; debit: string; credit: string; memo: string }[];
    lines = raw
      .filter((l) => Number(l.coaId))
      .map((l) => ({ coaId: Number(l.coaId), debit: money(l.debit), credit: money(l.credit), memo: l.memo || undefined }));
  } catch {
    return { error: "Baris jurnal tidak terbaca" };
  }
  return act(() => tx((c) => postManual(c, date, description, lines)), `/journal?bulan=${date.slice(0, 7)}`);
}

export async function deleteManualJournalAction(id: number, _prev: FormState): Promise<FormState> {
  return act(async () => {
    const e = await one<{ source_type: string }>("SELECT source_type FROM journal_entries WHERE id = ?", [id]);
    if (e?.source_type !== "manual") throw new Error("Jurnal otomatis hanya bisa diubah lewat transaksinya");
    await exec("DELETE FROM journal_entries WHERE id = ?", [id]);
  }, "/journal");
}
