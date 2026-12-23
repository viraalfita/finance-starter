"use server";
import { act } from "@/lib/action";
import { tx } from "@/lib/db";
import { FormState, nominal, tanggal } from "@/lib/form";
import { saveOpening } from "@/lib/opening";

// Form saldo awal: d_<coa>, c_<coa>, qty_<produk>, cost_<produk>.
export async function saveOpeningAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const date = tanggal.safeParse(fd.get("date"));
  if (!date.success) return { error: "Tanggal saldo awal wajib diisi" };
  const val = (k: string) => {
    const v = String(fd.get(k) ?? "").trim();
    const n = nominal.safeParse(v || "0");
    if (!n.success) throw new Error(`Angka tidak valid: "${v}"`);
    return n.data;
  };
  const ids = (prefix: string) => [...fd.keys()].filter((k) => k.startsWith(prefix)).map((k) => Number(k.slice(prefix.length)));
  let input;
  try {
    input = {
      date: date.data,
      accounts: ids("d_").map((id) => ({ coaId: id, debit: val(`d_${id}`), credit: val(`c_${id}`) })),
      stock: ids("qty_").map((id) => ({ productId: id, qty: val(`qty_${id}`), cost: val(`cost_${id}`) })),
    };
  } catch (e) {
    return { error: (e as Error).message };
  }
  return act(() => tx((c) => saveOpening(c, input)), "/opening");
}
