import ExpenseForm from "@/components/forms/ExpenseForm";
import PageHeader from "@/components/PageHeader";

export default function Page() {
  return (
    <>
      <PageHeader title="Beban baru" />
      <ExpenseForm id={null} />
    </>
  );
}
