import { Decimal } from "decimal.js";

Decimal.set({ precision: 30, rounding: Decimal.ROUND_HALF_UP });

export function money(v: unknown): Decimal {
  if (v === null || v === undefined || v === "") return new Decimal(0);
  if (v instanceof Decimal) return v;
  if (typeof v === "number") return Number.isFinite(v) ? new Decimal(v) : new Decimal(0);
  let s = String(v).trim().replace(/\s|Rp/gi, "");
  // Satu koma tanpa titik ("250000,00", "1,5") = koma desimal ala ekspor bank Indonesia.
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) || /^-?\d+,\d+$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/,/g, "");
  if (s === "" || isNaN(Number(s))) return new Decimal(0);
  return new Decimal(s);
}

export function sum(vals: unknown[]): Decimal {
  return vals.reduce<Decimal>((acc, v) => acc.plus(money(v)), new Decimal(0));
}

export function toDb(v: unknown): string {
  return money(v).toFixed(2);
}

export function rupiah(v: unknown): string {
  const d = money(v);
  const neg = d.isNegative();
  const [int, frac] = d.abs().toFixed(2).split(".");
  const body = int.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (frac === "00" ? "" : "," + frac);
  return (neg ? "-Rp " : "Rp ") + body;
}

export function angka(v: unknown): string {
  return rupiah(v).replace(/^(-?)Rp /, "$1");
}
