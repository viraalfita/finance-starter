import { beforeAll, describe, expect, it } from "vitest";
import { makeToken, readToken } from "@/lib/token";

beforeAll(() => {
  process.env.SESSION_SECRET = "rahasia-uji-yang-cukup-panjang";
});

describe("token sesi", () => {
  it("token sah terbaca", () => {
    expect(readToken(makeToken(7))).toBe(7);
  });
  it("token diubah ditolak", () => {
    const t = makeToken(7).replace(/^7\./, "8.");
    expect(readToken(t)).toBeNull();
  });
  it("token kedaluwarsa ditolak", () => {
    const t = makeToken(7, Date.now() - 8 * 24 * 3600 * 1000);
    expect(readToken(t)).toBeNull();
  });
});
