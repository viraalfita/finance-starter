"use client";
import { Decimal } from "decimal.js";
import { useState } from "react";
import { saveManualJournalAction } from "@/app/actions/journal";
import ActionForm from "@/components/ActionForm";
import SubmitButton from "@/components/SubmitButton";
import type { CoaOpt } from "@/lib/lookup";
import { money, rupiah } from "@/lib/money";

type Row = { coaId: string; debit: string; credit: string; memo: string };
const kosong = (): Row => ({ coaId: "", debit: "", credit: "", memo: "" });

export default function JournalForm({ coa, today }: { coa: CoaOpt[]; today: string }) {
  const [rows, setRows] = useState<Row[]>([kosong(), kosong()]);
  const d = rows.reduce((a, r) => a.plus(money(r.debit)), new Decimal(0));
  const c = rows.reduce((a, r) => a.plus(money(r.credit)), new Decimal(0));
  const update = (i: number, p: Partial<Row>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...p } : r)));

  return (
    <ActionForm action={saveManualJournalAction} className="space-y-5">
      <input type="hidden" name="lines" value={JSON.stringify(rows)} />
      <div className="card grid gap-4 md:grid-cols-3">
        <div>
          <label className="label">Tanggal</label>
          <input type="date" name="date" defaultValue={today} required className="input" />
        </div>
        <div className="md:col-span-2">
          <label className="label">Keterangan</label>
          <input name="description" required maxLength={255} className="input" placeholder="mis. Setoran modal awal" />
        </div>
      </div>
      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead>
            <tr>
              <th>Akun</th>
              <th className="w-40">Debit</th>
              <th className="w-40">Kredit</th>
              <th>Memo</th>
              <th className="w-10"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td>
                  <select value={r.coaId} onChange={(e) => update(i, { coaId: e.target.value })} className="input">
                    <option value="">— pilih akun —</option>
                    {coa.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.code} · {a.name}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  <input value={r.debit} onChange={(e) => update(i, { debit: e.target.value, credit: "" })} inputMode="decimal" className="input" />
                </td>
                <td>
                  <input value={r.credit} onChange={(e) => update(i, { credit: e.target.value, debit: "" })} inputMode="decimal" className="input" />
                </td>
                <td>
                  <input value={r.memo} onChange={(e) => update(i, { memo: e.target.value })} className="input" />
                </td>
                <td>
                  {rows.length > 2 && (
                    <button type="button" onClick={() => setRows(rows.filter((_, j) => j !== i))} className="text-slate-400 hover:text-red-600">
                      ✕
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold">
              <td className="px-3 py-3">
                <button type="button" onClick={() => setRows([...rows, kosong()])} className="link text-sm">
                  + Tambah baris
                </button>
              </td>
              <td className="num px-3 py-3">{rupiah(d)}</td>
              <td className="num px-3 py-3">{rupiah(c)}</td>
              <td colSpan={2} className={`px-3 py-3 text-sm ${d.equals(c) && !d.isZero() ? "text-emerald-600" : "text-red-600"}`}>
                {d.equals(c) && !d.isZero() ? "Balance" : `Selisih ${rupiah(d.minus(c).abs())}`}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      <SubmitButton />
    </ActionForm>
  );
}
