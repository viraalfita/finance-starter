import { saveProductAction } from "@/app/actions/master";
import ActionForm from "@/components/ActionForm";
import SubmitButton from "@/components/SubmitButton";
import { money } from "@/lib/money";

type Init = { sku: string; name: string; unit: string; price: string; cost: string };

export default function ProductForm({ id, init }: { id: number | null; init?: Init }) {
  return (
    <ActionForm action={saveProductAction.bind(null, id)} className="card grid max-w-2xl gap-4 md:grid-cols-2">
      <div>
        <label className="label">SKU</label>
        <input name="sku" defaultValue={init?.sku} required maxLength={50} className="input" />
      </div>
      <div>
        <label className="label">Nama</label>
        <input name="name" defaultValue={init?.name} required maxLength={150} className="input" />
      </div>
      <div>
        <label className="label">Satuan</label>
        <input name="unit" defaultValue={init?.unit ?? "pcs"} required maxLength={20} className="input" />
      </div>
      <div>
        <label className="label">Harga jual (Rp)</label>
        <input name="price" inputMode="decimal" defaultValue={init ? money(init.price).toString() : "0"} required className="input" />
      </div>
      <div>
        <label className="label">Harga pokok (Rp)</label>
        <input name="cost" inputMode="decimal" defaultValue={init ? money(init.cost).toString() : "0"} required className="input" />
        <p className="mt-1 text-xs text-slate-400">Otomatis dihitung ulang dari rata-rata pembelian.</p>
      </div>
      <div className="md:col-span-2">
        <SubmitButton />
      </div>
    </ActionForm>
  );
}
