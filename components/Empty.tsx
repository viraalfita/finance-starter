export default function Empty({ cols, text = "Belum ada data" }: { cols: number; text?: string }) {
  return (
    <tr>
      <td colSpan={cols} className="py-10 text-center text-slate-400">
        {text}
      </td>
    </tr>
  );
}
