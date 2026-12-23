import AssetForm from "@/components/forms/AssetForm";
import PageHeader from "@/components/PageHeader";

export default function Page() {
  return (
    <>
      <PageHeader title="Aset baru" subtitle="Disusutkan garis lurus mulai bulan perolehan." />
      <AssetForm id={null} />
    </>
  );
}
