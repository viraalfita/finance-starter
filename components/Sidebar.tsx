"use client";
import clsx from "clsx";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { logoutAction } from "@/app/actions/auth";

const GROUPS = [
  { title: "Utama", items: [{ href: "/dashboard", label: "Dashboard" }] },
  {
    title: "Transaksi",
    items: [
      { href: "/sales", label: "Penjualan" },
      { href: "/purchases", label: "Pembelian (PO)" },
      { href: "/returns", label: "Retur" },
      { href: "/expenses", label: "Beban" },
      { href: "/bank", label: "Mutasi Bank" },
    ],
  },
  {
    title: "Data",
    items: [
      { href: "/products", label: "Produk" },
      { href: "/contacts", label: "Kontak" },
    ],
  },
  {
    title: "Akuntansi",
    items: [
      { href: "/journal", label: "Jurnal" },
      { href: "/coa", label: "Akun (COA)" },
      { href: "/assets", label: "Aset Tetap" },
      { href: "/opening", label: "Saldo Awal" },
      { href: "/reports/pnl", label: "Laba Rugi" },
      { href: "/reports/balance", label: "Neraca" },
    ],
  },
];

export default function Sidebar({ appName, userName }: { appName: string; userName: string }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 md:hidden">
        <span className="font-bold text-slate-900">{appName}</span>
        <button className="btn-ghost px-3 py-1" onClick={() => setOpen(!open)}>
          Menu
        </button>
      </div>
      <aside
        className={clsx(
          "fixed inset-y-0 left-0 z-30 flex w-60 flex-col border-r border-slate-200 bg-white transition-transform md:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="border-b border-slate-200 px-5 py-4">
          <div className="text-lg font-bold text-slate-900">{appName}</div>
          <div className="text-xs text-slate-500">Pembukuan</div>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-4">
          {GROUPS.map((g) => (
            <div key={g.title} className="mb-4">
              <div className="mb-1 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{g.title}</div>
              {g.items.map((it) => {
                const active = path === it.href || path.startsWith(it.href + "/");
                return (
                  <Link
                    key={it.href}
                    href={it.href}
                    onClick={() => setOpen(false)}
                    className={clsx(
                      "block rounded-lg px-3 py-2 text-sm",
                      active ? "bg-brand-50 font-semibold text-brand-dark" : "text-slate-600 hover:bg-slate-50",
                    )}
                  >
                    {it.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <form action={logoutAction} className="border-t border-slate-200 px-5 py-3 text-sm">
          <div className="truncate text-slate-600">{userName}</div>
          <button className="text-xs text-slate-400 hover:text-red-600">Keluar</button>
        </form>
      </aside>
    </>
  );
}
