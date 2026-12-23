import { Decimal } from "decimal.js";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import { bulan, currentMonth, lastMonths, monthRange, today } from "@/lib/dates";
import { one, rows } from "@/lib/db";
import { money, rupiah } from "@/lib/money";
import { labaRugi } from "@/lib/reports";

function Stat({ label, value, sub, tone = "" }: { label: string; value: string; sub?: string; tone?: string }) {
  return (
    <div className="card">
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-bold tabular-nums ${tone}`}>{value}</div>
      {sub && <div className="mt-1 text-xs text-slate-400">{sub}</div>}
    </div>
  );
}

// Saldo akun bawaan (debit − kredit) dari jurnal: piutang positif, utang negatif.
const mappedBalance = (key: string) =>
  one<{ v: string }>(
    `SELECT COALESCE(SUM(l.debit - l.credit), 0) AS v FROM journal_lines l
      WHERE l.coa_id = (SELECT coa_id FROM account_mapping WHERE \`key\` = ?)`,
    [key],
  );

export default async function Page() {
  const ym = currentMonth();
  const { from, to } = monthRange(ym);
  const months = lastMonths(ym, 6);

  const [lr, kas, piutang, utang, tren] = await Promise.all([
    labaRugi(from, to),
    one<{ v: string }>(
      `SELECT COALESCE(SUM(l.debit - l.credit), 0) AS v FROM journal_lines l
         JOIN journal_entries e ON e.id = l.entry_id JOIN coa a ON a.id = l.coa_id
        WHERE a.is_cash = 1 AND e.date <= ?`,
      [today()],
    ),
    mappedBalance("piutang"),
    mappedBalance("utang"),
    rows<{ ym: string; type: string; v: string }>(
      `SELECT DATE_FORMAT(e.date, '%Y-%m') AS ym, a.type,
              SUM(CASE WHEN a.type = 'pendapatan' THEN l.credit - l.debit ELSE l.debit - l.credit END) AS v
         FROM journal_lines l JOIN journal_entries e ON e.id = l.entry_id JOIN coa a ON a.id = l.coa_id
        WHERE a.type IN ('pendapatan', 'beban') AND e.date BETWEEN ? AND ?
        GROUP BY ym, a.type`,
      [`${months[0]}-01`, to],
    ),
  ]);

  const per = months.map((m) => {
    const p = money(tren.find((t) => t.ym === m && t.type === "pendapatan")?.v);
    const b = money(tren.find((t) => t.ym === m && t.type === "beban")?.v);
    return { m, p, b, laba: p.minus(b) };
  });
  const max = per.reduce((a, x) => Decimal.max(a, x.p, x.b), new Decimal(1));

  return (
    <>
      <PageHeader title="Dashboard" subtitle={`Ringkasan ${bulan(ym)}`} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Pendapatan bulan ini" value={rupiah(lr.totalPendapatan)} />
        <Stat label="Beban bulan ini" value={rupiah(lr.totalBeban)} sub="termasuk HPP" />
        <Stat label="Laba bersih" value={rupiah(lr.laba)} tone={lr.laba.isNegative() ? "text-red-600" : "text-emerald-700"} />
        <Stat label="Saldo kas & bank" value={rupiah(kas?.v)} />
      </div>
      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <Link href="/sales?status=belum" className="block">
          <Stat label="Piutang belum diterima" value={rupiah(piutang?.v)} sub="Lihat penjualan belum lunas" />
        </Link>
        <Link href="/purchases?status=belum" className="block">
          <Stat label="Utang ke vendor" value={rupiah(money(utang?.v).negated())} sub="Lihat PO belum lunas" />
        </Link>
      </div>

      <div className="card">
        <h2 className="mb-4 font-semibold text-slate-900">6 bulan terakhir</h2>
        <div className="space-y-3">
          {per.map((x) => (
            <div key={x.m} className="grid grid-cols-[70px_1fr_140px] items-center gap-3 text-sm">
              <span className="text-slate-500">{bulan(x.m)}</span>
              <div className="space-y-1">
                <div className="h-2.5 rounded-full bg-brand" style={{ width: `${x.p.div(max).times(100).toFixed(1)}%` }} title={`Pendapatan ${rupiah(x.p)}`} />
                <div className="h-2.5 rounded-full bg-slate-300" style={{ width: `${x.b.div(max).times(100).toFixed(1)}%` }} title={`Beban ${rupiah(x.b)}`} />
              </div>
              <span className={`num font-medium ${x.laba.isNegative() ? "text-red-600" : "text-slate-700"}`}>{rupiah(x.laba)}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 flex gap-4 text-xs text-slate-500">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-brand" /> Pendapatan
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300" /> Beban
          </span>
          <span className="ml-auto">Angka kanan = laba bersih</span>
        </div>
      </div>
    </>
  );
}
