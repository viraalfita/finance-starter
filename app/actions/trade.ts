"use server";
import { z } from "zod";
import { act } from "@/lib/action";
import { tx } from "@/lib/db";
import { FormState, nominal, tanggal, zodError } from "@/lib/form";
import { deleteDoc, deletePayment, deleteReceipt, deleteReturn, Kind, saveDoc, savePayment, saveReceipt, saveReturn } from "@/lib/trade";

const PATH: Record<Kind, string> = { sale: "/sales", purchase: "/purchases" };

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim() || null;

const docSchema = z.object({
  date: tanggal,
  contactId: z.coerce.number().int().positive().nullable(),
  payCoaId: z.coerce.number().int().positive().nullable(),
  note: z.string().max(255).nullable(),
  items: z
    .array(z.object({ productId: z.coerce.number().int().positive("pilih produk"), qty: nominal, price: nominal }))
    .min(1, "minimal satu barang"),
});

export async function saveDocAction(kind: Kind, id: number | null, _prev: FormState, fd: FormData): Promise<FormState> {
  let items: unknown;
  try {
    items = JSON.parse(String(fd.get("items") ?? "[]"));
  } catch {
    return { error: "Daftar barang tidak terbaca" };
  }
  const p = docSchema.safeParse({ date: str(fd, "date"), contactId: str(fd, "contactId"), payCoaId: str(fd, "payCoaId"), note: str(fd, "note"), items });
  if (!p.success) return { error: zodError(p.error) };
  return act(() => tx((c) => saveDoc(c, kind, id, p.data)), (newId) => `${PATH[kind]}/${newId}`);
}

export async function deleteDocAction(kind: Kind, id: number, _prev: FormState): Promise<FormState> {
  return act(() => tx((c) => deleteDoc(c, kind, id)), PATH[kind]);
}

// Form penerimaan & retur: satu input per baris barang, bernama qty_<id baris>. String = pesan error.
function readQty(fd: FormData) {
  const date = tanggal.safeParse(fd.get("date"));
  if (!date.success) return "Tanggal wajib diisi";
  const items: { itemId: number; qty: string }[] = [];
  for (const [k, v] of fd.entries()) {
    if (!k.startsWith("qty_") || !String(v).trim()) continue;
    const qty = nominal.safeParse(String(v));
    if (!qty.success) return "Qty harus angka";
    items.push({ itemId: Number(k.slice(4)), qty: qty.data });
  }
  return { date: date.data, note: str(fd, "note"), items };
}

export async function saveReceiptAction(purchaseId: number, _prev: FormState, fd: FormData): Promise<FormState> {
  const input = readQty(fd);
  if (typeof input === "string") return { error: input };
  return act(() => tx((c) => saveReceipt(c, purchaseId, input)), `/purchases/${purchaseId}`);
}

export async function deleteReceiptAction(id: number, purchaseId: number, _prev: FormState): Promise<FormState> {
  return act(() => tx((c) => deleteReceipt(c, id)), `/purchases/${purchaseId}`);
}

export async function saveReturnAction(kind: Kind, docId: number, _prev: FormState, fd: FormData): Promise<FormState> {
  const input = readQty(fd);
  if (typeof input === "string") return { error: input };
  return act(() => tx((c) => saveReturn(c, kind, docId, input)), `${PATH[kind]}/${docId}`);
}

export async function deleteReturnAction(id: number, kind: Kind, docId: number, _prev: FormState): Promise<FormState> {
  return act(() => tx((c) => deleteReturn(c, id)), `${PATH[kind]}/${docId}`);
}

const paymentSchema = z.object({ date: tanggal, coaId: z.coerce.number().int().positive("pilih akun"), amount: nominal, note: z.string().max(255).nullable() });

export async function savePaymentAction(kind: Kind, docId: number, _prev: FormState, fd: FormData): Promise<FormState> {
  const p = paymentSchema.safeParse({ date: fd.get("date"), coaId: fd.get("coaId"), amount: fd.get("amount"), note: str(fd, "note") });
  if (!p.success) return { error: zodError(p.error) };
  return act(() => tx((c) => savePayment(c, kind, docId, p.data)), `${PATH[kind]}/${docId}`);
}

export async function deletePaymentAction(id: number, kind: Kind, docId: number, _prev: FormState): Promise<FormState> {
  return act(() => tx((c) => deletePayment(c, id)), `${PATH[kind]}/${docId}`);
}
