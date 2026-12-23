import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteDocAction, saveDocAction } from "@/app/actions/trade";
import ActionForm from "@/components/ActionForm";
import Empty from "@/components/Empty";
import MonthFilter from "@/components/MonthFilter";
import PageHeader from "@/components/PageHeader";
import StatusBadge from "@/components/StatusBadge";
import SubmitButton from "@/components/SubmitButton";
import DocForm from "@/components/trade/DocForm";
import { Item, Payments, Receipts, Returns } from "@/components/trade/sections";
import { currentMonth, isMonth, monthRange, tgl, today } from "@/lib/dates";
import { one, rows } from "@/lib/db";
import { idParam } from "@/lib/form";
import { cashAccounts, contactOptions, productOptions } from "@/lib/lookup";
import { angka, money, rupiah, sum } from "@/lib/money";
import { docSummary, Kind, payStatus, receiveStatus } from "@/lib/trade";

const CFG = {
  sale: { title: "Penjualan", path: "/sales", head: "sales", items: "sales_items", fk: "sale_id", contact: "pelanggan" as const, who: "Pelanggan" },
  purchase: { title: "Pembelian (PO)", path: "/purchases", head: "purchases", items: "purchase_items", fk: "purchase_id", contact: "vendor" as const, who: "Vendor" },
};

type Row = { id: number; number: string; date: string; contact: string | null; total: string; paid: string; returned: string; ordered: string; received: string };

export async function DocListPage({ kind, searchParams }: { kind: Kind; searchParams: { bulan?: string; status?: string } }) {
  const c = CFG[kind];
  const ym = isMonth(searchParams.bulan) ? searchParams.bulan : currentMonth();
  const open = searchParams.status === "belum";
  const { from, to } = monthRange(ym);
  const qty =
    kind === "purchase"
      ? `(SELECT SUM(qty) FROM purchase_items WHERE purchase_id = d.id) AS ordered,
         (SELECT COALESCE(SUM(ri.qty), 0) FROM receipt_items ri JOIN purchase_items pi ON pi.id = ri.purchase_item_id WHERE pi.purchase_id = d.id) AS received`
      : "0 AS ordered, 0 AS received";
  // Filter "belum lunas" sengaja lintas bulan: yang dicari semua tagihan yang masih terbuka.
  const docs = await rows<Row>(
    `SELECT d.id, d.number, d.date, d.total, k.name AS contact, ${qty},
            (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE kind = ? AND doc_id = d.id) AS paid,
            (SELECT COALESCE(SUM(rti.qty * i.price), 0) FROM returns r JOIN return_items rti ON rti.return_id = r.id
               JOIN ${c.items} i ON i.id = rti.item_id WHERE r.kind = ? AND r.doc_id = d.id) AS returned
       FROM ${c.head} d LEFT JOIN contacts k ON k.id = d.contact_id
      ${open ? "HAVING d.total - returned - paid > 0" : "WHERE d.date BETWEEN ? AND ?"}
      ORDER BY d.date DESC, d.id DESC`,
    open ? [kind, kind] : [kind, kind, from, to],
  );
  const sisa = (d: Row) => money(d.total).minus(money(d.returned)).minus(money(d.paid));
  return (
    <>
      <PageHeader
        title={c.title}
        subtitle={`${docs.length} dokumen · total ${rupiah(sum(docs.map((d) => d.total)))} · belum dibayar ${rupiah(sum(docs.map(sisa)))}`}
        action={{ href: `${c.path}/new`, label: kind === "sale" ? "+ Penjualan baru" : "+ PO baru" }}
      />
      <MonthFilter
        value={ym}
        extra={
          <div>
            <label className="label">Status</label>
            <select name="status" defaultValue={open ? "belum" : ""} className="input">
              <option value="">Semua (bulan dipilih)</option>
              <option value="belum">Belum lunas (semua bulan)</option>
            </select>
          </div>
        }
      />
      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead>
            <tr>
              <th>Nomor</th>
              <th>Tanggal</th>
              <th>{c.who}</th>
              <th>Status</th>
              <th className="num">Total</th>
              <th className="num">Sisa</th>
            </tr>
          </thead>
          <tbody>
            {docs.length === 0 && <Empty cols={6} />}
            {docs.map((d) => (
              <tr key={d.id}>
                <td>
                  <Link href={`${c.path}/${d.id}`} className="link">
                    {d.number}
                  </Link>
                </td>
                <td>{tgl(d.date)}</td>
                <td>{d.contact ?? "-"}</td>
                <td className="space-x-1">
                  {kind === "purchase" && <StatusBadge status={`terima_${receiveStatus(d.ordered, d.received)}`} />}
                  <StatusBadge status={payStatus(money(d.total).minus(money(d.returned)), d.paid)} />
                </td>
                <td className="num">{rupiah(d.total)}</td>
                <td className="num">{rupiah(sisa(d))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export async function DocNewPage({ kind }: { kind: Kind }) {
  const c = CFG[kind];
  const [contacts, products, cash] = await Promise.all([contactOptions(c.contact), productOptions(), cashAccounts()]);
  return (
    <>
      <PageHeader title={kind === "sale" ? "Penjualan baru" : "PO baru"} subtitle={kind === "purchase" ? "Stok bertambah saat barang diterima, bukan saat PO dibuat." : undefined} />
      <DocForm
        kind={kind}
        action={saveDocAction.bind(null, kind, null)}
        contacts={contacts}
        products={products}
        cashAccounts={kind === "sale" ? cash : undefined}
        initial={{ date: today(), contactId: "", note: "", items: [] }}
      />
    </>
  );
}

type Entry = { id: number; number: string; date: string; value: string };

export async function DocEditPage({ kind, id: idStr }: { kind: Kind; id: string }) {
  const c = CFG[kind];
  const id = idParam(idStr);
  const doc = await one<{ number: string; date: string; contact_id: number | null; contact: string | null; note: string | null }>(
    `SELECT d.number, d.date, d.contact_id, d.note, k.name AS contact FROM ${c.head} d LEFT JOIN contacts k ON k.id = d.contact_id WHERE d.id = ?`,
    [id],
  );
  if (!doc) notFound();

  const received = kind === "purchase" ? "(SELECT COALESCE(SUM(qty), 0) FROM receipt_items WHERE purchase_item_id = i.id)" : "0";
  const [s, items, receipts, returns, payments, contacts, products, cash] = await Promise.all([
    docSummary(kind, id),
    rows<Item & { product_id: number }>(
      `SELECT i.id, i.product_id, p.name, p.unit, i.qty, i.price, ${received} AS received,
              (SELECT COALESCE(SUM(rti.qty), 0) FROM return_items rti JOIN returns r ON r.id = rti.return_id
                WHERE r.kind = ? AND rti.item_id = i.id) AS returned
         FROM ${c.items} i JOIN products p ON p.id = i.product_id WHERE i.${c.fk} = ? ORDER BY i.id`,
      [kind, id],
    ),
    rows<Entry>(
      `SELECT r.id, r.number, r.date, SUM(ri.qty * pi.price) AS value FROM receipts r
         JOIN receipt_items ri ON ri.receipt_id = r.id JOIN purchase_items pi ON pi.id = ri.purchase_item_id
        WHERE r.purchase_id = ? GROUP BY r.id ORDER BY r.date, r.id`,
      [kind === "purchase" ? id : 0],
    ),
    rows<Entry>(
      `SELECT r.id, r.number, r.date, SUM(rti.qty * i.price) AS value FROM returns r
         JOIN return_items rti ON rti.return_id = r.id JOIN ${c.items} i ON i.id = rti.item_id
        WHERE r.kind = ? AND r.doc_id = ? GROUP BY r.id ORDER BY r.date, r.id`,
      [kind, id],
    ),
    rows<{ id: number; date: string; akun: string; amount: string; note: string | null; mutasi: number | null }>(
      `SELECT p.id, p.date, a.name AS akun, p.amount, p.note, (SELECT id FROM bank_mutations WHERE payment_id = p.id LIMIT 1) AS mutasi
         FROM payments p JOIN coa a ON a.id = p.coa_id WHERE p.kind = ? AND p.doc_id = ? ORDER BY p.date, p.id`,
      [kind, id],
    ),
    contactOptions(c.contact),
    productOptions(),
    cashAccounts(),
  ]);
  const locked = returns.length > 0 || receipts.length > 0;
  const sisaBayar = s.bill.minus(s.paid);
  const cards: [string, unknown][] = [
    ["Total", s.total],
    ...(kind === "purchase" ? ([["Sudah diterima", s.received]] as [string, unknown][]) : []),
    ["Retur", s.returned],
    ["Dibayar", s.paid],
    ["Sisa tagihan", sisaBayar],
  ];

  return (
    <>
      <PageHeader title={`${kind === "sale" ? "Penjualan" : "PO"} ${doc.number}`} subtitle={`${tgl(doc.date)} · ${doc.contact ?? "tanpa nama"}`} />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map(([label, v]) => (
          <div key={label} className="card py-3">
            <div className="text-xs text-slate-500">{label}</div>
            <div className="font-semibold tabular-nums">{rupiah(v)}</div>
          </div>
        ))}
      </div>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {kind === "purchase" && <StatusBadge status={`terima_${receiveStatus(sum(items.map((i) => i.qty)), sum(items.map((i) => i.received)))}`} />}
        <StatusBadge status={payStatus(s.bill, s.paid)} />
        {s.due.isNegative() && kind === "purchase" && <span className="text-xs text-slate-500">Uang muka {rupiah(s.due.abs())} (dibayar sebelum barang datang)</span>}
        {s.paid.gt(s.bill) && <span className="text-xs text-red-600">Lebih bayar {rupiah(s.paid.minus(s.bill))}, kembalikan lewat jurnal manual</span>}
        <Link href={`/journal?sumber=${kind}&id=${id}`} className="link ml-auto text-sm">
          Lihat jurnal
        </Link>
      </div>

      {locked ? (
        <div className="card overflow-x-auto p-0">
          <table className="table">
            <thead>
              <tr>
                <th>Barang</th>
                <th className="num">Qty</th>
                {kind === "purchase" && <th className="num">Diterima</th>}
                <th className="num">Diretur</th>
                <th className="num">Harga</th>
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id}>
                  <td>{i.name}</td>
                  <td className="num">{angka(i.qty)}</td>
                  {kind === "purchase" && <td className="num">{angka(i.received)}</td>}
                  <td className="num">{angka(i.returned)}</td>
                  <td className="num">{rupiah(i.price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="px-3 py-2 text-xs text-slate-500">Barang tidak bisa diubah karena sudah ada {receipts.length ? "penerimaan" : "retur"}.</p>
        </div>
      ) : (
        <DocForm
          kind={kind}
          action={saveDocAction.bind(null, kind, id)}
          contacts={contacts}
          products={products}
          initial={{
            date: doc.date,
            contactId: doc.contact_id ? String(doc.contact_id) : "",
            note: doc.note ?? "",
            items: items.map((i) => ({ productId: String(i.product_id), qty: money(i.qty).toString(), price: money(i.price).toString() })),
          }}
        />
      )}

      {kind === "purchase" && <Receipts purchaseId={id} items={items} list={receipts} />}
      <Payments kind={kind} docId={id} list={payments} cash={cash} sisa={sisaBayar.toString()} />
      <Returns kind={kind} docId={id} items={items} list={returns} />

      <ActionForm action={deleteDocAction.bind(null, kind, id)} className="mt-8 border-t border-slate-200 pt-5">
        <SubmitButton className="btn-danger" confirm={`Hapus ${doc.number}? Pembayarannya ikut terhapus.`}>
          Hapus {kind === "sale" ? "penjualan" : "PO"}
        </SubmitButton>
      </ActionForm>
    </>
  );
}
