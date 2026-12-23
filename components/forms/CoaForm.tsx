import { saveCoaAction } from "@/app/actions/master";
import ActionForm from "@/components/ActionForm";
import SubmitButton from "@/components/SubmitButton";

type Init = { code: string; name: string; type: string; is_cash: number; is_active: number };

export default function CoaForm({ id, init }: { id: number | null; init?: Init }) {
  return (
    <ActionForm action={saveCoaAction.bind(null, id)} className="card grid max-w-2xl gap-4 md:grid-cols-2">
      <div>
        <label className="label">Kode</label>
        <input name="code" defaultValue={init?.code} required maxLength={20} className="input" placeholder="6-1500" />
      </div>
      <div>
        <label className="label">Nama akun</label>
        <input name="name" defaultValue={init?.name} required maxLength={120} className="input" />
      </div>
      <div>
        <label className="label">Jenis</label>
        <select name="type" defaultValue={init?.type ?? "beban"} className="input">
          <option value="aset">Aset</option>
          <option value="kewajiban">Kewajiban</option>
          <option value="ekuitas">Ekuitas</option>
          <option value="pendapatan">Pendapatan</option>
          <option value="beban">Beban</option>
        </select>
      </div>
      <div className="flex flex-col justify-end gap-2 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="is_cash" value="1" defaultChecked={init?.is_cash === 1} />
          Akun kas/bank (bisa dipakai membayar)
        </label>
        {id && (
          <label className="flex items-center gap-2">
            <input type="checkbox" name="is_active" value="1" defaultChecked={init?.is_active !== 0} />
            Aktif
          </label>
        )}
      </div>
      <div>
        <SubmitButton />
      </div>
    </ActionForm>
  );
}
