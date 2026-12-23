import { Decimal } from "decimal.js";
import { rows } from "@/lib/db";
import { money } from "@/lib/money";

type CoaType = "aset" | "kewajiban" | "ekuitas" | "pendapatan" | "beban";
export type Saldo = { id: number; code: string; name: string; type: CoaType; amount: Decimal };

export function normalBalance(type: CoaType, debit: Decimal.Value, credit: Decimal.Value): Decimal {
  const d = money(debit);
  const c = money(credit);
  return type === "aset" || type === "beban" ? d.minus(c) : c.minus(d);
}

async function balances(from: string | null, to: string): Promise<Saldo[]> {
  const r = await rows<{ id: number; code: string; name: string; type: CoaType; d: string; c: string }>(
    `SELECT a.id, a.code, a.name, a.type, SUM(l.debit) AS d, SUM(l.credit) AS c
       FROM journal_lines l
       JOIN journal_entries e ON e.id = l.entry_id
       JOIN coa a ON a.id = l.coa_id
      WHERE e.date <= ? ${from ? "AND e.date >= ?" : ""}
      GROUP BY a.id, a.code, a.name, a.type
      ORDER BY a.code`,
    from ? [to, from] : [to],
  );
  return r
    .map((x) => ({ id: x.id, code: x.code, name: x.name, type: x.type, amount: normalBalance(x.type, x.d, x.c) }))
    .filter((x) => !x.amount.isZero());
}

const total = (xs: Saldo[]) => xs.reduce((a, x) => a.plus(x.amount), new Decimal(0));

type LabaRugi = { pendapatan: Saldo[]; beban: Saldo[]; totalPendapatan: Decimal; totalBeban: Decimal; laba: Decimal };

export function labaRugiFrom(saldo: Saldo[]): LabaRugi {
  const pendapatan = saldo.filter((x) => x.type === "pendapatan");
  const beban = saldo.filter((x) => x.type === "beban");
  const totalPendapatan = total(pendapatan);
  const totalBeban = total(beban);
  return { pendapatan, beban, totalPendapatan, totalBeban, laba: totalPendapatan.minus(totalBeban) };
}

export async function labaRugi(from: string, to: string): Promise<LabaRugi> {
  return labaRugiFrom(await balances(from, to));
}

export type Neraca = {
  aset: Saldo[];
  kewajiban: Saldo[];
  ekuitas: Saldo[];
  labaBerjalan: Decimal;
  totalAset: Decimal;
  totalKewajiban: Decimal;
  totalEkuitas: Decimal;
  totalPasiva: Decimal;
};

export function neracaFrom(saldo: Saldo[]): Neraca {
  const aset = saldo.filter((x) => x.type === "aset");
  const kewajiban = saldo.filter((x) => x.type === "kewajiban");
  const ekuitas = saldo.filter((x) => x.type === "ekuitas");
  const labaBerjalan = labaRugiFrom(saldo).laba;
  const totalKewajiban = total(kewajiban);
  const totalEkuitas = total(ekuitas).plus(labaBerjalan);
  return {
    aset,
    kewajiban,
    ekuitas,
    labaBerjalan,
    totalAset: total(aset),
    totalKewajiban,
    totalEkuitas,
    totalPasiva: totalKewajiban.plus(totalEkuitas),
  };
}

export async function neraca(asOf: string): Promise<Neraca> {
  return neracaFrom(await balances(null, asOf));
}
