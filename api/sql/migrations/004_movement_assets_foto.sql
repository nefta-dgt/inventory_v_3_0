-- Jalankan di schema assets, database company_staging (staging)
BEGIN;

ALTER TABLE assets.movement_assets
    ADD COLUMN foto TEXT[] NOT NULL DEFAULT '{}';

COMMIT;
