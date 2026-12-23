import ProductForm from "@/components/forms/ProductForm";
import PageHeader from "@/components/PageHeader";

export default function Page() {
  return (
    <>
      <PageHeader title="Produk baru" />
      <ProductForm id={null} />
    </>
  );
}
