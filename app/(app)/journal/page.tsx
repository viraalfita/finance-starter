import Link from "next/link";
import { deleteManualJournalAction } from "@/app/actions/journal";
import ActionForm from "@/components/ActionForm";
import MonthFilter from "@/components/MonthFilter";
import PageHeader from "@/components/PageHeader";
import SubmitButton from "@/components/SubmitButton";
import { currentMonth, isMonth, monthRange, tgl } from "@/lib/dates";
import { rows } from "@/lib/db";
import { SOURCE_HREF_SQL, SOURCE_LABEL } from "@/lib/journal";
import { rupiah } from "@/lib/money";

type Entry = { id: number; date: string; description: string; source_type: string; href: string | null };
type Line = { entry_id: number; code: string; name: string; debit: string; credit: string; memo: string | null };

const SELECT = `SELECT e.id, e.date, e.description, e.source_type, ${SOURCE_HREF_SQL} AS href FROM journal_entries e`;

export default async function Page({ searchParams }: { searchParams: { bulan?: string; sumber?: string; id?: string } }) {
  const ym = isMonth(searchParams.bulan) ? searchParams.bulan : currentMonth();
  const kind = searchParams.sumber === "sale" || searchParams.sumber === "purchase" ? searchParams.sumber : null;
  const docId = Number(searchParams.id) || 0;
  const { from, to } = monthRange(ym);
  // Dari halaman dokumen: jurnal dokumen itu beserta pembayaran, retur, dan penerimaannya.
  const entries = kind
    ? await rows<Entry>(
        `${SELECT} WHERE (e.source_type = 'sale' AND ? = 'sale' AND e.source_id = ?)
            OR (e.source_type = 'payment' AND e.source_id IN (SELECT id FROM payments WHERE kind = ? AND doc_id = ?))
            OR (e.source_type = 'return' AND e.source_id IN (SELECT id FROM returns WHERE kind = ? AND doc_id = ?))
            OR (e.source_type = 'receipt' AND ? = 'purchase' AND e.source_id IN (SELECT id FROM receipts WHERE purchase_id = ?))
          ORDER BY e.date, e.id`,
        [kind, docId, kind, docId, kind, docId, kind, docId],
      )
    : await rows<Entry>(`${SELECT} WHERE e.date BETWEEN ? AND ? ORDER BY e.date DESC, e.id DESC`, [from, to]);
  const lines = entries.length
    ? await rows<Line>(
        `SELECT l.entry_id, a.code, a.name, l.debit, l.credit, l.memo
           FROM journal_lines l JOIN coa a ON a.id = l.coa_id
          WHERE l.entry_id IN (?) ORDER BY l.id`,
        [entries.map((e) => e.id)],
      )
    : [];

  return (
    <>
      <PageHeader title="Jurnal" subtitle="Jurnal otomatis dari transaksi + jurnal manual" action={{ href: "/journal/new", label: "+ Jurnal manual" }} />
      {kind ? (
        <Link href="/journal" className="link mb-4 inline-block text-sm">
          ← Semua jurnal
        </Link>
      ) : (
        <MonthFilter value={ym} />
      )}
      {entries.length === 0 && <div className="card text-center text-slate-400">Belum ada jurnal</div>}
      <div className="space-y-4">
        {entries.map((e) => {
          const href = e.href;
          return (
            <div key={e.id} className="card p-0">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
                <div>
                  <span className="font-semibold text-slate-900">{e.description}</span>
                  <span className="ml-2 text-sm text-slate-500">{tgl(e.date)}</span>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span className="badge bg-slate-100 text-slate-600">{SOURCE_LABEL[e.source_type] ?? e.source_type}</span>
                  {href && (
                    <Link href={href} className="link">
                      Buka sumber
                    </Link>
                  )}
                  {e.source_type === "manual" && (
                    <ActionForm action={deleteManualJournalAction.bind(null, e.id)}>
                      <SubmitButton className="text-red-600 hover:underline" confirm="Hapus jurnal manual ini?">
                        Hapus
                      </SubmitButton>
                    </ActionForm>
                  )}
                </div>
              </div>
              <table className="table">
                <tbody>
                  {lines
                    .filter((l) => l.entry_id === e.id)
                    .map((l, i) => (
                      <tr key={i}>
                        <td className={Number(l.credit) > 0 ? "pl-10" : ""}>
                          {l.code} · {l.name}
                          {l.memo && <span className="ml-2 text-xs text-slate-400">{l.memo}</span>}
                        </td>
                        <td className="num w-40">{Number(l.debit) > 0 ? rupiah(l.debit) : ""}</td>
                        <td className="num w-40">{Number(l.credit) > 0 ? rupiah(l.credit) : ""}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          );
        })}
      </div>
    </>
  );
}
