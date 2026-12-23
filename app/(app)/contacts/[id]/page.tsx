import { notFound } from "next/navigation";
import { deleteContactAction } from "@/app/actions/master";
import ActionForm from "@/components/ActionForm";
import ContactForm from "@/components/forms/ContactForm";
import PageHeader from "@/components/PageHeader";
import SubmitButton from "@/components/SubmitButton";
import { one } from "@/lib/db";
import { idParam } from "@/lib/form";

export default async function Page({ params }: { params: { id: string } }) {
  const id = idParam(params.id);
  const c = await one<{ type: string; name: string; phone: string | null; email: string | null; address: string | null }>(
    "SELECT type, name, phone, email, address FROM contacts WHERE id = ?",
    [id],
  );
  if (!c) notFound();
  return (
    <>
      <PageHeader title={c.name} />
      <ContactForm id={id} init={c} />
      <ActionForm action={deleteContactAction.bind(null, id)} className="mt-8 border-t border-slate-200 pt-5">
        <SubmitButton className="btn-danger" confirm={`Hapus kontak ${c.name}?`}>
          Hapus kontak
        </SubmitButton>
      </ActionForm>
    </>
  );
}
