import Link from "next/link";
import { cancelDepreciationAction, runDepreciationAction } from "@/app/actions/asset";
import ActionForm from "@/components/ActionForm";
import Empty from "@/components/Empty";
import PageHeader from "@/components/PageHeader";
import SubmitButton from "@/components/SubmitButton";
import { bulan, currentMonth, isMonth, tgl } from "@/lib/dates";
import { rows } from "@/lib/db";
import { money, rupiah, sum } from "@/lib/money";

export default async function Page({ searchParams }: { searchParams: { bulan?: string } }) {
  const ym = isMonth(searchParams.bulan) ? searchParams.bulan : currentMonth();
  const list = await rows<{ id: number; name: string; date: string; cost: string; life_months: number; akum: string; bulan_ini: string | null }>(
    `SELECT a.id, a.name, a.date, a.cost, a.life_months,
            (SELECT COALESCE(SUM(amount), 0) FROM depreciation WHERE asset_id = a.id AND month <= ?) AS akum,
            (SELECT amount FROM depreciation WHERE asset_id = a.id AND month = ?) AS bulan_ini
       FROM assets a ORDER BY a.date, a.id`,
    [ym, ym],
  );
  const done = list.filter((a) => a.bulan_ini).length;
  return (
    <>
      <PageHeader title="Aset Tetap" subtitle={`Nilai buku per ${bulan(ym)}: ${rupiah(sum(list.map((a) => money(a.cost).minus(money(a.akum)))))}`} action={{ href: "/assets/new", label: "+ Aset baru" }} />
      <div className="card mb-5 flex flex-wrap items-end gap-3">
        <ActionForm action={runDepreciationAction} className="flex flex-wrap items-end gap-3">
          <div>
            <label className="label">Bulan penyusutan</label>
            <input type="month" name="month" defaultValue={ym} className="input" />
          </div>
          <SubmitButton>Proses penyusutan</SubmitButton>
        </ActionForm>
        {done > 0 && (
          <ActionForm action={cancelDepreciationAction}>
            <input type="hidden" name="month" value={ym} />
            <SubmitButton className="btn-danger" confirm={`Batalkan penyusutan ${bulan(ym)}?`}>
              Batalkan {bulan(ym)}
            </SubmitButton>
          </ActionForm>
        )}
        <p className="text-sm text-slate-500">
          {done}/{list.length} aset sudah disusutkan {bulan(ym)}. Aman diklik ulang.
        </p>
      </div>
      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead>
            <tr>
              <th>Aset</th>
              <th>Perolehan</th>
              <th className="num">Harga</th>
              <th className="num">Akumulasi</th>
              <th className="num">Nilai buku</th>
              <th className="num">{bulan(ym)}</th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 && <Empty cols={6} />}
            {list.map((a) => (
              <tr key={a.id}>
                <td>
                  <Link href={`/assets/${a.id}`} className="link">
                    {a.name}
                  </Link>
                  <span className="ml-2 text-xs text-slate-400">{a.life_months} bln</span>
                </td>
                <td>{tgl(a.date)}</td>
                <td className="num">{rupiah(a.cost)}</td>
                <td className="num">{rupiah(a.akum)}</td>
                <td className="num">{rupiah(money(a.cost).minus(money(a.akum)))}</td>
                <td className="num">{a.bulan_ini ? rupiah(a.bulan_ini) : "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
