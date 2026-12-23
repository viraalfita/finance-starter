import { saveOpeningAction } from "@/app/actions/opening";
import ActionForm from "@/components/ActionForm";
import PageHeader from "@/components/PageHeader";
import SubmitButton from "@/components/SubmitButton";
import { tgl, today } from "@/lib/dates";
import { rows } from "@/lib/db";
import { getMapping } from "@/lib/journal";
import { money, rupiah } from "@/lib/money";
import { openingDate } from "@/lib/opening";

const num = (v: string | null | undefined) => (money(v).isZero() ? "" : money(v).toString());

export default async function Page() {
  const [m, date, accounts, products, modal] = await Promise.all([
    getMapping(),
    openingDate(),
    rows<{ id: number; code: string; name: string; type: string; debit: string | null; credit: string | null }>(
      `SELECT a.id, a.code, a.name, a.type, o.debit, o.credit FROM coa a LEFT JOIN opening_balances o ON o.coa_id = a.id
        WHERE a.is_active = 1 AND a.type IN ('aset', 'kewajiban', 'ekuitas') ORDER BY a.code`,
    ),
    rows<{ id: number; sku: string; name: string; unit: string; qty: string | null; cost: string | null }>(
      "SELECT p.id, p.sku, p.name, p.unit, o.qty, o.cost FROM products p LEFT JOIN opening_stock o ON o.product_id = p.id ORDER BY p.sku",
    ),
    rows<{ v: string }>(
      `SELECT l.credit - l.debit AS v FROM journal_lines l JOIN journal_entries e ON e.id = l.entry_id
        WHERE e.source_type = 'opening' AND l.coa_id = (SELECT coa_id FROM account_mapping WHERE \`key\` = 'modal')`,
    ),
  ]);

  return (
    <>
      <PageHeader
        title="Saldo Awal"
        subtitle={date ? `Tercatat per ${tgl(date)} · modal penyeimbang ${rupiah(modal[0]?.v)}` : "Isi sekali saat mulai memakai aplikasi."}
      />
      <ActionForm action={saveOpeningAction} className="space-y-5">
        <div className="card flex flex-wrap items-end gap-4">
          <div>
            <label className="label">Per tanggal</label>
            <input type="date" name="date" defaultValue={date ?? today()} required className="input" />
          </div>
          <p className="flex-1 text-sm text-slate-500">
            Isi saldo neraca per tanggal mulai. Persediaan dihitung dari stok awal, dan selisih debit−kredit otomatis masuk ke akun Modal. Menyimpan ulang menimpa saldo awal lama.
          </p>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <div className="card overflow-x-auto p-0">
            <table className="table">
              <thead>
                <tr>
                  <th>Akun</th>
                  <th className="w-36">Debit</th>
                  <th className="w-36">Kredit</th>
                </tr>
              </thead>
              <tbody>
                {accounts
                  .filter((a) => a.id !== m.persediaan && a.id !== m.modal)
                  .map((a) => (
                    <tr key={a.id}>
                      <td>
                        <span className="mr-2 tabular-nums text-slate-400">{a.code}</span>
                        {a.name}
                      </td>
                      <td>
                        <input name={`d_${a.id}`} defaultValue={num(a.debit)} inputMode="decimal" className="input py-1" />
                      </td>
                      <td>
                        <input name={`c_${a.id}`} defaultValue={num(a.credit)} inputMode="decimal" className="input py-1" />
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          <div className="card overflow-x-auto p-0">
            <table className="table">
              <thead>
                <tr>
                  <th>Stok awal</th>
                  <th className="w-28">Qty</th>
                  <th className="w-36">Harga pokok</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id}>
                    <td>
                      {p.name} <span className="text-xs text-slate-400">({p.unit})</span>
                    </td>
                    <td>
                      <input name={`qty_${p.id}`} defaultValue={num(p.qty)} inputMode="decimal" className="input py-1" />
                    </td>
                    <td>
                      <input name={`cost_${p.id}`} defaultValue={num(p.cost)} inputMode="decimal" className="input py-1" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <SubmitButton>Simpan saldo awal</SubmitButton>
      </ActionForm>
    </>
  );
}
