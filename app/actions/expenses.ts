"use server";
import { z } from "zod";
import { tx } from "@/lib/db";
import { deleteExpense, saveExpense } from "@/lib/expense";
import { act } from "@/lib/action";
import { FormState, nominal, tanggal, zodError } from "@/lib/form";

const schema = z.object({
  date: tanggal,
  coaId: z.coerce.number().int().positive("pilih akun beban"),
  payCoaId: z.coerce.number().int().positive("pilih akun pembayar"),
  amount: nominal,
  description: z.string().trim().min(1, "wajib diisi").max(255),
});

export async function saveExpenseAction(id: number | null, _prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = schema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: zodError(parsed.error) };
  return act(() => tx((c) => saveExpense(c, id, parsed.data)), "/expenses");
}

export async function deleteExpenseAction(id: number, _prev: FormState): Promise<FormState> {
  return act(() => tx((c) => deleteExpense(c, id)), "/expenses");
}
