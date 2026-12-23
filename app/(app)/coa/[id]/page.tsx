import { notFound } from "next/navigation";
import { deleteCoaAction } from "@/app/actions/master";
import ActionForm from "@/components/ActionForm";
import CoaForm from "@/components/forms/CoaForm";
import PageHeader from "@/components/PageHeader";
import SubmitButton from "@/components/SubmitButton";
import { one } from "@/lib/db";
import { idParam } from "@/lib/form";

export default async function Page({ params }: { params: { id: string } }) {
  const id = idParam(params.id);
  const a = await one<{ code: string; name: string; type: string; is_cash: number; is_active: number }>(
    "SELECT code, name, type, is_cash, is_active FROM coa WHERE id = ?",
    [id],
  );
  if (!a) notFound();
  return (
    <>
      <PageHeader title={`${a.code} · ${a.name}`} />
      <CoaForm id={id} init={a} />
      <ActionForm action={deleteCoaAction.bind(null, id)} className="mt-8 border-t border-slate-200 pt-5">
        <p className="mb-3 text-sm text-slate-500">Akun yang sudah dipakai jurnal tidak bisa dihapus — nonaktifkan saja.</p>
        <SubmitButton className="btn-danger" confirm={`Hapus akun ${a.name}?`}>
          Hapus akun
        </SubmitButton>
      </ActionForm>
    </>
  );
}
