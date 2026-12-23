-- Login admin@contoh.com / admin123 — ganti sebelum dipakai klien.

SET NAMES utf8mb4;

INSERT INTO users (name, email, password_hash) VALUES
  ('Admin', 'admin@contoh.com', '$2a$10$st81/dwfmHlYvqJb1faKgu7OuHektRY.OMM2ci1ccQbvJAw8G56y2');

INSERT INTO coa (code, name, type, is_cash) VALUES
  ('1-1000', 'Kas',                         'aset', 1),
  ('1-1100', 'Bank',                        'aset', 1);

INSERT INTO coa (code, name, type) VALUES
  ('1-1200', 'Piutang Usaha',               'aset'),
  ('1-1300', 'Persediaan Barang',           'aset'),
  ('1-2000', 'Peralatan',                   'aset'),
  ('1-2100', 'Akumulasi Penyusutan',        'aset'),
  ('2-1000', 'Utang Usaha',                 'kewajiban'),
  ('2-1100', 'Utang Lain-lain',             'kewajiban'),
  ('3-1000', 'Modal Pemilik',               'ekuitas'),
  ('3-2000', 'Prive',                       'ekuitas'),
  ('4-1000', 'Pendapatan Penjualan',        'pendapatan'),
  ('4-1100', 'Retur Penjualan',             'pendapatan'),
  ('4-2000', 'Pendapatan Lain-lain',        'pendapatan'),
  ('5-1000', 'Harga Pokok Penjualan',       'beban'),
  ('6-1000', 'Beban Gaji',                  'beban'),
  ('6-1100', 'Beban Sewa',                  'beban'),
  ('6-1200', 'Beban Listrik, Air & Internet','beban'),
  ('6-1300', 'Beban Pemasaran',             'beban'),
  ('6-1400', 'Beban Transportasi',          'beban'),
  ('6-1500', 'Beban Penyusutan',            'beban'),
  ('6-1600', 'Beban Administrasi Bank',     'beban'),
  ('6-1900', 'Beban Lain-lain',             'beban');

INSERT INTO account_mapping (`key`, coa_id)
SELECT 'piutang',    id FROM coa WHERE code = '1-1200' UNION ALL
SELECT 'persediaan', id FROM coa WHERE code = '1-1300' UNION ALL
SELECT 'utang',      id FROM coa WHERE code = '2-1000' UNION ALL
SELECT 'pendapatan', id FROM coa WHERE code = '4-1000' UNION ALL
SELECT 'hpp',        id FROM coa WHERE code = '5-1000' UNION ALL
SELECT 'retur_penjualan', id FROM coa WHERE code = '4-1100' UNION ALL
SELECT 'modal',      id FROM coa WHERE code = '3-1000';

INSERT INTO contacts (type, name, phone, email, address) VALUES
  ('pelanggan', 'Toko Sumber Rejeki', '081200000001', 'rejeki@contoh.com', 'Jl. Merdeka 10, Bandung'),
  ('pelanggan', 'CV Maju Bersama',    '081200000002', 'maju@contoh.com',   'Jl. Sudirman 21, Jakarta'),
  ('pelanggan', 'Ibu Sari',           '081200000003', NULL,                'Jl. Melati 5, Surabaya'),
  ('pelanggan', 'Pelanggan Umum',     NULL,           NULL,                NULL),
  ('vendor',    'PT Pemasok Utama',   '0221234567',   'sales@pemasok.com', 'Kawasan Industri Blok A, Bekasi'),
  ('vendor',    'UD Kemasan Jaya',    '0317654321',   NULL,                'Jl. Rungkut 8, Surabaya');

INSERT INTO products (sku, name, unit, price) VALUES
  ('PRD-001', 'Produk A',            'pcs', 75000.00),
  ('PRD-002', 'Produk B',            'pcs', 120000.00),
  ('PRD-003', 'Produk C',            'pcs', 45000.00),
  ('PRD-004', 'Paket Hemat A+C',     'set', 110000.00);
