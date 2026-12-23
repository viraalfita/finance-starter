import PageHeader from "@/components/PageHeader";
import ReportSection from "@/components/ReportSection";
import { isDate, tgl, today } from "@/lib/dates";
import { rupiah } from "@/lib/money";
import { neraca } from "@/lib/reports";

export default async function Page({ searchParams }: { searchParams: { per?: string } }) {
  const asOf = isDate(searchParams.per) ? searchParams.per : today();
  const n = await neraca(asOf);
  const seimbang = n.totalAset.equals(n.totalPasiva);
  return (
    <>
      <PageHeader title="Neraca" subtitle={`Per ${tgl(asOf)}`} />
      <form className="mb-4 flex items-end gap-2">
        <div>
          <label className="label">Per tanggal</label>
          <input type="date" name="per" defaultValue={asOf} className="input" />
        </div>
        <button className="btn-ghost">Tampilkan</button>
      </form>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card">
          <ReportSection title="Aset" items={n.aset} total={n.totalAset} />
        </div>
        <div className="card">
          <ReportSection title="Kewajiban" items={n.kewajiban} total={n.totalKewajiban} />
          <ReportSection title="Ekuitas" items={n.ekuitas} total={n.totalEkuitas} extra={[{ label: "Laba berjalan", amount: n.labaBerjalan }]} />
          <div className="flex justify-between border-t-2 border-slate-300 pt-3 font-bold">
            <span>Total kewajiban + ekuitas</span>
            <span className="tabular-nums">{rupiah(n.totalPasiva)}</span>
          </div>
        </div>
      </div>
      <p className={`mt-4 text-sm ${seimbang ? "text-emerald-600" : "text-red-600"}`}>
        {seimbang ? "✓ Neraca seimbang" : `Neraca tidak seimbang, selisih ${rupiah(n.totalAset.minus(n.totalPasiva))}`}
      </p>
    </>
  );
}
