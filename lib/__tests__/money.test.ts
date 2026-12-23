import { describe, expect, it } from "vitest";
import { money, rupiah, sum } from "@/lib/money";
import { docTotal } from "@/lib/trade";

describe("uang", () => {
  it("membaca format Indonesia & angka biasa", () => {
    expect(money("1.250.000").toFixed(2)).toBe("1250000.00");
    expect(money("1.250.000,50").toFixed(2)).toBe("1250000.50");
    expect(money("1250000.5").toFixed(2)).toBe("1250000.50");
    expect(money("Rp 75.000").toFixed(0)).toBe("75000");
    expect(money("").toFixed(0)).toBe("0");
  });

  it("koma desimal tanpa titik ribuan (ekspor bank)", () => {
    expect(money("250000,00").toFixed(2)).toBe("250000.00");
    expect(money("1,5").toFixed(2)).toBe("1.50");
    expect(money("1,250,000.00").toFixed(2)).toBe("1250000.00");
    expect(money("1,250,000").toFixed(2)).toBe("1250000.00");
  });

  it("tanpa galat float", () => {
    expect(sum(["0.1", "0.2"]).toFixed(2)).toBe("0.30");
  });

  it("format rupiah", () => {
    expect(rupiah("1250000")).toBe("Rp 1.250.000");
    expect(rupiah("-500.5")).toBe("-Rp 500,50");
  });

  it("total dokumen = Σ qty × harga", () => {
    expect(
      docTotal([
        { productId: 1, qty: "3", price: "75000" },
        { productId: 2, qty: "1.5", price: "10000" },
      ]).toFixed(2),
    ).toBe("240000.00");
  });

  it("total dokumen dibulatkan per baris, sama dengan jurnal", () => {
    expect(docTotal([{ productId: 1, qty: "1.5", price: "1001.33" }]).toFixed(3)).toBe("1502.000");
  });
});
