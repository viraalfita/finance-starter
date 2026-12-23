import Link from "next/link";
import { saveMappingAction } from "@/app/actions/master";
import ActionForm from "@/components/ActionForm";
import PageHeader from "@/components/PageHeader";
import SubmitButton from "@/components/SubmitButton";
import { rows } from "@/lib/db";
import { MAPPING_KEYS, MAPPING_LABEL } from "@/lib/journal";

const JENIS: Record<string, string> = { aset: "Aset", kewajiban: "Kewajiban", ekuitas: "Ekuitas", pendapatan: "Pendapatan", beban: "Beban" };

export default async function Page() {
  const [coa, mapping] = await Promise.all([
    rows<{ id: number; code: string; name: string; type: string; is_cash: number; is_active: number }>(
      "SELECT id, code, name, type, is_cash, is_active FROM coa ORDER BY code",
    ),
    rows<{ key: string; coa_id: number }>("SELECT `key`, coa_id FROM account_mapping"),
  ]);
  const m = Object.fromEntries(mapping.map((x) => [x.key, x.coa_id]));
  const aktif = coa.filter((a) => a.is_active);
  return (
    <>
      <PageHeader title="Akun (COA)" action={{ href: "/coa/new", label: "+ Akun baru" }} />

      <ActionForm action={saveMappingAction} className="card mb-6">
        <h2 className="mb-1 font-semibold text-slate-900">Akun bawaan jurnal otomatis</h2>
        <p className="mb-4 text-sm text-slate-500">Dipakai saat penjualan & pembelian disimpan. Perubahan berlaku untuk transaksi yang disimpan sesudahnya.</p>
        <div className="grid gap-4 md:grid-cols-3">
          {MAPPING_KEYS.map((k) => (
            <div key={k}>
              <label className="label">{MAPPING_LABEL[k]}</label>
              <select name={k} defaultValue={m[k] ?? ""} className="input">
                <option value="">— pilih —</option>
                {aktif.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.code} · {a.name}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
        <div className="mt-4">
          <SubmitButton>Simpan akun bawaan</SubmitButton>
        </div>
      </ActionForm>

      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead>
            <tr>
              <th>Kode</th>
              <th>Nama</th>
              <th>Jenis</th>
              <th>Keterangan</th>
            </tr>
          </thead>
          <tbody>
            {coa.map((a) => (
              <tr key={a.id} className={a.is_active ? "" : "opacity-50"}>
                <td className="tabular-nums">{a.code}</td>
                <td>
                  <Link href={`/coa/${a.id}`} className="link">
                    {a.name}
                  </Link>
                </td>
                <td>{JENIS[a.type]}</td>
                <td className="text-xs text-slate-500">
                  {a.is_cash ? "Kas/bank" : ""}
                  {a.is_active ? "" : " Nonaktif"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
