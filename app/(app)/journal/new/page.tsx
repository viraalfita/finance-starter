import JournalForm from "@/components/forms/JournalForm";
import PageHeader from "@/components/PageHeader";
import { today } from "@/lib/dates";
import { coaOptions } from "@/lib/lookup";

export default async function Page() {
  return (
    <>
      <PageHeader title="Jurnal manual" subtitle="Untuk modal awal, penyesuaian, prive, dan transaksi lain di luar modul." />
      <JournalForm coa={await coaOptions()} today={today()} />
    </>
  );
}
