import { Decimal } from "decimal.js";
import type { Saldo } from "@/lib/reports";
import { rupiah } from "@/lib/money";

export default function ReportSection({
  title,
  items,
  total,
  extra,
}: {
  title: string;
  items: Saldo[];
  total: Decimal;
  extra?: { label: string; amount: Decimal }[];
}) {
  return (
    <div className="mb-6">
      <h2 className="mb-2 font-semibold text-slate-900">{title}</h2>
      <table className="table">
        <tbody>
          {items.length === 0 && !extra?.length && (
            <tr>
              <td className="text-slate-400">Tidak ada saldo</td>
              <td></td>
            </tr>
          )}
          {items.map((x) => (
            <tr key={x.id}>
              <td>
                <span className="mr-2 tabular-nums text-slate-400">{x.code}</span>
                {x.name}
              </td>
              <td className="num">{rupiah(x.amount)}</td>
            </tr>
          ))}
          {extra?.map((x) => (
            <tr key={x.label}>
              <td className="italic">{x.label}</td>
              <td className="num">{rupiah(x.amount)}</td>
            </tr>
          ))}
          <tr className="font-semibold">
            <td>Total {title.toLowerCase()}</td>
            <td className="num">{rupiah(total)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
