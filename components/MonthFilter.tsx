export default function MonthFilter({ value, extra }: { value: string; extra?: React.ReactNode }) {
  return (
    <form className="mb-4 flex flex-wrap items-end gap-2">
      <div>
        <label className="label">Bulan</label>
        <input type="month" name="bulan" defaultValue={value} className="input" />
      </div>
      {extra}
      <button className="btn-ghost">Tampilkan</button>
    </form>
  );
}
