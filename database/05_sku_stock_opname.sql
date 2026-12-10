-- SKU Assets + Stock Opname Assets
-- Initial assets dipindah ke master SKU: items_name & serial_number pindah ke sku_assets,
-- initial_assets.id diganti sku_id (FK ke sku_assets).
SET search_path TO inventory, public;

-- ---------- Master SKU ----------
CREATE SEQUENCE sku_assets_seq;

CREATE TABLE sku_assets (
    sku_id         VARCHAR(20) PRIMARY KEY DEFAULT 'AST-' || lpad(nextval('inventory.sku_assets_seq')::text, 5, '0'),
    "timestamp"    TIMESTAMP NOT NULL DEFAULT NOW(),
    user_id        UUID REFERENCES hr.users(user_id) ON DELETE SET NULL,
    item_name      VARCHAR(150) NOT NULL,
    unit           VARCHAR(20) NOT NULL DEFAULT 'unit',
    serial_number  VARCHAR(100),
    merk           VARCHAR(100),
    remarks        TEXT,
    foto           VARCHAR(255)
);
ALTER SEQUENCE sku_assets_seq OWNED BY sku_assets.sku_id;
CREATE UNIQUE INDEX uq_sku_assets_sn ON sku_assets(serial_number) WHERE serial_number IS NOT NULL;

-- ---------- Initial assets -> pakai sku_id ----------
-- 1) barang initial yang belum ada di sku_assets dimasukkan
ALTER TABLE initial_assets ADD COLUMN sku_id VARCHAR(20);

INSERT INTO sku_assets (item_name, unit, serial_number)
SELECT DISTINCT ia.items_name, CASE WHEN ia.serial_number IS NOT NULL THEN 'unit' ELSE 'pcs' END, ia.serial_number
FROM initial_assets ia
WHERE NOT EXISTS (
  SELECT 1 FROM sku_assets s
  WHERE s.item_name = ia.items_name AND s.serial_number IS NOT DISTINCT FROM ia.serial_number);

UPDATE initial_assets ia SET sku_id = s.sku_id
FROM sku_assets s
WHERE s.item_name = ia.items_name AND s.serial_number IS NOT DISTINCT FROM ia.serial_number;

-- 2) id diganti sku_id
ALTER TABLE initial_assets DROP CONSTRAINT initial_assets_pkey;
ALTER TABLE initial_assets DROP COLUMN id;
ALTER TABLE initial_assets DROP COLUMN items_name;
ALTER TABLE initial_assets DROP COLUMN serial_number;
ALTER TABLE initial_assets ALTER COLUMN sku_id SET NOT NULL;
ALTER TABLE initial_assets ADD PRIMARY KEY (sku_id);
ALTER TABLE initial_assets ADD FOREIGN KEY (sku_id) REFERENCES sku_assets(sku_id) ON UPDATE CASCADE ON DELETE RESTRICT;

-- ---------- Stock Opname ----------
CREATE TYPE asset_condition_enum AS ENUM ('Baik', 'Rusak Ringan', 'Rusak Berat', 'Hilang');

CREATE TABLE stock_opname_assets (
    id           SERIAL PRIMARY KEY,
    "timestamp"  TIMESTAMP NOT NULL DEFAULT NOW(),
    user_id      UUID REFERENCES hr.users(user_id) ON DELETE SET NULL,
    so_date      DATE NOT NULL DEFAULT CURRENT_DATE,
    sku_id       VARCHAR(20) NOT NULL REFERENCES sku_assets(sku_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    qty          INT NOT NULL CHECK (qty >= 0),
    condition    asset_condition_enum NOT NULL DEFAULT 'Baik',
    location     VARCHAR(150) NOT NULL,
    pic          VARCHAR(100) NOT NULL
);
CREATE INDEX idx_so_sku ON stock_opname_assets(sku_id);
CREATE INDEX idx_so_date ON stock_opname_assets(so_date);

-- ---------- Data dummy ----------
-- SKU tambahan (tanpa initial)
INSERT INTO sku_assets (item_name, unit, serial_number, merk, remarks)
VALUES ('Tablet', 'unit', 'TAB-' || upper(substr(md5(random()::text), 1, 8)), 'Samsung Galaxy Tab A9', 'Untuk checklist lapangan'),
       ('Handy Talky', 'unit', 'HT-' || upper(substr(md5(random()::text), 1, 8)), 'Motorola', NULL),
       ('Tangga Lipat', 'pcs', NULL, 'Krisbow', NULL),
       ('Fire Extinguisher 6kg', 'pcs', NULL, 'Yamato', 'Cek tekanan tiap bulan');

-- Merk untuk SKU hasil migrasi
UPDATE sku_assets SET merk = split_part(item_name, ' ', 2) WHERE merk IS NULL AND item_name LIKE '% %';
UPDATE sku_assets s SET merk = m.merk
FROM (VALUES
  ('Genset 10 kVA Yanmar','Yanmar'), ('Helm Safety','MSA'), ('Kompresor Angin','Lakoni'),
  ('Kursi Kantor','Chitose'), ('Lemari Arsip','Brother'), ('Meja Kerja','Informa'),
  ('Mesin Las Lakoni','Lakoni'), ('PC Desktop Dell OptiPlex','Dell'), ('Pipa Pompa Beton 3m','Schwing'),
  ('Pompa Beton Portable Sany','Sany'), ('Server Rack 42U','Indorack')
) AS m(item_name, merk)
WHERE s.item_name = m.item_name;

-- Stock opname acak: 2 periode untuk tiap SKU
INSERT INTO stock_opname_assets (so_date, sku_id, qty, condition, location, pic, user_id)
SELECT p.so_date, s.sku_id,
       COALESCE(ia.qty, 1 + floor(random() * 5)::int),
       (ARRAY['Baik','Baik','Baik','Baik','Rusak Ringan','Rusak Berat','Hilang'])[1 + floor(random() * 7)::int]::asset_condition_enum,
       COALESCE(ia.location, 'Gudang Cikarang'),
       (ARRAY['Andi Pratama','Siti Rahma','Budi Santoso','Maya Lestari'])[1 + floor(random() * 4)::int],
       (SELECT user_id FROM hr.users WHERE is_active ORDER BY random() LIMIT 1)
FROM sku_assets s
LEFT JOIN initial_assets ia ON ia.sku_id = s.sku_id
CROSS JOIN (VALUES (DATE '2026-06-30'), (DATE '2026-12-05')) AS p(so_date);
