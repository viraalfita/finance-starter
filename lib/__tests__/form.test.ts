import { describe, expect, it } from "vitest";
import { z } from "zod";
import { nominal, zodError } from "@/lib/form";

describe("form", () => {
  it("nominal membaca titik ribuan", () => {
    expect(nominal.parse("75.000")).toBe("75000.00");
    expect(nominal.parse("Rp 1.250.000,5")).toBe("1250000.50");
    expect(nominal.parse("1.5")).toBe("1.50");
    expect(nominal.safeParse("abc").success).toBe(false);
  });

  it("pesan error berlabel Indonesia", () => {
    const s = z.object({ items: z.array(z.object({ qty: nominal })).min(1, "minimal satu barang") });
    expect(zodError(s.safeParse({ items: [] }).error!)).toBe("Barang: minimal satu barang");
    expect(zodError(s.safeParse({ items: [{ qty: "1" }, { qty: "x" }] }).error!)).toBe("Qty baris 2: harus angka");
  });
});
