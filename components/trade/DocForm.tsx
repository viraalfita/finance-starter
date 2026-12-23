"use client";
import { Decimal } from "decimal.js";
import { useState } from "react";
import ActionForm from "@/components/ActionForm";
import SubmitButton from "@/components/SubmitButton";
import type { FormState } from "@/lib/form";
import type { CoaOpt, ContactOpt, ProductOpt } from "@/lib/lookup";
import { angka, money, rupiah } from "@/lib/money";

type Row = { productId: string; qty: string; price: string };
type DocInitial = { date: string; contactId: string; note: string; items: Row[] };

export default function DocForm({
  kind,
  action,
  contacts,
  products,
  initial,
  cashAccounts,
}: {
  kind: "sale" | "purchase";
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  contacts: ContactOpt[];
  products: ProductOpt[];
  initial: DocInitial;
  /** Hanya untuk penjualan baru: pilihan "dibayar penuh ke". */
  cashAccounts?: CoaOpt[];
}) {
  const [rows, setRows] = useState<Row[]>(initial.items.length ? initial.items : [{ productId: "", qty: "1", price: "" }]);
  const total = rows.reduce((a, r) => a.plus(money(r.qty).times(money(r.price))), new Decimal(0));

  const update = (i: number, patch: Partial<Row>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const pickProduct = (i: number, id: string) => {
    const p = products.find((x) => String(x.id) === id);
    update(i, { productId: id, price: p ? money(kind === "sale" ? p.price : p.cost).toFixed(0) : "" });
  };

  return (
    <ActionForm action={action} className="space-y-5">
      <input type="hidden" name="items" value={JSON.stringify(rows.filter((r) => r.productId))} />
      <div className="card grid gap-4 md:grid-cols-3">
        <div>
          <label className="label">Tanggal</label>
          <input type="date" name="date" defaultValue={initial.date} required className="input" />
        </div>
        <div>
          <label className="label">{kind === "sale" ? "Pelanggan" : "Vendor"}</label>
          <select name="contactId" defaultValue={initial.contactId} className="input">
            <option value="">— tanpa nama —</option>
            {contacts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        {cashAccounts && (
          <div>
            <label className="label">Dibayar penuh ke</label>
            <select name="payCoaId" defaultValue="" className="input">
              <option value="">— belum dibayar —</option>
              {cashAccounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="md:col-span-2">
          <label className="label">Catatan</label>
          <input name="note" defaultValue={initial.note} className="input" maxLength={255} />
        </div>
      </div>

      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead>
            <tr>
              <th>Produk</th>
              <th className="w-28">Qty</th>
              <th className="w-40">Harga</th>
              <th className="num w-40">Subtotal</th>
              <th className="w-10"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const p = products.find((x) => String(x.id) === r.productId);
              return (
                <tr key={i}>
                  <td>
                    <select value={r.productId} onChange={(e) => pickProduct(i, e.target.value)} className="input">
                      <option value="">— pilih produk —</option>
                      {products.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.sku} · {x.name}
                        </option>
                      ))}
                    </select>
                    {p && kind === "sale" && (
                      <div className="mt-1 text-xs text-slate-400">
                        Stok {angka(p.stock)} {p.unit} · HPP {rupiah(p.cost)}
                      </div>
                    )}
                  </td>
                  <td>
                    <input value={r.qty} onChange={(e) => update(i, { qty: e.target.value })} inputMode="decimal" className="input" />
                  </td>
                  <td>
                    <input value={r.price} onChange={(e) => update(i, { price: e.target.value })} inputMode="decimal" className="input" />
                  </td>
                  <td className="num">{rupiah(money(r.qty).times(money(r.price)))}</td>
                  <td>
                    {rows.length > 1 && (
                      <button type="button" onClick={() => setRows(rows.filter((_, j) => j !== i))} className="text-slate-400 hover:text-red-600">
                        ✕
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={3} className="px-3 py-3">
                <button type="button" onClick={() => setRows([...rows, { productId: "", qty: "1", price: "" }])} className="link text-sm">
                  + Tambah baris
                </button>
              </td>
              <td className="num px-3 py-3 font-bold">{rupiah(total)}</td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>

      <SubmitButton />
    </ActionForm>
  );
}
