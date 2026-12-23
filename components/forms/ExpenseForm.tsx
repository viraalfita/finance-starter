import { saveExpenseAction } from "@/app/actions/expenses";
import ActionForm from "@/components/ActionForm";
import SubmitButton from "@/components/SubmitButton";
import { today } from "@/lib/dates";
import { cashAccounts, expenseAccounts } from "@/lib/lookup";
import { money } from "@/lib/money";

type Init = { date: string; coa_id: number; pay_coa_id: number; amount: string; description: string };

export default async function ExpenseForm({ id, init }: { id: number | null; init?: Init }) {
  const [beban, kas] = await Promise.all([expenseAccounts(), cashAccounts()]);
  return (
    <ActionForm action={saveExpenseAction.bind(null, id)} className="card grid max-w-2xl gap-4 md:grid-cols-2">
      <div>
        <label className="label">Tanggal</label>
        <input type="date" name="date" defaultValue={init?.date ?? today()} required className="input" />
      </div>
      <div>
        <label className="label">Nominal (Rp)</label>
        <input name="amount" inputMode="decimal" defaultValue={init ? money(init.amount).toString() : ""} required className="input" />
      </div>
      <div>
        <label className="label">Akun beban</label>
        <select name="coaId" defaultValue={init?.coa_id ?? ""} required className="input">
          <option value="">— pilih —</option>
          {beban.map((a) => (
            <option key={a.id} value={a.id}>
              {a.code} · {a.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="label">Dibayar dari</label>
        <select name="payCoaId" defaultValue={init?.pay_coa_id ?? kas[0]?.id ?? ""} required className="input">
          {kas.map((a) => (
            <option key={a.id} value={a.id}>
              {a.code} · {a.name}
            </option>
          ))}
        </select>
      </div>
      <div className="md:col-span-2">
        <label className="label">Keterangan</label>
        <input name="description" defaultValue={init?.description} required maxLength={255} className="input" />
      </div>
      <div>
        <SubmitButton />
      </div>
    </ActionForm>
  );
}
