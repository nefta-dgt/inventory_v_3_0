-- Jalankan di schema assets, database company_staging (staging)
BEGIN;

CREATE TYPE assets.asset_status_enum AS ENUM (
    'in_use', 'available', 'return', 'maintenance', 'gone'
);

CREATE TYPE assets.condition_enum AS ENUM (
    'Brand New', 'Good', 'A little Broken', 'Broken', 'Need to Repair'
);

CREATE TABLE assets.movement_assets (
    id            SERIAL PRIMARY KEY,
    "timestamp"   TIMESTAMP NOT NULL DEFAULT NOW(),
    user_id       UUID REFERENCES hr.users(user_id) ON DELETE SET NULL,
    sku_id        VARCHAR(20) NOT NULL REFERENCES assets.sku_assets(sku_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    date          DATE NOT NULL DEFAULT CURRENT_DATE,
    asset_status  assets.asset_status_enum NOT NULL,
    location      VARCHAR(150),
    assigned_to   VARCHAR(100),
    condition     assets.condition_enum,
    remarks       TEXT
);

COMMIT;
