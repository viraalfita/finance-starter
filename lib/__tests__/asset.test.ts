import { describe, expect, it } from "vitest";
import { depreciationFor } from "@/lib/asset";

const laptop = { date: "2026-10-15", cost: "12000000", residual: "0", life_months: 12 };

describe("penyusutan garis lurus", () => {
  it("rata tiap bulan sejak bulan perolehan", () => {
    expect(depreciationFor(laptop, "2026-10").toFixed(2)).toBe("1000000.00");
    expect(depreciationFor(laptop, "2027-09").toFixed(2)).toBe("1000000.00");
  });

  it("nol sebelum diperoleh & sesudah umur habis", () => {
    expect(depreciationFor(laptop, "2026-09").toFixed(2)).toBe("0.00");
    expect(depreciationFor(laptop, "2027-10").toFixed(2)).toBe("0.00");
  });

  it("bulan terakhir menyerap pembulatan, residu tidak disusutkan", () => {
    const a = { date: "2026-01-01", cost: "1100", residual: "100", life_months: 3 };
    expect(["2026-01", "2026-02", "2026-03"].map((m) => depreciationFor(a, m).toFixed(2))).toEqual(["333.33", "333.33", "333.34"]);
  });
});
