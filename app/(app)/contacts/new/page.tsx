import ContactForm from "@/components/forms/ContactForm";
import PageHeader from "@/components/PageHeader";

export default function Page({ searchParams }: { searchParams: { tipe?: string } }) {
  return (
    <>
      <PageHeader title="Kontak baru" />
      <ContactForm id={null} init={{ type: searchParams.tipe === "vendor" ? "vendor" : "pelanggan" }} />
    </>
  );
}
