import { saveContactAction } from "@/app/actions/master";
import ActionForm from "@/components/ActionForm";
import SubmitButton from "@/components/SubmitButton";

type Init = { type: string; name: string; phone: string | null; email: string | null; address: string | null };

export default function ContactForm({ id, init }: { id: number | null; init?: Partial<Init> }) {
  return (
    <ActionForm action={saveContactAction.bind(null, id)} className="card grid max-w-2xl gap-4 md:grid-cols-2">
      <div>
        <label className="label">Jenis</label>
        <select name="type" defaultValue={init?.type ?? "pelanggan"} className="input">
          <option value="pelanggan">Pelanggan</option>
          <option value="vendor">Vendor</option>
        </select>
      </div>
      <div>
        <label className="label">Nama</label>
        <input name="name" defaultValue={init?.name} required maxLength={150} className="input" />
      </div>
      <div>
        <label className="label">Telepon</label>
        <input name="phone" defaultValue={init?.phone ?? ""} maxLength={30} className="input" />
      </div>
      <div>
        <label className="label">Email</label>
        <input name="email" type="email" defaultValue={init?.email ?? ""} maxLength={150} className="input" />
      </div>
      <div className="md:col-span-2">
        <label className="label">Alamat</label>
        <input name="address" defaultValue={init?.address ?? ""} maxLength={255} className="input" />
      </div>
      <div>
        <SubmitButton />
      </div>
    </ActionForm>
  );
}
