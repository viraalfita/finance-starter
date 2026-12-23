import { describe, expect, it } from "vitest";
import { parseCsv, rowKeys } from "@/lib/bank";

describe("impor mutasi", () => {
  it("format ; dengan header, tanggal DD/MM/YYYY & angka Indonesia", () => {
    const csv = "tanggal;keterangan;debit;kredit\n01/12/2026;TRF MASUK;;1.250.000,00\n\n2026-12-02;ADM BANK;6.500;\n";
    expect(parseCsv(csv)).toEqual([
      { date: "2026-12-01", description: "TRF MASUK", amount: "1250000.00" },
      { date: "2026-12-02", description: "ADM BANK", amount: "-6500.00" },
    ]);
  });

  it("koma desimal tanpa titik ribuan", () => {
    expect(parseCsv("2026-12-01;Transfer masuk;;250000,00")[0].amount).toBe("250000.00");
  });

  it("format , dengan kolom berkutip", () => {
    expect(parseCsv('03-12-2026,"Biaya, admin",2500,\n')).toEqual([{ date: "2026-12-03", description: "Biaya, admin", amount: "-2500.00" }]);
  });

  it("baris rusak menyebut nomor barisnya", () => {
    expect(() => parseCsv("tanggal,keterangan,debit,kredit\n31/13/2026,X,1,\n")).toThrow(/baris 2/);
    expect(() => parseCsv("2026-12-01,X,,\n")).toThrow(/baris 1/);
  });

  it("kunci baris: kembar dalam satu file tetap beda, impor ulang sama", () => {
    const rows = [
      { date: "2026-12-01", description: "ADM", amount: "-6500.00" },
      { date: "2026-12-01", description: "ADM", amount: "-6500.00" },
    ];
    const a = rowKeys(2, rows);
    expect(a[0]).not.toBe(a[1]);
    expect(rowKeys(2, rows)).toEqual(a);
    expect(rowKeys(3, rows)[0]).not.toBe(a[0]);
  });
});
