import { notFound } from "next/navigation";
import { deleteExpenseAction } from "@/app/actions/expenses";
import ActionForm from "@/components/ActionForm";
import ExpenseForm from "@/components/forms/ExpenseForm";
import PageHeader from "@/components/PageHeader";
import SubmitButton from "@/components/SubmitButton";
import { one } from "@/lib/db";
import { idParam } from "@/lib/form";

export default async function Page({ params }: { params: { id: string } }) {
  const id = idParam(params.id);
  const e = await one<{ date: string; coa_id: number; pay_coa_id: number; amount: string; description: string }>(
    "SELECT date, coa_id, pay_coa_id, amount, description FROM expenses WHERE id = ?",
    [id],
  );
  if (!e) notFound();
  return (
    <>
      <PageHeader title="Ubah beban" />
      <ExpenseForm id={id} init={e} />
      <ActionForm action={deleteExpenseAction.bind(null, id)} className="mt-8 border-t border-slate-200 pt-5">
        <SubmitButton className="btn-danger" confirm="Hapus beban ini? Jurnalnya ikut terhapus.">
          Hapus beban
        </SubmitButton>
      </ActionForm>
    </>
  );
}
