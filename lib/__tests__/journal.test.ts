import { describe, expect, it } from "vitest";
import { Decimal } from "decimal.js";
import {
  assetLines,
  cleanLines,
  depreciationLines,
  expenseLines,
  Line,
  Mapping,
  mutationLines,
  openingLines,
  paymentLines,
  purchaseReturnLines,
  receiptLines,
  saleLines,
  saleReturnLines,
} from "@/lib/journal";

const m: Mapping = { piutang: 2, persediaan: 3, utang: 4, pendapatan: 5, hpp: 6, retur_penjualan: 7, modal: 8 };
const KAS = 1;
const net = (lines: Line[], coa: number) =>
  cleanLines(lines)
    .filter((l) => l.coaId === coa)
    .reduce((a, l) => a.plus(l.debit).minus(l.credit), new Decimal(0))
    .toFixed(2);

describe("bentuk jurnal otomatis", () => {
  it("jual lalu dibayar: piutang nol, kas masuk", () => {
    const lines = [...saleLines(m, "150000", "90000"), ...paymentLines(m, "sale", KAS, "150000")];
    expect(net(lines, m.piutang)).toBe("0.00");
    expect(net(lines, KAS)).toBe("150000.00");
    expect(net(lines, m.hpp)).toBe("90000.00");
  });

  it("jual tanpa harga pokok: baris HPP dibuang", () => {
    expect(cleanLines(saleLines(m, "1000", "0"))).toHaveLength(2);
  });

  it("penerimaan lalu dibayar: utang nol, persediaan naik", () => {
    const lines = [...receiptLines(m, "500000.50"), ...paymentLines(m, "purchase", KAS, "500000.50")];
    expect(net(lines, m.utang)).toBe("0.00");
    expect(net(lines, m.persediaan)).toBe("500000.50");
    expect(net(lines, KAS)).toBe("-500000.50");
  });

  it("retur jual membalik pendapatan lewat akun retur & HPP", () => {
    const lines = saleReturnLines(m, "30000", "18000");
    expect(net(lines, m.retur_penjualan)).toBe("30000.00");
    expect(net(lines, m.piutang)).toBe("-30000.00");
    expect(net(lines, m.persediaan)).toBe("18000.00");
    expect(net(lines, m.hpp)).toBe("-18000.00");
  });

  it("retur beli: utang & persediaan turun", () => {
    const lines = purchaseReturnLines(m, "40000");
    expect(net(lines, m.utang)).toBe("40000.00");
    expect(net(lines, m.persediaan)).toBe("-40000.00");
  });

  it("beban: debit akun beban, kredit akun pembayar", () => {
    const [d, c] = expenseLines(10, KAS, "25000");
    expect([d.coaId, d.debit.toFixed(0), c.coaId, c.credit.toFixed(0)]).toEqual([10, "25000", KAS, "25000"]);
  });

  it("mutasi keluar: debit lawan, kredit bank; masuk sebaliknya", () => {
    expect(net(mutationLines(KAS, 9, "-25000"), 9)).toBe("25000.00");
    expect(net(mutationLines(KAS, 9, "-25000"), KAS)).toBe("-25000.00");
    expect(net(mutationLines(KAS, 9, "12000"), KAS)).toBe("12000.00");
  });

  it("saldo awal: selisih masuk ke modal", () => {
    const acc: Line[] = [
      { coaId: KAS, debit: new Decimal(100), credit: new Decimal(0) },
      { coaId: m.utang, debit: new Decimal(0), credit: new Decimal(20) },
    ];
    const lines = openingLines(m, acc, "50");
    expect(net(lines, m.persediaan)).toBe("50.00");
    expect(net(lines, m.modal)).toBe("-130.00");
  });

  it("saldo awal yang sudah balance tidak menyentuh modal", () => {
    const acc: Line[] = [
      { coaId: KAS, debit: new Decimal(100), credit: new Decimal(0) },
      { coaId: m.utang, debit: new Decimal(0), credit: new Decimal(100) },
    ];
    expect(net(openingLines(m, acc, "0"), m.modal)).toBe("0.00");
  });

  it("perolehan aset & penyusutan", () => {
    expect(net(assetLines(20, KAS, "12000000"), 20)).toBe("12000000.00");
    const d = depreciationLines(21, 22, "1000000");
    expect(net(d, 22)).toBe("1000000.00");
    expect(net(d, 21)).toBe("-1000000.00");
  });

  it("menolak jurnal tidak balance", () => {
    const bad = [
      { coaId: 1, debit: new Decimal(100), credit: new Decimal(0) },
      { coaId: 2, debit: new Decimal(0), credit: new Decimal(99) },
    ];
    expect(() => cleanLines(bad)).toThrow(/tidak balance/);
  });

  it("menolak baris debit sekaligus kredit", () => {
    expect(() => cleanLines([{ coaId: 1, debit: new Decimal(1), credit: new Decimal(1) }])).toThrow();
  });
});
