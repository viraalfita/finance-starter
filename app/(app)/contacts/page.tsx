import clsx from "clsx";
import Link from "next/link";
import Empty from "@/components/Empty";
import PageHeader from "@/components/PageHeader";
import { rows } from "@/lib/db";

export default async function Page({ searchParams }: { searchParams: { tipe?: string } }) {
  const tipe = searchParams.tipe === "vendor" ? "vendor" : "pelanggan";
  const list = await rows<{ id: number; name: string; phone: string | null; email: string | null; address: string | null }>(
    "SELECT id, name, phone, email, address FROM contacts WHERE type = ? ORDER BY name",
    [tipe],
  );
  return (
    <>
      <PageHeader title="Kontak" action={{ href: `/contacts/new?tipe=${tipe}`, label: "+ Kontak baru" }} />
      <div className="mb-4 flex gap-2">
        {(["pelanggan", "vendor"] as const).map((t) => (
          <Link key={t} href={`/contacts?tipe=${t}`} className={clsx(t === tipe ? "btn" : "btn-ghost", "capitalize")}>
            {t}
          </Link>
        ))}
      </div>
      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead>
            <tr>
              <th>Nama</th>
              <th>Telepon</th>
              <th>Email</th>
              <th>Alamat</th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 && <Empty cols={4} />}
            {list.map((c) => (
              <tr key={c.id}>
                <td>
                  <Link href={`/contacts/${c.id}`} className="link">
                    {c.name}
                  </Link>
                </td>
                <td>{c.phone ?? "-"}</td>
                <td>{c.email ?? "-"}</td>
                <td>{c.address ?? "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
