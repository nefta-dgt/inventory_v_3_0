-- Jalankan di schema inventory, database company_staging (staging)
-- Pindahkan request_by dan requested_department dari purchase_request ke purchase_request_detail.
-- Nilai PR yang sudah ada disalin ke setiap barisnya sebelum kolom lama dihapus.
BEGIN;

ALTER TABLE inventory.purchase_request_detail
    ADD COLUMN request_by VARCHAR(150),
    ADD COLUMN requested_department inventory.requested_department_enum;

UPDATE inventory.purchase_request_detail d
SET request_by = pr.request_by, requested_department = pr.requested_department
FROM inventory.purchase_request pr
WHERE pr.pr_id = d.pr_id;

ALTER TABLE inventory.purchase_request_detail
    ALTER COLUMN request_by SET NOT NULL,
    ALTER COLUMN requested_department SET NOT NULL;

ALTER TABLE inventory.purchase_request
    DROP COLUMN request_by,
    DROP COLUMN requested_department;

COMMIT;
