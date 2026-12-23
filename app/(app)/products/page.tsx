import Link from "next/link";
import Empty from "@/components/Empty";
import PageHeader from "@/components/PageHeader";
import { rows } from "@/lib/db";
import { angka, money, rupiah, sum } from "@/lib/money";

export default async function Page() {
  const list = await rows<{ id: number; sku: string; name: string; unit: string; price: string; cost: string; stock: string }>(
    "SELECT id, sku, name, unit, price, cost, stock FROM products ORDER BY sku",
  );
  const nilai = sum(list.map((p) => money(p.stock).times(money(p.cost))));
  return (
    <>
      <PageHeader title="Produk" subtitle={`Nilai persediaan ${rupiah(nilai)}`} action={{ href: "/products/new", label: "+ Produk baru" }} />
      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead>
            <tr>
              <th>SKU</th>
              <th>Nama</th>
              <th className="num">Harga jual</th>
              <th className="num">Harga pokok</th>
              <th className="num">Stok</th>
              <th className="num">Nilai stok</th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 && <Empty cols={6} />}
            {list.map((p) => (
              <tr key={p.id}>
                <td>{p.sku}</td>
                <td>
                  <Link href={`/products/${p.id}`} className="link">
                    {p.name}
                  </Link>
                </td>
                <td className="num">{rupiah(p.price)}</td>
                <td className="num">{rupiah(p.cost)}</td>
                <td className={`num ${money(p.stock).isZero() ? "text-red-600" : ""}`}>
                  {angka(p.stock)} {p.unit}
                </td>
                <td className="num">{rupiah(money(p.stock).times(money(p.cost)))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-slate-500">Stok bertambah dari Penerimaan PO dan retur penjualan, berkurang dari Penjualan dan retur pembelian. Stok awal diisi di Saldo Awal.</p>
    </>
  );
}
