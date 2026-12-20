-- Jalankan di schema inventory, database company_staging (staging)
-- Tabel Purchase Request. Sengaja gagal kalau sudah ada, supaya tidak menimpa apa pun.
-- status: turunan, untuk saat ini selalu 'received' sampai revisi berikutnya.
BEGIN;

CREATE TYPE inventory.requested_department_enum AS ENUM ('inventory', 'machining', 'maintenance', 'other');

CREATE SEQUENCE inventory.pr_no_seq;

CREATE TABLE inventory.purchase_request (
    pr_id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pr_no                 VARCHAR(20) NOT NULL UNIQUE DEFAULT 'PR-' || lpad(nextval('inventory.pr_no_seq')::text, 6, '0'),
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    user_id               UUID NOT NULL REFERENCES hr.users(user_id),
    date                  DATE NOT NULL,
    request_by            VARCHAR(150) NOT NULL,
    requested_department  inventory.requested_department_enum NOT NULL,
    purchase_purpose      TEXT,
    remarks               TEXT,
    status                VARCHAR(20) GENERATED ALWAYS AS ('received') STORED
);

CREATE TABLE inventory.purchase_request_detail (
    prd_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pr_id             UUID NOT NULL REFERENCES inventory.purchase_request(pr_id),
    sku_id            VARCHAR(20) REFERENCES inventory.sku(sku_id),
    item_description  VARCHAR(255) NOT NULL,
    qty               NUMERIC(14,3) NOT NULL CHECK (qty > 0),
    unit              VARCHAR(20) NOT NULL,
    objects           TEXT[] NOT NULL DEFAULT '{}',
    remarks           TEXT,
    status            VARCHAR(10) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled'))
);

CREATE INDEX purchase_request_detail_pr_id_idx ON inventory.purchase_request_detail (pr_id);

COMMIT;
