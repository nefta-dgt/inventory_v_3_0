-- Jalankan di schema assets, database company_staging (staging)
BEGIN;

ALTER TABLE assets.initial_assets
    ADD COLUMN user_id UUID REFERENCES hr.users(user_id) ON DELETE SET NULL;

ALTER TABLE assets.movement_assets
    ADD COLUMN qty INTEGER;

COMMIT;
