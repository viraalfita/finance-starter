import PageHeader from "@/components/PageHeader";
import ReportSection from "@/components/ReportSection";
import { currentMonth, isDate, monthRange, tgl } from "@/lib/dates";
import { rupiah } from "@/lib/money";
import { labaRugi } from "@/lib/reports";

export default async function Page({ searchParams }: { searchParams: { dari?: string; sampai?: string } }) {
  const def = monthRange(currentMonth());
  const from = isDate(searchParams.dari) ? searchParams.dari : def.from;
  const to = isDate(searchParams.sampai) ? searchParams.sampai : def.to;
  const r = await labaRugi(from, to);
  return (
    <>
      <PageHeader title="Laba Rugi" subtitle={`${tgl(from)} – ${tgl(to)}`} />
      <form className="mb-4 flex flex-wrap items-end gap-2">
        <div>
          <label className="label">Dari</label>
          <input type="date" name="dari" defaultValue={from} className="input" />
        </div>
        <div>
          <label className="label">Sampai</label>
          <input type="date" name="sampai" defaultValue={to} className="input" />
        </div>
        <button className="btn-ghost">Tampilkan</button>
      </form>
      <div className="card max-w-3xl">
        <ReportSection title="Pendapatan" items={r.pendapatan} total={r.totalPendapatan} />
        <ReportSection title="Beban" items={r.beban} total={r.totalBeban} />
        <div className={`flex justify-between border-t-2 border-slate-300 pt-3 text-lg font-bold ${r.laba.isNegative() ? "text-red-600" : "text-emerald-700"}`}>
          <span>{r.laba.isNegative() ? "Rugi bersih" : "Laba bersih"}</span>
          <span className="tabular-nums">{rupiah(r.laba)}</span>
        </div>
      </div>
    </>
  );
}
