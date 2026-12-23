import { deletePaymentAction, deleteReceiptAction, deleteReturnAction, savePaymentAction, saveReceiptAction, saveReturnAction } from "@/app/actions/trade";
import ActionForm from "@/components/ActionForm";
import SubmitButton from "@/components/SubmitButton";
import { tgl, today } from "@/lib/dates";
import type { FormState } from "@/lib/form";
import type { CoaOpt } from "@/lib/lookup";
import { angka, money, rupiah } from "@/lib/money";
import type { Kind } from "@/lib/trade";

export type Item = { id: number; name: string; unit: string; qty: string; price: string; received: string; returned: string };
type Entry = { id: number; number: string; date: string; value: string };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card mt-5">
      <h2 className="mb-3 font-semibold text-slate-900">{title}</h2>
      {children}
    </section>
  );
}

function EntryList({ list, onDelete, what }: { list: Entry[]; onDelete: (id: number) => (prev: FormState) => Promise<FormState>; what: string }) {
  if (!list.length) return <p className="mb-4 text-sm text-slate-400">Belum ada {what}.</p>;
  return (
    <table className="table mb-4">
      <tbody>
        {list.map((e) => (
          <tr key={e.id}>
            <td>{e.number}</td>
            <td>{tgl(e.date)}</td>
            <td className="num">{rupiah(e.value)}</td>
            <td className="w-16 text-right">
              <ActionForm action={onDelete(e.id)}>
                <SubmitButton className="text-xs text-red-600 hover:underline" confirm={`Hapus ${e.number}? Stok & jurnalnya ikut dibatalkan.`}>
                  Hapus
                </SubmitButton>
              </ActionForm>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Tabel qty per baris barang; input bernama qty_<id baris>, dibatasi `max` tiap baris. */
function QtyForm({ action, items, max, button }: { action: (prev: FormState, fd: FormData) => Promise<FormState>; items: Item[]; max: (i: Item) => string; button: string }) {
  const open = items.filter((i) => money(max(i)).gt(0));
  if (!open.length) return null;
  return (
    <ActionForm action={action} className="space-y-3 border-t border-slate-100 pt-4">
      <div className="flex flex-wrap gap-3">
        <div>
          <label className="label">Tanggal</label>
          <input type="date" name="date" defaultValue={today()} required className="input" />
        </div>
        <div className="flex-1">
          <label className="label">Catatan</label>
          <input name="note" maxLength={255} className="input" />
        </div>
      </div>
      <table className="table">
        <thead>
          <tr>
            <th>Barang</th>
            <th className="num">Bisa</th>
            <th className="w-36">Qty</th>
          </tr>
        </thead>
        <tbody>
          {open.map((i) => (
            <tr key={i.id}>
              <td>{i.name}</td>
              <td className="num">
                {angka(max(i))} {i.unit}
              </td>
              <td>
                <input name={`qty_${i.id}`} inputMode="decimal" placeholder="0" className="input" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <SubmitButton>{button}</SubmitButton>
    </ActionForm>
  );
}

export function Receipts({ purchaseId, items, list }: { purchaseId: number; items: Item[]; list: Entry[] }) {
  return (
    <Section title="Penerimaan barang">
      <EntryList list={list} what="penerimaan" onDelete={(id) => deleteReceiptAction.bind(null, id, purchaseId)} />
      <QtyForm action={saveReceiptAction.bind(null, purchaseId)} items={items} max={(i) => money(i.qty).minus(money(i.received)).toString()} button="Simpan penerimaan" />
    </Section>
  );
}

export function Returns({ kind, docId, items, list }: { kind: Kind; docId: number; items: Item[]; list: Entry[] }) {
  const max = (i: Item) => money(kind === "sale" ? i.qty : i.received).minus(money(i.returned)).toString();
  return (
    <Section title={kind === "sale" ? "Retur dari pelanggan" : "Retur ke vendor"}>
      <EntryList list={list} what="retur" onDelete={(id) => deleteReturnAction.bind(null, id, kind, docId)} />
      <QtyForm action={saveReturnAction.bind(null, kind, docId)} items={items} max={max} button="Simpan retur" />
    </Section>
  );
}

type Payment = { id: number; date: string; akun: string; amount: string; note: string | null; mutasi: number | null };

export function Payments({ kind, docId, list, cash, sisa }: { kind: Kind; docId: number; list: Payment[]; cash: CoaOpt[]; sisa: string }) {
  return (
    <Section title="Pembayaran">
      {list.length ? (
        <table className="table mb-4">
          <tbody>
            {list.map((p) => (
              <tr key={p.id}>
                <td>{tgl(p.date)}</td>
                <td>
                  {p.akun}
                  {p.note && <span className="ml-2 text-xs text-slate-400">{p.note}</span>}
                  {p.mutasi && <span className="badge ml-2 bg-emerald-50 text-emerald-700">cocok mutasi</span>}
                </td>
                <td className="num">{rupiah(p.amount)}</td>
                <td className="w-16 text-right">
                  <ActionForm action={deletePaymentAction.bind(null, p.id, kind, docId)}>
                    <SubmitButton className="text-xs text-red-600 hover:underline" confirm="Hapus pembayaran ini?">
                      Hapus
                    </SubmitButton>
                  </ActionForm>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="mb-4 text-sm text-slate-400">Belum ada pembayaran.</p>
      )}
      {money(sisa).gt(0) && (
        <ActionForm action={savePaymentAction.bind(null, kind, docId)} className="flex flex-wrap items-end gap-3 border-t border-slate-100 pt-4">
          <div>
            <label className="label">Tanggal</label>
            <input type="date" name="date" defaultValue={today()} required className="input" />
          </div>
          <div>
            <label className="label">{kind === "sale" ? "Diterima di" : "Dibayar dari"}</label>
            <select name="coaId" className="input">
              {cash.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Nominal</label>
            <input name="amount" inputMode="decimal" defaultValue={money(sisa).toFixed(0)} required className="input" />
          </div>
          <div className="flex-1">
            <label className="label">Catatan</label>
            <input name="note" maxLength={255} className="input" placeholder="mis. DP, cicilan 1" />
          </div>
          <SubmitButton>Catat pembayaran</SubmitButton>
        </ActionForm>
      )}
    </Section>
  );
}
