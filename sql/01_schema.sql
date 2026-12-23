-- Uang selalu DECIMAL(18,2). Perubahan struktur: file baru (03_...), jangan ubah file ini.

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Saldo normal: aset & beban di debit, sisanya kredit.
CREATE TABLE IF NOT EXISTS coa (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  code       VARCHAR(20)  NOT NULL UNIQUE,
  name       VARCHAR(120) NOT NULL,
  type       ENUM('aset','kewajiban','ekuitas','pendapatan','beban') NOT NULL,
  is_cash    TINYINT(1) NOT NULL DEFAULT 0,
  is_active  TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Akun untuk jurnal otomatis: piutang, persediaan, utang, pendapatan, hpp, retur_penjualan, modal.
CREATE TABLE IF NOT EXISTS account_mapping (
  `key`  VARCHAR(30) PRIMARY KEY,
  coa_id INT NOT NULL,
  CONSTRAINT fk_mapping_coa FOREIGN KEY (coa_id) REFERENCES coa(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS contacts (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  type       ENUM('pelanggan','vendor') NOT NULL,
  name       VARCHAR(150) NOT NULL,
  phone      VARCHAR(30)  NULL,
  email      VARCHAR(150) NULL,
  address    VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_contacts_type (type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- stock & cost hanya diubah oleh saldo awal, penerimaan, penjualan, dan retur.
CREATE TABLE IF NOT EXISTS products (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  sku        VARCHAR(50)  NOT NULL UNIQUE,
  name       VARCHAR(150) NOT NULL,
  unit       VARCHAR(20)  NOT NULL DEFAULT 'pcs',
  price      DECIMAL(18,2) NOT NULL DEFAULT 0,
  cost       DECIMAL(18,2) NOT NULL DEFAULT 0,
  stock      DECIMAL(18,2) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sales (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  number      VARCHAR(30) NOT NULL UNIQUE,
  date        DATE NOT NULL,
  contact_id  INT NULL,
  total       DECIMAL(18,2) NOT NULL DEFAULT 0,
  note        VARCHAR(255) NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_sales_date (date),
  CONSTRAINT fk_sales_contact FOREIGN KEY (contact_id) REFERENCES contacts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- cost dibekukan saat terjual (dasar HPP).
CREATE TABLE IF NOT EXISTS sales_items (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  sale_id    INT NOT NULL,
  product_id INT NOT NULL,
  qty        DECIMAL(18,2) NOT NULL,
  price      DECIMAL(18,2) NOT NULL,
  cost       DECIMAL(18,2) NOT NULL DEFAULT 0,
  CONSTRAINT fk_si_sale FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE,
  CONSTRAINT fk_si_product FOREIGN KEY (product_id) REFERENCES products(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Pembelian = PO. Stok & utang baru timbul saat barang diterima (receipts).
CREATE TABLE IF NOT EXISTS purchases (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  number      VARCHAR(30) NOT NULL UNIQUE,
  date        DATE NOT NULL,
  contact_id  INT NULL,
  total       DECIMAL(18,2) NOT NULL DEFAULT 0,
  note        VARCHAR(255) NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_purchases_date (date),
  CONSTRAINT fk_purchases_contact FOREIGN KEY (contact_id) REFERENCES contacts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS purchase_items (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  purchase_id INT NOT NULL,
  product_id  INT NOT NULL,
  qty         DECIMAL(18,2) NOT NULL,
  price       DECIMAL(18,2) NOT NULL,
  CONSTRAINT fk_pi_purchase FOREIGN KEY (purchase_id) REFERENCES purchases(id) ON DELETE CASCADE,
  CONSTRAINT fk_pi_product FOREIGN KEY (product_id) REFERENCES products(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS expenses (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  date        DATE NOT NULL,
  coa_id      INT NOT NULL,
  pay_coa_id  INT NOT NULL,
  amount      DECIMAL(18,2) NOT NULL,
  description VARCHAR(255) NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_expenses_date (date),
  CONSTRAINT fk_exp_coa FOREIGN KEY (coa_id) REFERENCES coa(id),
  CONSTRAINT fk_exp_pay FOREIGN KEY (pay_coa_id) REFERENCES coa(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS receipts (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  number      VARCHAR(30) NOT NULL UNIQUE,
  purchase_id INT NOT NULL,
  date        DATE NOT NULL,
  note        VARCHAR(255) NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_rcv_purchase FOREIGN KEY (purchase_id) REFERENCES purchases(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS receipt_items (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  receipt_id       INT NOT NULL,
  purchase_item_id INT NOT NULL,
  qty              DECIMAL(18,2) NOT NULL,
  CONSTRAINT fk_ri_receipt FOREIGN KEY (receipt_id) REFERENCES receipts(id) ON DELETE CASCADE,
  CONSTRAINT fk_ri_item FOREIGN KEY (purchase_item_id) REFERENCES purchase_items(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Pembayaran bertahap untuk penjualan (uang masuk) dan PO (uang keluar).
CREATE TABLE IF NOT EXISTS payments (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  kind       ENUM('sale','purchase') NOT NULL,
  doc_id     INT NOT NULL,
  date       DATE NOT NULL,
  coa_id     INT NOT NULL,
  amount     DECIMAL(18,2) NOT NULL,
  note       VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_payments_doc (kind, doc_id),
  CONSTRAINT fk_pay_coa FOREIGN KEY (coa_id) REFERENCES coa(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- item_id merujuk sales_items (kind sale) atau purchase_items (kind purchase).
CREATE TABLE IF NOT EXISTS returns (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  number     VARCHAR(30) NOT NULL UNIQUE,
  kind       ENUM('sale','purchase') NOT NULL,
  doc_id     INT NOT NULL,
  date       DATE NOT NULL,
  note       VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_returns_doc (kind, doc_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS return_items (
  id        INT AUTO_INCREMENT PRIMARY KEY,
  return_id INT NOT NULL,
  item_id   INT NOT NULL,
  qty       DECIMAL(18,2) NOT NULL,
  CONSTRAINT fk_rti_return FOREIGN KEY (return_id) REFERENCES returns(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- amount + masuk, − keluar. row_key mencegah impor ganda.
-- Tertaut ke payment/expense = bukti (tanpa jurnal); contra_coa_id = dibukukan sendiri (jurnal 'mutation').
CREATE TABLE IF NOT EXISTS bank_mutations (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  coa_id        INT NOT NULL,
  date          DATE NOT NULL,
  description   VARCHAR(255) NOT NULL,
  amount        DECIMAL(18,2) NOT NULL,
  row_key       CHAR(40) NOT NULL UNIQUE,
  payment_id    INT NULL,
  expense_id    INT NULL,
  contra_coa_id INT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_mut_date (coa_id, date),
  CONSTRAINT fk_mut_coa FOREIGN KEY (coa_id) REFERENCES coa(id),
  CONSTRAINT fk_mut_payment FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE SET NULL,
  CONSTRAINT fk_mut_expense FOREIGN KEY (expense_id) REFERENCES expenses(id) ON DELETE SET NULL,
  CONSTRAINT fk_mut_contra FOREIGN KEY (contra_coa_id) REFERENCES coa(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Saldo awal: satu tanggal, dibukukan sebagai jurnal ('opening', 1).
CREATE TABLE IF NOT EXISTS opening_balances (
  coa_id INT PRIMARY KEY,
  debit  DECIMAL(18,2) NOT NULL DEFAULT 0,
  credit DECIMAL(18,2) NOT NULL DEFAULT 0,
  CONSTRAINT fk_ob_coa FOREIGN KEY (coa_id) REFERENCES coa(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS opening_stock (
  product_id INT PRIMARY KEY,
  qty        DECIMAL(18,2) NOT NULL,
  cost       DECIMAL(18,2) NOT NULL,
  CONSTRAINT fk_os_product FOREIGN KEY (product_id) REFERENCES products(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- pay_coa_id NULL = aset lama (nilainya masuk lewat saldo awal), tanpa jurnal perolehan.
CREATE TABLE IF NOT EXISTS assets (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  name           VARCHAR(150) NOT NULL,
  date           DATE NOT NULL,
  cost           DECIMAL(18,2) NOT NULL,
  life_months    INT NOT NULL,
  residual       DECIMAL(18,2) NOT NULL DEFAULT 0,
  asset_coa_id   INT NOT NULL,
  accum_coa_id   INT NOT NULL,
  expense_coa_id INT NOT NULL,
  pay_coa_id     INT NULL,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ast_asset FOREIGN KEY (asset_coa_id) REFERENCES coa(id),
  CONSTRAINT fk_ast_accum FOREIGN KEY (accum_coa_id) REFERENCES coa(id),
  CONSTRAINT fk_ast_expense FOREIGN KEY (expense_coa_id) REFERENCES coa(id),
  CONSTRAINT fk_ast_pay FOREIGN KEY (pay_coa_id) REFERENCES coa(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS depreciation (
  id       INT AUTO_INCREMENT PRIMARY KEY,
  asset_id INT NOT NULL,
  month    CHAR(7) NOT NULL,
  amount   DECIMAL(18,2) NOT NULL,
  UNIQUE KEY uq_depr (asset_id, month),
  CONSTRAINT fk_depr_asset FOREIGN KEY (asset_id) REFERENCES assets(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- source_type + source_id UNIQUE: jurnal otomatis tidak bisa dobel. Manual: source_id NULL.
CREATE TABLE IF NOT EXISTS journal_entries (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  date        DATE NOT NULL,
  description VARCHAR(255) NOT NULL,
  source_type VARCHAR(30) NOT NULL DEFAULT 'manual',
  source_id   INT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_journal_source (source_type, source_id),
  KEY idx_journal_date (date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS journal_lines (
  id       INT AUTO_INCREMENT PRIMARY KEY,
  entry_id INT NOT NULL,
  coa_id   INT NOT NULL,
  debit    DECIMAL(18,2) NOT NULL DEFAULT 0,
  credit   DECIMAL(18,2) NOT NULL DEFAULT 0,
  memo     VARCHAR(255) NULL,
  CONSTRAINT fk_jl_entry FOREIGN KEY (entry_id) REFERENCES journal_entries(id) ON DELETE CASCADE,
  CONSTRAINT fk_jl_coa FOREIGN KEY (coa_id) REFERENCES coa(id),
  KEY idx_jl_coa (coa_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
