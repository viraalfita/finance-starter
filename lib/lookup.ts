import { rows } from "@/lib/db";

export type CoaOpt = { id: number; code: string; name: string; type: string; is_cash: number };
export type ContactOpt = { id: number; name: string };
export type ProductOpt = { id: number; sku: string; name: string; unit: string; price: string; cost: string; stock: string };

export const coaOptions = (where = "1=1") =>
  rows<CoaOpt>(`SELECT id, code, name, type, is_cash FROM coa WHERE is_active = 1 AND ${where} ORDER BY code`);

export const cashAccounts = () => coaOptions("is_cash = 1");
export const expenseAccounts = () => coaOptions("type = 'beban'");

export const contactOptions = (type: "pelanggan" | "vendor") =>
  rows<ContactOpt>("SELECT id, name FROM contacts WHERE type = ? ORDER BY name", [type]);

export const productOptions = () =>
  rows<ProductOpt>("SELECT id, sku, name, unit, price, cost, stock FROM products ORDER BY name");
