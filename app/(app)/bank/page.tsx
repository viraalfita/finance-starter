import Link from "next/link";
import { addMutationAction, deleteMutationAction, importAction, matchAction, unlinkAction } from "@/app/actions/bank";
import ActionForm from "@/components/ActionForm";
import Empty from "@/components/Empty";
import PageHeader from "@/components/PageHeader";
import SubmitButton from "@/components/SubmitButton";
import { candidates } from "@/lib/bank";
import { currentMonth, isMonth, monthRange, tgl, today } from "@/lib/dates";
import { rows } from "@/lib/db";
import { cashAccounts, coaOptions } from "@/lib/lookup";
import { money, rupiah, sum } from "@/lib/money";

type Mut = {
  id: number;
  date: string;
  description: string;
  amount: string;
  payment_id: number | null;
  expense_id: number | null;
  contra: string | null;
  link: string | null;
};

export default async function Page({ searchParams }: { searchParams: { akun?: string; bulan?: string } }) {
  const accounts = await cashAccounts();
  const akun = accounts.find((a) => String(a.id) === searchParams.akun) ?? accounts.find((a) => a.code === "1-1100") ?? accounts[0];
  const ym = isMonth(searchParams.bulan) ? searchParams.bulan : currentMonth();
  if (!akun) return <PageHeader title="Mutasi Bank" subtitle="Belum ada akun kas/bank. Tandai akun di halaman COA." />;
  const { from, to } = monthRange(ym);

  const [list, coa, buku] = await Promise.all([
    rows<Mut>(
      `SELECT m.id, m.date, m.description, m.amount, m.payment_id, m.expense_id, a.name AS contra,
              COALESCE(CONCAT('/', IF(p.kind = 'sale', 'sales', 'purchases'), '/', p.doc_id), CONCAT('/expenses/', m.expense_id)) AS link
         FROM bank_mutations m LEFT JOIN coa a ON a.id = m.contra_coa_id LEFT JOIN payments p ON p.id = m.payment_id
        WHERE m.coa_id = ? AND m.date BETWEEN ? AND ? ORDER BY m.date, m.id`,
      [akun.id, from, to],
    ),
    coaOptions(),
    rows<{ v: string }>(
      "SELECT COALESCE(SUM(l.debit - l.credit), 0) AS v FROM journal_lines l JOIN journal_entries e ON e.id = l.entry_id WHERE l.coa_id = ? AND e.date <= ?",
      [akun.id, to],
    ),
  ]);
  const open = list.filter((m) => !m.payment_id && !m.expense_id && !m.contra);
  const options = new Map(await Promise.all(open.map(async (m) => [m.id, await candidates(m.id)] as const)));

  return (
    <>
      <PageHeader title="Mutasi Bank" subtitle={`${akun.name} · ${list.length} mutasi · ${open.length} belum dicocokkan · saldo buku per ${tgl(to)} ${rupiah(buku[0]?.v)}`} />

      <form className="mb-4 flex flex-wrap items-end gap-2">
        <div>
          <label className="label">Akun</label>
          <select name="akun" defaultValue={akun.id} className="input">
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Bulan</label>
          <input type="month" name="bulan" defaultValue={ym} className="input" />
        </div>
        <button className="btn-ghost">Tampilkan</button>
      </form>

      <div className="mb-5 grid gap-4 lg:grid-cols-2">
        <ActionForm action={importAction.bind(null, akun.id)} className="card space-y-3">
          <h2 className="font-semibold text-slate-900">Impor CSV rekening koran</h2>
          <p className="text-xs text-slate-500">Kolom: tanggal, keterangan, debit (keluar), kredit (masuk). Pemisah ; atau , — baris yang sudah pernah diimpor dilewati.</p>
          <input type="file" name="file" accept=".csv,text/csv" className="text-sm" />
          <textarea name="text" rows={3} className="input font-mono text-xs" placeholder="…atau tempel isi CSV di sini" />
          <SubmitButton>Impor</SubmitButton>
        </ActionForm>
        <ActionForm action={addMutationAction.bind(null, akun.id)} className="card grid grid-cols-2 gap-3">
          <h2 className="col-span-2 font-semibold text-slate-900">Tambah manual</h2>
          <input type="date" name="date" defaultValue={today()} required className="input" />
          <select name="arah" className="input">
            <option value="masuk">Uang masuk</option>
            <option value="keluar">Uang keluar</option>
          </select>
          <input name="description" required maxLength={255} placeholder="Keterangan" className="input" />
          <input name="amount" required inputMode="decimal" placeholder="Nominal" className="input" />
          <div className="col-span-2">
            <SubmitButton>Tambah</SubmitButton>
          </div>
        </ActionForm>
      </div>

      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>Keterangan</th>
              <th className="num">Masuk</th>
              <th className="num">Keluar</th>
              <th className="w-[420px]">Pencocokan</th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 && <Empty cols={5} text="Belum ada mutasi bulan ini" />}
            {list.map((m) => {
              const amt = money(m.amount);
              const cands = options.get(m.id);
              return (
                <tr key={m.id}>
                  <td className="whitespace-nowrap">{tgl(m.date)}</td>
                  <td>{m.description}</td>
                  <td className="num">{amt.gt(0) ? rupiah(amt) : ""}</td>
                  <td className="num">{amt.isNegative() ? rupiah(amt.abs()) : ""}</td>
                  <td>
                    {cands ? (
                      <div className="flex gap-2">
                        <ActionForm action={matchAction.bind(null, m.id)} className="flex flex-1 flex-wrap gap-2">
                          <input type="hidden" name="description" value={m.description} />
                          {cands.length > 0 ? (
                            <select name="target" className="input w-auto flex-1 py-1">
                              {cands.map((c) => (
                                <option key={`${c.type}:${c.id}`} value={`${c.type}:${c.id}`}>
                                  {c.label} ({tgl(c.date)})
                                </option>
                              ))}
                            </select>
                          ) : (
                            <select name="contraCoaId" defaultValue="" className="input w-auto flex-1 py-1">
                              <option value="">— bukukan ke akun —</option>
                              {coa
                                .filter((a) => a.id !== akun.id)
                                .map((a) => (
                                  <option key={a.id} value={a.id}>
                                    {a.code} · {a.name}
                                  </option>
                                ))}
                            </select>
                          )}
                          <SubmitButton className="btn-ghost px-3 py-1">{cands.length ? "Cocokkan" : "Bukukan"}</SubmitButton>
                        </ActionForm>
                        <ActionForm action={deleteMutationAction.bind(null, m.id)}>
                          <SubmitButton className="px-1 py-1 text-slate-400 hover:text-red-600" confirm="Hapus mutasi ini?">
                            ✕
                          </SubmitButton>
                        </ActionForm>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3 text-sm">
                        {m.link ? (
                          <Link href={m.link} className="link">
                            ✓ Cocok dengan transaksi
                          </Link>
                        ) : (
                          <span className="text-emerald-700">✓ Dibukukan ke {m.contra}</span>
                        )}
                        <ActionForm action={unlinkAction.bind(null, m.id)}>
                          <SubmitButton className="text-xs text-slate-400 hover:text-red-600">Lepas</SubmitButton>
                        </ActionForm>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
          {list.length > 0 && (
            <tfoot>
              <tr className="font-semibold">
                <td colSpan={2} className="px-3 py-2">
                  Total bulan ini
                </td>
                <td className="num px-3 py-2">{rupiah(sum(list.filter((m) => money(m.amount).gt(0)).map((m) => m.amount)))}</td>
                <td className="num px-3 py-2">{rupiah(sum(list.filter((m) => money(m.amount).isNegative()).map((m) => money(m.amount).abs())))}</td>
                <td></td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <p className="mt-3 text-xs text-slate-500">Mutasi tanpa pasangan (biaya admin, bunga) dibukukan langsung ke akunnya. ✕ menghapus mutasi yang salah impor.</p>
    </>
  );
}
