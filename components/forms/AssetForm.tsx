import { saveAssetAction } from "@/app/actions/asset";
import ActionForm from "@/components/ActionForm";
import SubmitButton from "@/components/SubmitButton";
import { today } from "@/lib/dates";
import { cashAccounts, coaOptions, CoaOpt } from "@/lib/lookup";
import { money } from "@/lib/money";

type Init = {
  name: string;
  date: string;
  cost: string;
  residual: string;
  life_months: number;
  asset_coa_id: number;
  accum_coa_id: number;
  expense_coa_id: number;
  pay_coa_id: number | null;
};

function Akun({ name, label, list, value }: { name: string; label: string; list: CoaOpt[]; value?: number }) {
  return (
    <div>
      <label className="label">{label}</label>
      <select name={name} defaultValue={value ?? ""} required className="input">
        {list.map((a) => (
          <option key={a.id} value={a.id}>
            {a.code} · {a.name}
          </option>
        ))}
      </select>
    </div>
  );
}

export default async function AssetForm({ id, init, locked }: { id: number | null; init?: Init; locked?: boolean }) {
  const [aset, beban, kas] = await Promise.all([coaOptions("type = 'aset' AND is_cash = 0"), coaOptions("type = 'beban'"), cashAccounts()]);
  const byCode = (list: CoaOpt[], code: string) => list.find((a) => a.code === code)?.id;
  return (
    <ActionForm action={saveAssetAction.bind(null, id)} className="card grid max-w-3xl gap-4 md:grid-cols-2">
      {locked && <p className="text-sm text-amber-700 md:col-span-2">Aset sudah disusutkan: hanya nama yang bisa diubah.</p>}
      <div className="md:col-span-2">
        <label className="label">Nama aset</label>
        <input name="name" defaultValue={init?.name} required maxLength={150} className="input" />
      </div>
      <fieldset disabled={locked} className="contents">
        <div>
          <label className="label">Tanggal perolehan</label>
          <input type="date" name="date" defaultValue={init?.date ?? today()} required className="input" />
        </div>
        <div>
          <label className="label">Harga perolehan</label>
          <input name="cost" inputMode="decimal" defaultValue={init ? money(init.cost).toString() : ""} required className="input" />
        </div>
        <div>
          <label className="label">Umur manfaat (bulan)</label>
          <input name="lifeMonths" type="number" min={1} defaultValue={init?.life_months ?? 48} required className="input" />
        </div>
        <div>
          <label className="label">Nilai residu</label>
          <input name="residual" inputMode="decimal" defaultValue={init ? money(init.residual).toString() : "0"} className="input" />
        </div>
        <Akun name="assetCoaId" label="Akun aset" list={aset} value={init?.asset_coa_id ?? byCode(aset, "1-2000")} />
        <Akun name="accumCoaId" label="Akun akumulasi penyusutan" list={aset} value={init?.accum_coa_id ?? byCode(aset, "1-2100")} />
        <Akun name="expenseCoaId" label="Akun beban penyusutan" list={beban} value={init?.expense_coa_id ?? byCode(beban, "6-1500")} />
        <div>
          <label className="label">Dibayar dari</label>
          <select name="payCoaId" defaultValue={init?.pay_coa_id ?? ""} className="input">
            <option value="">— aset lama (sudah di saldo awal) —</option>
            {kas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>
      </fieldset>
      <div>
        <SubmitButton />
      </div>
    </ActionForm>
  );
}
