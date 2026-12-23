import { describe, expect, it } from "vitest";
import { Decimal } from "decimal.js";
import { labaRugiFrom, neracaFrom, normalBalance, Saldo } from "@/lib/reports";

const s = (type: Saldo["type"], amount: number): Saldo => ({ id: 0, code: "", name: type, type, amount: new Decimal(amount) });

describe("laporan", () => {
  it("saldo normal", () => {
    expect(normalBalance("aset", 100, 30).toNumber()).toBe(70);
    expect(normalBalance("pendapatan", 30, 100).toNumber()).toBe(70);
  });

  it("neraca seimbang dengan laba berjalan", () => {
    // Modal 1000 kas; jual 300 tunai (HPP 0); beban 100 tunai → kas 1200.
    const saldo = [s("aset", 1200), s("ekuitas", 1000), s("pendapatan", 300), s("beban", 100)];
    expect(labaRugiFrom(saldo).laba.toNumber()).toBe(200);
    const n = neracaFrom(saldo);
    expect(n.totalAset.toNumber()).toBe(1200);
    expect(n.totalPasiva.toNumber()).toBe(1200);
  });
});
