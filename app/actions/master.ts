"use server";
import { z } from "zod";
import { exec, tx } from "@/lib/db";
import { act } from "@/lib/action";
import { FormState, nominal, zodError } from "@/lib/form";
import { MAPPING_KEYS } from "@/lib/journal";

const opsional = z
  .string()
  .trim()
  .max(255)
  .transform((v) => (v === "" ? null : v));

const productSchema = z.object({
  sku: z.string().trim().min(1, "wajib diisi").max(50),
  name: z.string().trim().min(1, "wajib diisi").max(150),
  unit: z.string().trim().min(1, "wajib diisi").max(20),
  price: nominal,
  cost: nominal,
});

export async function saveProductAction(id: number | null, _prev: FormState, fd: FormData): Promise<FormState> {
  const p = productSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: zodError(p.error) };
  const v = [p.data.sku, p.data.name, p.data.unit, p.data.price, p.data.cost];
  return act(
    () =>
      id
        ? exec("UPDATE products SET sku = ?, name = ?, unit = ?, price = ?, cost = ? WHERE id = ?", [...v, id])
        : exec("INSERT INTO products (sku, name, unit, price, cost) VALUES (?, ?, ?, ?, ?)", v),
    "/products",
  );
}

export async function deleteProductAction(id: number, _prev: FormState): Promise<FormState> {
  return act(() => exec("DELETE FROM products WHERE id = ?", [id]), "/products");
}

const contactSchema = z.object({
  type: z.enum(["pelanggan", "vendor"]),
  name: z.string().trim().min(1, "wajib diisi").max(150),
  phone: opsional,
  email: opsional,
  address: opsional,
});

export async function saveContactAction(id: number | null, _prev: FormState, fd: FormData): Promise<FormState> {
  const p = contactSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: zodError(p.error) };
  const v = [p.data.type, p.data.name, p.data.phone, p.data.email, p.data.address];
  return act(
    () =>
      id
        ? exec("UPDATE contacts SET type = ?, name = ?, phone = ?, email = ?, address = ? WHERE id = ?", [...v, id])
        : exec("INSERT INTO contacts (type, name, phone, email, address) VALUES (?, ?, ?, ?, ?)", v),
    `/contacts?tipe=${p.data.type}`,
  );
}

export async function deleteContactAction(id: number, _prev: FormState): Promise<FormState> {
  return act(() => exec("DELETE FROM contacts WHERE id = ?", [id]), "/contacts");
}

const coaSchema = z.object({
  code: z.string().trim().min(1, "wajib diisi").max(20),
  name: z.string().trim().min(1, "wajib diisi").max(120),
  type: z.enum(["aset", "kewajiban", "ekuitas", "pendapatan", "beban"]),
  is_cash: z.literal("1").optional(),
  is_active: z.literal("1").optional(),
});

export async function saveCoaAction(id: number | null, _prev: FormState, fd: FormData): Promise<FormState> {
  const p = coaSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: zodError(p.error) };
  const isCash = p.data.is_cash && p.data.type === "aset" ? 1 : 0;
  const v = [p.data.code, p.data.name, p.data.type, isCash];
  return act(
    () =>
      id
        ? exec("UPDATE coa SET code = ?, name = ?, type = ?, is_cash = ?, is_active = ? WHERE id = ?", [...v, p.data.is_active ? 1 : 0, id])
        : exec("INSERT INTO coa (code, name, type, is_cash) VALUES (?, ?, ?, ?)", v),
    "/coa",
  );
}

export async function deleteCoaAction(id: number, _prev: FormState): Promise<FormState> {
  return act(() => exec("DELETE FROM coa WHERE id = ?", [id]), "/coa");
}

export async function saveMappingAction(_prev: FormState, fd: FormData): Promise<FormState> {
  return act(
    () =>
      tx(async (c) => {
        for (const k of MAPPING_KEYS) {
          const id = Number(fd.get(k));
          if (!id) throw new Error(`Akun "${k}" wajib dipilih`);
          await exec("INSERT INTO account_mapping (`key`, coa_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE coa_id = VALUES(coa_id)", [k, id], c);
        }
      }),
    "/coa",
  );
}
