import { notFound } from "next/navigation";
import { deleteProductAction } from "@/app/actions/master";
import ActionForm from "@/components/ActionForm";
import ProductForm from "@/components/forms/ProductForm";
import PageHeader from "@/components/PageHeader";
import SubmitButton from "@/components/SubmitButton";
import { one } from "@/lib/db";
import { idParam } from "@/lib/form";
import { angka } from "@/lib/money";

export default async function Page({ params }: { params: { id: string } }) {
  const id = idParam(params.id);
  const p = await one<{ sku: string; name: string; unit: string; price: string; cost: string; stock: string }>(
    "SELECT sku, name, unit, price, cost, stock FROM products WHERE id = ?",
    [id],
  );
  if (!p) notFound();
  return (
    <>
      <PageHeader title={p.name} subtitle={`Stok saat ini ${angka(p.stock)} ${p.unit}`} />
      <ProductForm id={id} init={p} />
      <ActionForm action={deleteProductAction.bind(null, id)} className="mt-8 border-t border-slate-200 pt-5">
        <SubmitButton className="btn-danger" confirm={`Hapus produk ${p.name}?`}>
          Hapus produk
        </SubmitButton>
      </ActionForm>
    </>
  );
}
