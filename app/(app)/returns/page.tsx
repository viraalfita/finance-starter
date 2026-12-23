import Link from "next/link";
import Empty from "@/components/Empty";
import MonthFilter from "@/components/MonthFilter";
import PageHeader from "@/components/PageHeader";
import { currentMonth, isMonth, monthRange, tgl } from "@/lib/dates";
import { rows } from "@/lib/db";
import { rupiah } from "@/lib/money";

export default async function Page({ searchParams }: { searchParams: { bulan?: string } }) {
  const ym = isMonth(searchParams.bulan) ? searchParams.bulan : currentMonth();
  const { from, to } = monthRange(ym);
  const list = await rows<{ id: number; number: string; date: string; kind: string; doc_id: number; doc: string; value: string }>(
    `SELECT r.id, r.number, r.date, r.kind, r.doc_id, COALESCE(s.number, p.number) AS doc,
            SUM(rti.qty * COALESCE(si.price, pi.price)) AS value
       FROM returns r JOIN return_items rti ON rti.return_id = r.id
       LEFT JOIN sales s ON r.kind = 'sale' AND s.id = r.doc_id
       LEFT JOIN purchases p ON r.kind = 'purchase' AND p.id = r.doc_id
       LEFT JOIN sales_items si ON r.kind = 'sale' AND si.id = rti.item_id
       LEFT JOIN purchase_items pi ON r.kind = 'purchase' AND pi.id = rti.item_id
      WHERE r.date BETWEEN ? AND ? GROUP BY r.id ORDER BY r.date DESC, r.id DESC`,
    [from, to],
  );
  return (
    <>
      <PageHeader title="Retur" subtitle="Retur dibuat dari halaman penjualan atau PO-nya." />
      <MonthFilter value={ym} />
      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead>
            <tr>
              <th>Nomor</th>
              <th>Tanggal</th>
              <th>Jenis</th>
              <th>Dokumen</th>
              <th className="num">Nilai</th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 && <Empty cols={5} />}
            {list.map((r) => (
              <tr key={r.id}>
                <td>{r.number}</td>
                <td>{tgl(r.date)}</td>
                <td>{r.kind === "sale" ? "Retur penjualan" : "Retur ke vendor"}</td>
                <td>
                  <Link href={`/${r.kind === "sale" ? "sales" : "purchases"}/${r.doc_id}`} className="link">
                    {r.doc}
                  </Link>
                </td>
                <td className="num">{rupiah(r.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
