const STYLE: Record<string, [string, string]> = {
  belum: ["Belum bayar", "bg-amber-100 text-amber-700"],
  sebagian: ["Bayar sebagian", "bg-sky-100 text-sky-700"],
  lunas: ["Lunas", "bg-emerald-100 text-emerald-700"],
  terima_belum: ["Belum diterima", "bg-amber-100 text-amber-700"],
  terima_sebagian: ["Diterima sebagian", "bg-sky-100 text-sky-700"],
  terima_diterima: ["Diterima", "bg-emerald-100 text-emerald-700"],
};

export default function StatusBadge({ status }: { status: string }) {
  const [label, cls] = STYLE[status] ?? [status, "bg-slate-100 text-slate-600"];
  return <span className={`badge ${cls}`}>{label}</span>;
}
