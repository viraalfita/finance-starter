import { z } from "zod";
import { money } from "@/lib/money";

export type FormState = { error?: string } | undefined;

// "75.000" harus jadi 75 ribu, bukan 75 — angka dari form selalu lewat sini.
export const nominal = z
  .string()
  .trim()
  .regex(/^(Rp\s?)?\d[\d.,]*$/i, "harus angka")
  .transform((v) => money(v).toFixed(2));

export const tanggal = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "format tanggal salah");

const DB_ERROR: Record<string, string> = {
  ER_DUP_ENTRY: "Data dengan kode/nomor yang sama sudah ada",
  ER_ROW_IS_REFERENCED_2: "Data ini masih dipakai transaksi lain, tidak bisa dihapus",
};

export function errorMessage(e: unknown): string {
  const code = (e as { code?: string } | null)?.code;
  return (code && DB_ERROR[code]) || (e instanceof Error ? e.message : String(e));
}

const LABEL: Record<string, string> = {
  date: "Tanggal",
  paidDate: "Tanggal lunas",
  items: "Barang",
  productId: "Produk",
  qty: "Qty",
  price: "Harga",
  cost: "Harga pokok",
  amount: "Nominal",
  coaId: "Akun beban",
  payCoaId: "Akun pembayar",
  description: "Keterangan",
  name: "Nama",
  unit: "Satuan",
  code: "Kode",
};

export function zodError(err: z.ZodError): string {
  const { path, message } = err.issues[0];
  const field = [...path].reverse().find((p): p is string => typeof p === "string") ?? "";
  const row = path.find((p) => typeof p === "number");
  return `${LABEL[field] ?? (field || "Isian")}${row === undefined ? "" : ` baris ${Number(row) + 1}`}: ${message}`;
}

export function idParam(v: string): number {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : 0;
}
