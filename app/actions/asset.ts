"use server";
import { z } from "zod";
import { act } from "@/lib/action";
import { cancelDepreciation, deleteAsset, hasDepreciation, runDepreciation, saveAsset } from "@/lib/asset";
import { exec, tx } from "@/lib/db";
import { FormState, nominal, tanggal, zodError } from "@/lib/form";

const id = z.coerce.number().int().positive("pilih akun");
const schema = z.object({
  name: z.string().trim().min(1, "wajib diisi").max(150),
  date: tanggal,
  cost: nominal,
  residual: nominal,
  lifeMonths: z.coerce.number().int().positive("minimal 1"),
  assetCoaId: id,
  accumCoaId: id,
  expenseCoaId: id,
  payCoaId: z.coerce.number().int().positive().nullable(),
});

export async function saveAssetAction(assetId: number | null, _prev: FormState, fd: FormData): Promise<FormState> {
  if (assetId && (await tx((c) => hasDepreciation(c, assetId)))) {
    const name = schema.shape.name.safeParse(fd.get("name"));
    if (!name.success) return { error: "Nama aset wajib diisi" };
    return act(() => exec("UPDATE assets SET name = ? WHERE id = ?", [name.data, assetId]), "/assets");
  }
  const p = schema.safeParse({ ...Object.fromEntries(fd), residual: fd.get("residual") || "0", payCoaId: fd.get("payCoaId") || null });
  if (!p.success) return { error: zodError(p.error) };
  return act(() => tx((c) => saveAsset(c, assetId, p.data)), "/assets");
}

export async function deleteAssetAction(assetId: number, _prev: FormState): Promise<FormState> {
  return act(() => tx((c) => deleteAsset(c, assetId)), "/assets");
}

const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "pilih bulan");

export async function runDepreciationAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const m = month.safeParse(fd.get("month"));
  if (!m.success) return { error: "Pilih bulan" };
  return act(() => tx((c) => runDepreciation(c, m.data)), `/assets?bulan=${m.data}`);
}

export async function cancelDepreciationAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const m = month.safeParse(fd.get("month"));
  if (!m.success) return { error: "Pilih bulan" };
  return act(() => tx((c) => cancelDepreciation(c, m.data)), `/assets?bulan=${m.data}`);
}
