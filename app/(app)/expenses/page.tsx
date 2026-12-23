import Link from "next/link";
import Empty from "@/components/Empty";
import MonthFilter from "@/components/MonthFilter";
import PageHeader from "@/components/PageHeader";
import { currentMonth, isMonth, monthRange, tgl } from "@/lib/dates";
import { rows } from "@/lib/db";
import { rupiah, sum } from "@/lib/money";

export default async function Page({ searchParams }: { searchParams: { bulan?: string } }) {
  const ym = isMonth(searchParams.bulan) ? searchParams.bulan : currentMonth();
  const { from, to } = monthRange(ym);
  const list = await rows<{ id: number; date: string; description: string; amount: string; akun: string; bayar: string }>(
    `SELECT e.id, e.date, e.description, e.amount, a.name AS akun, b.name AS bayar
       FROM expenses e JOIN coa a ON a.id = e.coa_id JOIN coa b ON b.id = e.pay_coa_id
      WHERE e.date BETWEEN ? AND ? ORDER BY e.date DESC, e.id DESC`,
    [from, to],
  );
  return (
    <>
      <PageHeader title="Beban" subtitle={`Total ${rupiah(sum(list.map((x) => x.amount)))}`} action={{ href: "/expenses/new", label: "+ Beban baru" }} />
      <MonthFilter value={ym} />
      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>Keterangan</th>
              <th>Akun</th>
              <th>Dibayar dari</th>
              <th className="num">Nominal</th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 && <Empty cols={5} />}
            {list.map((x) => (
              <tr key={x.id}>
                <td>{tgl(x.date)}</td>
                <td>
                  <Link href={`/expenses/${x.id}`} className="link">
                    {x.description}
                  </Link>
                </td>
                <td>{x.akun}</td>
                <td>{x.bayar}</td>
                <td className="num">{rupiah(x.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
