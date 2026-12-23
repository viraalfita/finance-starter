import { describe, expect, it } from "vitest";
import { payStatus, receiveStatus } from "@/lib/trade";

describe("status dokumen", () => {
  it("status bayar dari tagihan & yang sudah dibayar", () => {
    expect(payStatus("100", "0")).toBe("belum");
    expect(payStatus("100", "40")).toBe("sebagian");
    expect(payStatus("100", "100")).toBe("lunas");
    expect(payStatus("100", "120")).toBe("lunas");
    expect(payStatus("0", "0")).toBe("lunas");
  });

  it("status terima barang PO", () => {
    expect(receiveStatus("10", "0")).toBe("belum");
    expect(receiveStatus("10", "6")).toBe("sebagian");
    expect(receiveStatus("10", "10")).toBe("diterima");
  });
});
