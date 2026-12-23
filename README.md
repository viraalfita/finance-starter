# Finance Starter

Pembukuan sederhana: penjualan, PO + penerimaan barang, pembayaran bertahap, retur, beban, stok,
mutasi bank, aset & penyusutan, saldo awal, jurnal, laba rugi, neraca.
Next.js 14 · MySQL (mysql2) · Tailwind · decimal.js · zod.

## Menjalankan

```bash
npm install
cp .env.example .env     # koneksi MySQL + SESSION_SECRET
npm run db:setup         # tabel + data master + transaksi dummy 3 bulan
npm run dev
```

Login: `admin@contoh.com` / `admin123`.
Untuk klien tanpa data dummy, cukup jalankan `npm run db:apply sql/01_schema.sql` dan `sql/02_master.sql`,
lalu isi **Saldo Awal** (saldo akun + stok awal per produk).

## Struktur

```
app/(app)/      halaman (wajib login)
app/actions/    server action: validasi zod → lib → revalidate
lib/            logika: trade (jual/beli, terima, retur, bayar), bank, asset, opening, expense, journal, reports
sql/            01_schema (struktur), 02_master (data master)
scripts/        apply-sql, seed
```

## Alur

| Kejadian | Jurnal |
|---|---|
| Penjualan | Piutang / Pendapatan, HPP / Persediaan |
| Penerimaan PO | Persediaan / Utang (PO sendiri tidak berjurnal) |
| Pembayaran | Kas-Bank ↔ Piutang/Utang, boleh dicicil, tidak boleh melebihi sisa tagihan |
| Retur jual / beli | Retur Penjualan / Piutang + Persediaan / HPP; Utang / Persediaan |
| Mutasi bank | Dicocokkan ke pembayaran/beban yang sudah ada (tanpa jurnal baru), atau dibukukan ke akun lawan |
| Aset | Aset / Kas-Bank saat dibeli; penyusutan garis lurus per bulan, aman dijalankan ulang |
| Saldo awal | Satu jurnal; selisih debit-kredit masuk Modal |

Impor mutasi: CSV dengan kolom `tanggal, keterangan, debit, kredit` (pemisah `;` atau `,`, tanggal
`YYYY-MM-DD` atau `DD/MM/YYYY`). Impor file yang sama dua kali tidak membuat baris dobel.

## Aturan

- Uang selalu `DECIMAL(18,2)` / `Decimal`, tidak pernah float. Input angka dari form lewat `nominal` (`lib/form.ts`).
- Jurnal dibuat saat transaksi disimpan, dikunci `source_type + source_id`. Simpan ulang menimpa jurnalnya, hapus transaksi ikut menghapus jurnalnya.
- Laporan dibaca dari jurnal, bukan dari tabel transaksi.
- Stok hanya berubah lewat stok awal, penerimaan, penjualan, dan retur.
- Dokumen yang sudah punya penerimaan/retur tidak bisa diedit; hapus turunannya dulu.
- Migrasi append-only: perubahan tabel jadi file baru `sql/03_…`.

## Batasan

- Harga pokok = rata-rata stok awal + semua penerimaan. Saldo Persediaan bisa meleset tipis dari stok × harga pokok. Ganti `recalcCost()` di `lib/trade.ts` bila butuh FIFO.
- PO yang dibayar sebelum barang diterima tercatat sebagai saldo debit di Utang (uang muka), bukan akun tersendiri.
- Lebih bayar karena retur sesudah lunas dikembalikan lewat jurnal manual.
- Akun bawaan yang diganti di halaman COA hanya berlaku untuk transaksi berikutnya.

## Perintah

`npm run dev` · `npm test` · `npm run typecheck` · `npm run build`
