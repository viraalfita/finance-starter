import { notFound } from "next/navigation";
import { deleteAssetAction } from "@/app/actions/asset";
import ActionForm from "@/components/ActionForm";
import AssetForm from "@/components/forms/AssetForm";
import PageHeader from "@/components/PageHeader";
import SubmitButton from "@/components/SubmitButton";
import { bulan } from "@/lib/dates";
import { one, rows } from "@/lib/db";
import { idParam } from "@/lib/form";
import { rupiah } from "@/lib/money";

export default async function Page({ params }: { params: { id: string } }) {
  const id = idParam(params.id);
  const a = await one<{
    name: string;
    date: string;
    cost: string;
    residual: string;
    life_months: number;
    asset_coa_id: number;
    accum_coa_id: number;
    expense_coa_id: number;
    pay_coa_id: number | null;
  }>("SELECT name, date, cost, residual, life_months, asset_coa_id, accum_coa_id, expense_coa_id, pay_coa_id FROM assets WHERE id = ?", [id]);
  if (!a) notFound();
  const hist = await rows<{ month: string; amount: string }>("SELECT month, amount FROM depreciation WHERE asset_id = ? ORDER BY month", [id]);
  return (
    <>
      <PageHeader title={a.name} />
      <AssetForm id={id} init={a} locked={hist.length > 0} />
      {hist.length > 0 && (
        <div className="card mt-5 max-w-3xl">
          <h2 className="mb-2 font-semibold text-slate-900">Riwayat penyusutan</h2>
          <table className="table">
            <tbody>
              {hist.map((h) => (
                <tr key={h.month}>
                  <td>{bulan(h.month)}</td>
                  <td className="num">{rupiah(h.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ActionForm action={deleteAssetAction.bind(null, id)} className="mt-8 border-t border-slate-200 pt-5">
        <SubmitButton className="btn-danger" confirm={`Hapus aset ${a.name}?`}>
          Hapus aset
        </SubmitButton>
      </ActionForm>
    </>
  );
}
