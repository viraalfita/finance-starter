import { Decimal } from "decimal.js";
import { PoolConnection } from "mysql2/promise";
import { Conn, exec, one, pool, rows } from "@/lib/db";
import {
  deleteJournal,
  getMapping,
  paymentLines,
  postJournal,
  purchaseReturnLines,
  receiptLines,
  saleLines,
  saleReturnLines,
} from "@/lib/journal";
import { money, toDb } from "@/lib/money";

export type Kind = "sale" | "purchase";
type ItemInput = { productId: number; qty: string; price: string };
type DocInput = { date: string; contactId: number | null; note: string | null; items: ItemInput[]; payCoaId?: number | null };
type QtyInput = { date: string; note: string | null; items: { itemId: number; qty: string }[] };
type PaymentInput = { date: string; coaId: number; amount: string; note: string | null };

const T = {
  sale: { head: "sales", items: "sales_items", fk: "sale_id", prefix: "INV", returnPrefix: "RJ" },
  purchase: { head: "purchases", items: "purchase_items", fk: "purchase_id", prefix: "PO", returnPrefix: "RB" },
} as const;

const zero = new Decimal(0);

// Dibulatkan per baris di sini dan di SQL (ROUND(qty * price, 2)) supaya sisa tagihan sama persis dengan jurnal.
const line = (qty: unknown, price: unknown) => money(qty).times(money(price)).toDecimalPlaces(2);

export function docTotal(items: ItemInput[]): Decimal {
  return items.reduce((a, i) => a.plus(line(i.qty, i.price)), zero);
}

export function payStatus(bill: Decimal.Value, paid: Decimal.Value): "belum" | "sebagian" | "lunas" {
  if (money(paid).gte(money(bill))) return "lunas";
  return money(paid).gt(0) ? "sebagian" : "belum";
}

export function receiveStatus(ordered: Decimal.Value, received: Decimal.Value): "belum" | "sebagian" | "diterima" {
  if (money(received).gte(money(ordered))) return "diterima";
  return money(received).gt(0) ? "sebagian" : "belum";
}

async function nextNumber(c: PoolConnection, table: string, prefix: string, date: string): Promise<string> {
  const p = `${prefix}-${date.slice(0, 4)}${date.slice(5, 7)}-`;
  const last = await one<{ number: string }>(
    `SELECT number FROM ${table} WHERE number LIKE ? ORDER BY number DESC LIMIT 1 FOR UPDATE`,
    [p + "%"],
    c,
  );
  return p + String(last ? Number(last.number.slice(p.length)) + 1 : 1).padStart(4, "0");
}

export async function moveStock(c: PoolConnection, productId: number, delta: Decimal): Promise<void> {
  const p = await one<{ name: string; stock: string }>("SELECT name, stock FROM products WHERE id = ? FOR UPDATE", [productId], c);
  if (!p) throw new Error(`Produk #${productId} tidak ditemukan`);
  const baru = money(p.stock).plus(delta);
  if (baru.isNegative()) throw new Error(`Stok ${p.name} tidak cukup (sisa ${money(p.stock).toString()})`);
  await exec("UPDATE products SET stock = ? WHERE id = ?", [toDb(baru), productId], c);
}

// shortcut: rata-rata stok awal + semua penerimaan, bukan moving average — saldo persediaan bisa meleset tipis; ganti ke FIFO bila klien butuh angka persis
export async function recalcCost(c: PoolConnection, productId: number): Promise<void> {
  await exec(
    `UPDATE products p
       JOIN (SELECT SUM(v) / SUM(q) AS avg_cost FROM (
               SELECT qty AS q, qty * cost AS v FROM opening_stock WHERE product_id = ?
               UNION ALL
               SELECT ri.qty, ri.qty * pi.price FROM receipt_items ri
                 JOIN purchase_items pi ON pi.id = ri.purchase_item_id WHERE pi.product_id = ?
             ) u HAVING SUM(q) > 0) x
        SET p.cost = ROUND(x.avg_cost, 2)
      WHERE p.id = ?`,
    [productId, productId, productId],
    c,
  );
}

async function count(c: Conn, sql: string, params: unknown[]): Promise<number> {
  return Number((await one<{ n: number }>(sql, params, c))?.n ?? 0);
}

// Semua perubahan pada satu dokumen & turunannya antre lewat kunci baris dokumen ini.
async function lockDoc(c: PoolConnection, kind: Kind, id: number): Promise<{ number: string }> {
  const doc = await one<{ number: string }>(`SELECT number FROM ${T[kind].head} WHERE id = ? FOR UPDATE`, [id], c);
  if (!doc) throw new Error("Dokumen tidak ditemukan");
  return doc;
}

async function guardChildren(c: PoolConnection, kind: Kind, id: number, action: string): Promise<void> {
  if (await count(c, "SELECT COUNT(*) n FROM returns WHERE kind = ? AND doc_id = ?", [kind, id]))
    throw new Error(`Tidak bisa ${action}: sudah ada retur. Hapus returnya dulu.`);
  if (kind === "purchase" && (await count(c, "SELECT COUNT(*) n FROM receipts WHERE purchase_id = ?", [id])))
    throw new Error(`Tidak bisa ${action}: barang sudah diterima. Hapus penerimaannya dulu.`);
}

export type Summary = { total: Decimal; received: Decimal; returned: Decimal; paid: Decimal; bill: Decimal; due: Decimal };

// bill = yang harus dibayar (pesanan − retur); due = utang/piutang yang sudah timbul.
// shortcut: PO yang dibayar sebelum barang datang membuat due minus (uang muka) di akun Utang; pisahkan akun Uang Muka bila klien perlu
export async function docSummary(kind: Kind, id: number, c: Conn = pool()): Promise<Summary> {
  const t = T[kind];
  const received =
    kind === "purchase"
      ? "(SELECT COALESCE(SUM(ROUND(ri.qty * pi.price, 2)), 0) FROM receipt_items ri JOIN purchase_items pi ON pi.id = ri.purchase_item_id WHERE pi.purchase_id = d.id)"
      : "d.total";
  const r = await one<{ total: string; received: string; returned: string; paid: string }>(
    `SELECT d.total, ${received} AS received,
            (SELECT COALESCE(SUM(ROUND(rti.qty * i.price, 2)), 0) FROM returns r JOIN return_items rti ON rti.return_id = r.id
               JOIN ${t.items} i ON i.id = rti.item_id WHERE r.kind = ? AND r.doc_id = d.id) AS returned,
            (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE kind = ? AND doc_id = d.id) AS paid
       FROM ${t.head} d WHERE d.id = ?`,
    [kind, kind, id],
    c,
  );
  if (!r) throw new Error("Dokumen tidak ditemukan");
  const [total, rcv, returned, paid] = [r.total, r.received, r.returned, r.paid].map(money);
  return { total, received: rcv, returned, paid, bill: total.minus(returned), due: rcv.minus(returned).minus(paid) };
}

async function takeItems(c: PoolConnection, kind: Kind, id: number): Promise<{ product_id: number; qty: string }[]> {
  const t = T[kind];
  const old = await rows<{ product_id: number; qty: string }>(`SELECT product_id, qty FROM ${t.items} WHERE ${t.fk} = ? FOR UPDATE`, [id], c);
  await exec(`DELETE FROM ${t.items} WHERE ${t.fk} = ?`, [id], c);
  return old;
}

// Selisih bersih per produk, supaya mengubah faktur tidak sempat membuat stok minus.
async function applySaleStock(c: PoolConnection, oldItems: { product_id: number; qty: string }[], newItems: ItemInput[]): Promise<void> {
  const delta = new Map<number, Decimal>();
  const add = (pid: number, v: Decimal) => delta.set(pid, (delta.get(pid) ?? zero).plus(v));
  for (const o of oldItems) add(o.product_id, money(o.qty));
  for (const n of newItems) add(n.productId, money(n.qty).negated());
  for (const [pid, d] of delta) if (!d.isZero()) await moveStock(c, pid, d);
}

export async function saveDoc(c: PoolConnection, kind: Kind, id: number | null, input: DocInput): Promise<number> {
  const t = T[kind];
  if (!input.items.length) throw new Error("Minimal satu barang");
  for (const it of input.items) {
    if (!money(it.qty).gt(0)) throw new Error("Qty harus lebih dari 0");
    if (money(it.price).isNegative()) throw new Error("Harga tidak boleh minus");
  }
  const total = docTotal(input.items);

  let oldItems: { product_id: number; qty: string }[] = [];
  if (id) {
    await lockDoc(c, kind, id);
    await guardChildren(c, kind, id, "mengubah barang");
    oldItems = await takeItems(c, kind, id);
    const r = await exec(
      `UPDATE ${t.head} SET date = ?, contact_id = ?, total = ?, note = ? WHERE id = ?`,
      [input.date, input.contactId, toDb(total), input.note, id],
      c,
    );
    if (!r.affectedRows) throw new Error("Dokumen tidak ditemukan");
  } else {
    const number = await nextNumber(c, t.head, t.prefix, input.date);
    const r = await exec(
      `INSERT INTO ${t.head} (number, date, contact_id, total, note) VALUES (?, ?, ?, ?, ?)`,
      [number, input.date, input.contactId, toDb(total), input.note],
      c,
    );
    id = r.insertId;
  }

  let cost = zero;
  for (const it of input.items) {
    if (kind === "purchase") {
      await exec("INSERT INTO purchase_items (purchase_id, product_id, qty, price) VALUES (?, ?, ?, ?)", [id, it.productId, toDb(it.qty), toDb(it.price)], c);
      continue;
    }
    // Harga pokok dibekukan di baris: HPP & retur lama tidak ikut berubah saat ada penerimaan baru.
    const p = await one<{ cost: string }>("SELECT cost FROM products WHERE id = ?", [it.productId], c);
    cost = cost.plus(line(it.qty, p?.cost));
    await exec(
      "INSERT INTO sales_items (sale_id, product_id, qty, price, cost) VALUES (?, ?, ?, ?, ?)",
      [id, it.productId, toDb(it.qty), toDb(it.price), toDb(p?.cost)],
      c,
    );
  }

  if (kind === "sale") {
    await applySaleStock(c, oldItems, input.items);
    const doc = await one<{ number: string }>("SELECT number FROM sales WHERE id = ?", [id], c);
    await postJournal(c, {
      date: input.date,
      description: `Penjualan ${doc!.number}`,
      sourceType: "sale",
      sourceId: id,
      lines: saleLines(await getMapping(c), total, cost),
    });
    if (input.payCoaId) await savePayment(c, "sale", id, { date: input.date, coaId: input.payCoaId, amount: total.toFixed(2), note: null });
  }

  const s = await docSummary(kind, id, c);
  if (s.paid.gt(s.bill)) throw new Error(`Total baru lebih kecil dari yang sudah dibayar (${s.paid.toFixed(0)})`);
  return id;
}

export async function deleteDoc(c: PoolConnection, kind: Kind, id: number): Promise<void> {
  await lockDoc(c, kind, id);
  await guardChildren(c, kind, id, "menghapus");
  for (const p of await rows<{ id: number }>("SELECT id FROM payments WHERE kind = ? AND doc_id = ?", [kind, id], c)) await deletePayment(c, p.id);
  const old = await takeItems(c, kind, id);
  if (kind === "sale") {
    await applySaleStock(c, old, []);
    await deleteJournal(c, "sale", id);
  }
  await exec(`DELETE FROM ${T[kind].head} WHERE id = ?`, [id], c);
}

export async function saveReceipt(c: PoolConnection, purchaseId: number, input: QtyInput): Promise<number> {
  const items = input.items.filter((i) => money(i.qty).gt(0));
  if (!items.length) throw new Error("Isi qty diterima minimal satu barang");
  const po = await one<{ number: string }>("SELECT number FROM purchases WHERE id = ? FOR UPDATE", [purchaseId], c);
  if (!po) throw new Error("PO tidak ditemukan");

  const number = await nextNumber(c, "receipts", "TRM", input.date);
  const r = await exec("INSERT INTO receipts (number, purchase_id, date, note) VALUES (?, ?, ?, ?)", [number, purchaseId, input.date, input.note], c);
  let value = zero;
  for (const it of items) {
    const pi = await one<{ product_id: number; qty: string; price: string; received: string; name: string }>(
      `SELECT pi.product_id, pi.qty, pi.price, p.name,
              (SELECT COALESCE(SUM(qty), 0) FROM receipt_items WHERE purchase_item_id = pi.id) AS received
         FROM purchase_items pi JOIN products p ON p.id = pi.product_id
        WHERE pi.id = ? AND pi.purchase_id = ?`,
      [it.itemId, purchaseId],
      c,
    );
    if (!pi) throw new Error("Barang bukan bagian dari PO ini");
    const sisa = money(pi.qty).minus(money(pi.received));
    if (money(it.qty).gt(sisa)) throw new Error(`${pi.name}: diterima melebihi sisa pesanan (${sisa.toString()})`);
    await exec("INSERT INTO receipt_items (receipt_id, purchase_item_id, qty) VALUES (?, ?, ?)", [r.insertId, it.itemId, toDb(it.qty)], c);
    await moveStock(c, pi.product_id, money(it.qty));
    await recalcCost(c, pi.product_id);
    value = value.plus(line(it.qty, pi.price));
  }
  await postJournal(c, {
    date: input.date,
    description: `Penerimaan ${number} (${po.number})`,
    sourceType: "receipt",
    sourceId: r.insertId,
    lines: receiptLines(await getMapping(c), value),
  });
  return r.insertId;
}

export async function deleteReceipt(c: PoolConnection, id: number): Promise<void> {
  const rc = await one<{ purchase_id: number }>("SELECT purchase_id FROM receipts WHERE id = ?", [id], c);
  if (!rc) throw new Error("Penerimaan tidak ditemukan");
  await lockDoc(c, "purchase", rc.purchase_id);
  // Dicek per item (bukan per baris) supaya dua baris item yang sama tidak lolos masing-masing.
  const items = await rows<{ product_id: number; qty: string; received: string; returned: string; name: string }>(
    `SELECT pi.product_id, SUM(ri.qty) AS qty, p.name,
            (SELECT SUM(qty) FROM receipt_items WHERE purchase_item_id = ri.purchase_item_id) AS received,
            (SELECT COALESCE(SUM(rti.qty), 0) FROM return_items rti JOIN returns r ON r.id = rti.return_id
              WHERE r.kind = 'purchase' AND rti.item_id = ri.purchase_item_id) AS returned
       FROM receipt_items ri JOIN purchase_items pi ON pi.id = ri.purchase_item_id JOIN products p ON p.id = pi.product_id
      WHERE ri.receipt_id = ?
      GROUP BY ri.purchase_item_id, pi.product_id, p.name`,
    [id],
    c,
  );
  for (const it of items) {
    if (money(it.received).minus(money(it.qty)).lt(money(it.returned)))
      throw new Error(`${it.name} sudah diretur ke vendor. Hapus returnya dulu.`);
    await moveStock(c, it.product_id, money(it.qty).negated());
  }
  await exec("DELETE FROM receipts WHERE id = ?", [id], c);
  for (const it of items) await recalcCost(c, it.product_id);
  await deleteJournal(c, "receipt", id);
}

export async function saveReturn(c: PoolConnection, kind: Kind, docId: number, input: QtyInput): Promise<number> {
  const t = T[kind];
  const items = input.items.filter((i) => money(i.qty).gt(0));
  if (!items.length) throw new Error("Isi qty retur minimal satu barang");
  const doc = await lockDoc(c, kind, docId);

  const number = await nextNumber(c, "returns", t.returnPrefix, input.date);
  const r = await exec("INSERT INTO returns (number, kind, doc_id, date, note) VALUES (?, ?, ?, ?, ?)", [number, kind, docId, input.date, input.note], c);
  const taken = kind === "sale" ? "i.qty" : "(SELECT COALESCE(SUM(qty), 0) FROM receipt_items WHERE purchase_item_id = i.id)";
  let value = zero;
  let cost = zero;
  for (const it of items) {
    const row = await one<{ product_id: number; price: string; cost: string | null; available: string; name: string }>(
      `SELECT i.product_id, i.price, ${kind === "sale" ? "i.cost" : "NULL"} AS cost, p.name,
              ${taken} - (SELECT COALESCE(SUM(rti.qty), 0) FROM return_items rti JOIN returns r ON r.id = rti.return_id
                           WHERE r.kind = ? AND rti.item_id = i.id) AS available
         FROM ${t.items} i JOIN products p ON p.id = i.product_id
        WHERE i.id = ? AND i.${t.fk} = ?`,
      [kind, it.itemId, docId],
      c,
    );
    if (!row) throw new Error("Barang bukan bagian dari dokumen ini");
    if (money(it.qty).gt(money(row.available)))
      throw new Error(`${row.name}: retur melebihi qty yang bisa diretur (${money(row.available).toString()})`);
    await exec("INSERT INTO return_items (return_id, item_id, qty) VALUES (?, ?, ?)", [r.insertId, it.itemId, toDb(it.qty)], c);
    await moveStock(c, row.product_id, kind === "sale" ? money(it.qty) : money(it.qty).negated());
    value = value.plus(line(it.qty, row.price));
    cost = cost.plus(line(it.qty, row.cost));
  }
  const m = await getMapping(c);
  await postJournal(c, {
    date: input.date,
    description: `Retur ${number} (${doc.number})`,
    sourceType: "return",
    sourceId: r.insertId,
    lines: kind === "sale" ? saleReturnLines(m, value, cost) : purchaseReturnLines(m, value),
  });
  return r.insertId;
}

export async function deleteReturn(c: PoolConnection, id: number): Promise<void> {
  const ret = await one<{ kind: Kind; doc_id: number }>("SELECT kind, doc_id FROM returns WHERE id = ?", [id], c);
  if (!ret) throw new Error("Retur tidak ditemukan");
  await lockDoc(c, ret.kind, ret.doc_id);
  const items = await rows<{ product_id: number; qty: string }>(
    `SELECT i.product_id, rti.qty FROM return_items rti JOIN ${T[ret.kind].items} i ON i.id = rti.item_id WHERE rti.return_id = ?`,
    [id],
    c,
  );
  for (const it of items) await moveStock(c, it.product_id, ret.kind === "sale" ? money(it.qty).negated() : money(it.qty));
  await exec("DELETE FROM returns WHERE id = ?", [id], c);
  await deleteJournal(c, "return", id);
}

export async function savePayment(c: PoolConnection, kind: Kind, docId: number, p: PaymentInput): Promise<number> {
  const amount = money(p.amount);
  if (!amount.gt(0)) throw new Error("Nominal harus lebih dari 0");
  const doc = await lockDoc(c, kind, docId);
  if (!(await one("SELECT 1 FROM coa WHERE id = ? AND is_cash = 1", [p.coaId], c))) throw new Error("Pilih akun kas/bank");
  const s = await docSummary(kind, docId, c);
  const sisa = s.bill.minus(s.paid);
  if (amount.gt(sisa)) throw new Error(`Pembayaran melebihi sisa tagihan (${sisa.toFixed(0)})`);

  const r = await exec(
    "INSERT INTO payments (kind, doc_id, date, coa_id, amount, note) VALUES (?, ?, ?, ?, ?, ?)",
    [kind, docId, p.date, p.coaId, toDb(amount), p.note],
    c,
  );
  await postJournal(c, {
    date: p.date,
    description: `Pembayaran ${doc.number}`,
    sourceType: "payment",
    sourceId: r.insertId,
    lines: paymentLines(await getMapping(c), kind, p.coaId, amount),
  });
  return r.insertId;
}

export async function deletePayment(c: PoolConnection, id: number): Promise<void> {
  await deleteJournal(c, "payment", id);
  await exec("DELETE FROM payments WHERE id = ?", [id], c);
}
