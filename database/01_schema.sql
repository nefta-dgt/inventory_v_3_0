-- Sistem Inventaris Aset - PT Nefta Pompa Betonindo
-- Schema PostgreSQL (staging)

SET search_path TO inventory, public;

CREATE TYPE department_enum AS ENUM ('Digital', 'HR', 'Rental');

-- Inventory Assets Received (AR) - header penerimaan
CREATE TABLE inventory_assets_received (
    id_ar       SERIAL PRIMARY KEY,
    department  department_enum NOT NULL,
    date        DATE NOT NULL DEFAULT CURRENT_DATE,
    pic         VARCHAR(100) NOT NULL,
    remarks     TEXT,
    created_at  TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Inventory Assets Received Detail (ARD) - item per penerimaan
CREATE TABLE inventory_assets_received_detail (
    id_ard       SERIAL PRIMARY KEY,
    id_ar        INT NOT NULL REFERENCES inventory_assets_received(id_ar) ON DELETE CASCADE,
    nama_barang  VARCHAR(150) NOT NULL,
    merk         VARCHAR(100),
    sn           VARCHAR(100),
    qty          INT NOT NULL CHECK (qty > 0),
    unit         VARCHAR(20) NOT NULL DEFAULT 'pcs',
    remarks      TEXT,
    created_at   TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_ard_id_ar ON inventory_assets_received_detail(id_ar);

-- Inventory Assets Usage - pemakaian barang dari detail penerimaan
CREATE TABLE inventory_assets_usage (
    id          SERIAL PRIMARY KEY,
    id_ard      INT NOT NULL REFERENCES inventory_assets_received_detail(id_ard) ON DELETE RESTRICT,
    employee    VARCHAR(100) NOT NULL,
    qty         INT NOT NULL CHECK (qty > 0),
    location    VARCHAR(150) NOT NULL,
    purpose     TEXT,
    created_at  TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_usage_id_ard ON inventory_assets_usage(id_ard);

-- View stok: diterima - dipakai
CREATE VIEW v_asset_stock AS
SELECT d.id_ard, d.id_ar, d.nama_barang, d.merk, d.sn, d.unit,
       d.qty AS qty_received,
       COALESCE(SUM(u.qty), 0) AS qty_used,
       d.qty - COALESCE(SUM(u.qty), 0) AS qty_available
FROM inventory_assets_received_detail d
LEFT JOIN inventory_assets_usage u ON u.id_ard = d.id_ard
GROUP BY d.id_ard;
