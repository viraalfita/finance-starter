"use server";
import { z } from "zod";
import { act } from "@/lib/action";
import { bookMutation, deleteMutation, importMutations, linkMutation, parseCsv, unlinkMutation } from "@/lib/bank";
import { one, tx } from "@/lib/db";
import { FormState, nominal, tanggal, zodError } from "@/lib/form";

const back = (coaId: number, month: string) => `/bank?akun=${coaId}&bulan=${month}`;

export async function importAction(coaId: number, _prev: FormState, fd: FormData): Promise<FormState> {
  const file = fd.get("file");
  const text = file instanceof File && file.size ? await file.text() : String(fd.get("text") ?? "");
  if (!text.trim()) return { error: "Pilih file CSV atau tempel isinya" };
  let list;
  try {
    list = parseCsv(text);
  } catch (e) {
    return { error: (e as Error).message };
  }
  if (!list.length) return { error: "Tidak ada baris mutasi di file" };
  return act(() => tx((c) => importMutations(c, coaId, list)), back(coaId, list[0].date.slice(0, 7)));
}

const manualSchema = z.object({ date: tanggal, description: z.string().trim().min(1, "wajib diisi").max(255), amount: nominal, arah: z.enum(["masuk", "keluar"]) });

export async function addMutationAction(coaId: number, _prev: FormState, fd: FormData): Promise<FormState> {
  const p = manualSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: zodError(p.error) };
  const amount = p.data.arah === "keluar" ? `-${p.data.amount}` : p.data.amount;
  return act(() => tx((c) => importMutations(c, coaId, [{ date: p.data.date, description: p.data.description, amount }])), back(coaId, p.data.date.slice(0, 7)));
}

async function backOf(id: number): Promise<string> {
  const m = await one<{ coa_id: number; date: string }>("SELECT coa_id, date FROM bank_mutations WHERE id = ?", [id]);
  return m ? back(m.coa_id, m.date.slice(0, 7)) : "/bank";
}

export async function matchAction(id: number, _prev: FormState, fd: FormData): Promise<FormState> {
  const to = await backOf(id);
  const [type, target] = String(fd.get("target") ?? "").split(":");
  const contra = Number(fd.get("contraCoaId"));
  if (type === "payment" || type === "expense") return act(() => tx((c) => linkMutation(c, id, { type, id: Number(target) })), to);
  if (contra) return act(() => tx((c) => bookMutation(c, id, contra, String(fd.get("description") ?? ""))), to);
  return { error: "Pilih transaksi yang cocok atau akun untuk membukukan" };
}

export async function unlinkAction(id: number, _prev: FormState): Promise<FormState> {
  const to = await backOf(id);
  return act(() => tx((c) => unlinkMutation(c, id)), to);
}

export async function deleteMutationAction(id: number, _prev: FormState): Promise<FormState> {
  const to = await backOf(id);
  return act(() => tx((c) => deleteMutation(c, id)), to);
}
