// Transaksi dummy 3 bulan terakhir. Jalankan sesudah sql/01 & 02; menolak bila sudah ada transaksi.
import "dotenv/config";
import { PoolConnection } from "mysql2/promise";
import { one, pool, rows, tx } from "@/lib/db";
import { saveAsset, runDepreciation } from "@/lib/asset";
import { bookMutation, importMutations, linkMutation, MutationRow, rowKeys } from "@/lib/bank";
import { saveExpense } from "@/lib/expense";
import { money } from "@/lib/money";
import { saveOpening } from "@/lib/opening";
import { lastMonths, today } from "@/lib/dates";
import { docSummary, Kind, saveDoc, savePayment, saveReceipt, saveReturn } from "@/lib/trade";

// Seed tetap: data dummy selalu sama tiap dijalankan.
let s = 20261222;
const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)];
const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));

const day = (ym: string, d: number) => `${ym}-${String(d).padStart(2, "0")}`;

const itemsOf = (c: PoolConnection, kind: Kind, id: number) =>
  rows<{ id: number; qty: string }>(
    kind === "sale" ? "SELECT id, qty FROM sales_items WHERE sale_id = ?" : "SELECT id, qty FROM purchase_items WHERE purchase_id = ?",
    [id],
    c,
  );

async function main() {
  const ada = await one<{ n: number }>("SELECT (SELECT COUNT(*) FROM sales) + (SELECT COUNT(*) FROM purchases) + (SELECT COUNT(*) FROM journal_entries) AS n");
  if (Number(ada?.n) > 0) throw new Error("Database sudah berisi transaksi — seed dibatalkan supaya tidak dobel.");

  const coa = Object.fromEntries((await rows<{ id: number; code: string }>("SELECT id, code FROM coa")).map((a) => [a.code, a.id]));
  const products = await rows<{ id: number; price: string }>("SELECT id, price FROM products ORDER BY id");
  const pelanggan = (await rows<{ id: number }>("SELECT id FROM contacts WHERE type = 'pelanggan'")).map((c) => c.id);
  const vendor = (await rows<{ id: number }>("SELECT id FROM contacts WHERE type = 'vendor'")).map((c) => c.id);
  if (!products.length || !pelanggan.length || !vendor.length) throw new Error("Jalankan sql/02_master.sql dulu.");

  const hariIni = today();
  const months = lastMonths(hariIni.slice(0, 7), 3);
  const batas = (d: string) => d <= hariIni;
  const bank = coa["1-1100"];
  const kas = coa["1-1000"];

  await tx(async (c) => {
    await saveOpening(c, {
      date: day(months[0], 1),
      accounts: [
        { coaId: bank, debit: "150000000", credit: "0" },
        { coaId: kas, debit: "5000000", credit: "0" },
      ],
      stock: products.map((p) => ({ productId: p.id, qty: "40", cost: money(p.price).times(0.45).toFixed(0) })),
    });

    const aset = { assetCoaId: coa["1-2000"], accumCoaId: coa["1-2100"], expenseCoaId: coa["6-1500"], payCoaId: bank };
    await saveAsset(c, null, { ...aset, name: "Laptop & printer", date: day(months[0], 2), cost: "12500000", residual: "500000", lifeMonths: 36 });
    await saveAsset(c, null, { ...aset, name: "Etalase toko", date: day(months[0], 3), cost: "6000000", residual: "0", lifeMonths: 48 });

    const lastMonth = months.length - 1;
    for (const [mi, ym] of months.entries()) {
      for (const [pi, v] of vendor.entries()) {
        const date = day(ym, 2 + pi * 3);
        if (!batas(date)) continue;
        const items = products
          .filter((_, i) => i % vendor.length === pi)
          .map((p) => ({ productId: p.id, qty: String(int(130, 180)), price: money(p.price).times(0.42 + rnd() * 0.08).toFixed(0) }));
        if (!items.length) continue;
        const po = await saveDoc(c, "purchase", null, { date, contactId: v, note: null, items });

        // PO bulan ini dari vendor pertama baru diterima separuh dan belum dibayar.
        const sebagian = mi === lastMonth && pi === 0;
        const terima = day(ym, 4 + pi * 3);
        if (!batas(terima)) continue;
        const lines = await itemsOf(c, "purchase", po);
        await saveReceipt(c, po, {
          date: terima,
          note: null,
          items: lines.map((l) => ({ itemId: l.id, qty: sebagian ? money(l.qty).div(2).floor().toFixed(0) : l.qty })),
        });
        if (sebagian) continue;

        const bayar = day(ym, 8 + pi * 3);
        if (!batas(bayar)) continue;
        const due = (await docSummary("purchase", po, c)).due;
        // Satu PO dibayar dua kali (DP lalu pelunasan) untuk contoh pembayaran bertahap.
        if (mi === 1 && pi === 1) {
          const dp = due.div(2).floor();
          await savePayment(c, "purchase", po, { date: bayar, coaId: bank, amount: dp.toFixed(2), note: "Bayar 50%" });
          const lunas = day(ym, 22);
          if (batas(lunas)) await savePayment(c, "purchase", po, { date: lunas, coaId: bank, amount: due.minus(dp).toFixed(2), note: "Pelunasan" });
        } else {
          await savePayment(c, "purchase", po, { date: bayar, coaId: bank, amount: due.toFixed(2), note: null });
        }
      }

      const n = int(60, 80);
      for (let k = 0; k < n; k++) {
        const date = day(ym, int(5, 28));
        if (!batas(date)) continue;
        const items = [...new Set(Array.from({ length: int(1, 3) }, () => pick(products)))].map((p) => ({
          productId: p.id,
          qty: String(int(1, 6)),
          price: money(p.price).toFixed(0),
        }));
        const r = rnd();
        const kredit = r < 0.15;
        // Stok habis cukup batalkan penjualan ini, bukan seluruh seed.
        await c.query("SAVEPOINT jual");
        try {
          const id = await saveDoc(c, "sale", null, {
            date,
            contactId: pick(pelanggan),
            note: null,
            items,
            payCoaId: kredit ? null : r < 0.4 ? kas : bank,
          });
          // Separuh penjualan kredit dicicil seminggu kemudian.
          const cicil = day(ym, Math.min(Number(date.slice(8)) + 7, 28));
          if (kredit && rnd() < 0.5 && batas(cicil)) {
            const bill = (await docSummary("sale", id, c)).bill;
            await savePayment(c, "sale", id, { date: cicil, coaId: bank, amount: bill.div(2).floor().toFixed(2), note: "Cicilan 1" });
          }
        } catch {
          await c.query("ROLLBACK TO SAVEPOINT jual");
        }
      }

      const beban: [string, number, number, string, number][] = [
        ["6-1000", bank, 25, "Gaji karyawan", 7_000_000],
        ["6-1100", bank, 1, "Sewa ruko", 3_500_000],
        ["6-1200", bank, 10, "Listrik, air & internet", int(1_200_000, 1_800_000)],
        ["6-1300", bank, 15, "Iklan media sosial", int(2_000_000, 4_000_000)],
        ["6-1400", kas, 20, "Bensin & ongkir", int(400_000, 900_000)],
      ];
      for (const [akun, payCoaId, d, desc, amount] of beban) {
        const date = day(ym, d);
        if (!batas(date)) continue;
        await saveExpense(c, null, { date, coaId: coa[akun], payCoaId, amount: String(amount), description: desc });
      }

      // Bulan yang sudah tutup langsung disusutkan.
      if (mi < lastMonth) await runDepreciation(c, ym);
    }

    // Retur: dua penjualan (1 pcs barang pertamanya) dan satu PO bulan pertama.
    for (const sale of await rows<{ id: number; date: string }>("SELECT id, date FROM sales ORDER BY id LIMIT 2 OFFSET 10", [], c)) {
      const [line] = await itemsOf(c, "sale", sale.id);
      await saveReturn(c, "sale", sale.id, { date: sale.date, note: "Barang rusak", items: [{ itemId: line.id, qty: "1" }] });
    }
    const po = await one<{ id: number; date: string }>("SELECT id, date FROM purchases ORDER BY id LIMIT 1", [], c);
    if (po) {
      const [line] = await itemsOf(c, "purchase", po.id);
      await saveReturn(c, "purchase", po.id, { date: day(po.date.slice(0, 7), 6), note: "Cacat produksi", items: [{ itemId: line.id, qty: "5" }] });
    }

    await seedMutations(c, bank, coa["6-1600"], months.filter((ym) => batas(day(ym, 28))));
  });

  const r = await one<{ s: number; p: number; e: number; m: number; j: number }>(
    "SELECT (SELECT COUNT(*) FROM sales) s, (SELECT COUNT(*) FROM purchases) p, (SELECT COUNT(*) FROM expenses) e, (SELECT COUNT(*) FROM bank_mutations) m, (SELECT COUNT(*) FROM journal_entries) j",
  );
  console.log(`✓ Dummy dibuat: ${r?.s} penjualan, ${r?.p} PO, ${r?.e} beban, ${r?.m} mutasi bank, ${r?.j} jurnal (${months.join(", ")})`);
}

/** Rekening koran dummy: semua pembayaran & beban lewat Bank (tercocokkan), plus biaya admin dan bunga yang belum dibukukan. */
async function seedMutations(c: PoolConnection, bank: number, adminCoa: number, closedMonths: string[]) {
  const targets = [
    ...(await rows<{ type: "payment"; id: number; date: string; description: string; amount: string }>(
      `SELECT 'payment' AS type, p.id, p.date, CONCAT('TRF ', COALESCE(s.number, b.number)) AS description,
              IF(p.kind = 'sale', p.amount, -p.amount) AS amount
         FROM payments p LEFT JOIN sales s ON p.kind = 'sale' AND s.id = p.doc_id
         LEFT JOIN purchases b ON p.kind = 'purchase' AND b.id = p.doc_id
        WHERE p.coa_id = ?`,
      [bank],
      c,
    )),
    ...(await rows<{ type: "expense"; id: number; date: string; description: string; amount: string }>(
      "SELECT 'expense' AS type, id, date, CONCAT('DEBET ', description) AS description, -amount AS amount FROM expenses WHERE pay_coa_id = ?",
      [bank],
      c,
    )),
  ];
  const extra: MutationRow[] = closedMonths.flatMap((ym) => [
    { date: day(ym, 28), description: "BIAYA ADM", amount: "-15000.00" },
    { date: day(ym, 28), description: "BUNGA", amount: money(int(20_000, 60_000)).toFixed(2) },
  ]);
  const list: MutationRow[] = [...targets.map((t) => ({ date: t.date, description: t.description, amount: money(t.amount).toFixed(2) })), ...extra];
  await importMutations(c, bank, list);

  const keys = rowKeys(bank, list);
  const idOf = async (i: number) => (await one<{ id: number }>("SELECT id FROM bank_mutations WHERE row_key = ?", [keys[i]], c))!.id;
  for (const [i, t] of targets.entries()) await linkMutation(c, await idOf(i), t);
  // Biaya admin bulan pertama sudah dibukukan; sisanya menunggu di halaman Mutasi Bank.
  if (extra.length) await bookMutation(c, await idOf(targets.length), adminCoa, extra[0].description);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => pool().end());
