-- Jalankan di schema assets, database company_staging (staging)
-- Selaraskan movement_assets.condition dengan asset_condition_enum (Baik/Rusak Ringan/Rusak Berat/Hilang),
-- sama seperti stock_opname_assets.condition, supaya cocok dengan pilihan Condition di form Initial Balance.
-- Tabel movement_assets belum pernah diisi dari aplikasi, jadi kolom lama dibuang langsung tanpa migrasi data.
BEGIN;

ALTER TABLE assets.movement_assets DROP COLUMN condition;
ALTER TABLE assets.movement_assets ADD COLUMN condition assets.asset_condition_enum;

COMMIT;
