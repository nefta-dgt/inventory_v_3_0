-- Run in schema inventory, database company_staging (staging), after 010-014.
-- New Goods Received structure: docs/dokumentasi/goods-received/goods-received_architecture.id.md
-- The old tables are kept unchanged under the names *_old, because goods_received_allocation, maintenance_expenses,
-- and purchase_order_grd_match refer to them. These follow the rename and keep using the old data.
-- The old data is not copied: old items have no purchase request item.
-- New numbers start with GR-, which no old number does.
-- Undo with ../rollback/015_goods_received.sql
BEGIN;

ALTER TABLE inventory.goods_received RENAME TO goods_received_old;
ALTER TABLE inventory.goods_received_detail RENAME TO goods_received_detail_old;
-- Index names are unique per schema, so the old ones make room for the new tables.
ALTER INDEX inventory.goods_received_pkey RENAME TO goods_received_old_pkey;
ALTER INDEX inventory.goods_received_detail_pkey RENAME TO goods_received_detail_old_pkey;

CREATE SEQUENCE inventory.gr_id_seq;

-- One record is one delivery.
CREATE TABLE inventory.goods_received (
    gr_id             VARCHAR(20) PRIMARY KEY DEFAULT 'GR-' || lpad(nextval('inventory.gr_id_seq')::text, 6, '0'),
    vendor_id         VARCHAR(20) REFERENCES inventory.vendor(vendor_id), -- empty: no PO yet and the vendor was not given
    received_date     DATE NOT NULL,
    delivery_note_no  VARCHAR(100) CHECK (btrim(delivery_note_no) <> ''),
    remarks           TEXT CHECK (btrim(remarks) <> ''),
    created_by        UUID NOT NULL REFERENCES hr.users(user_id),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    voided_by         UUID REFERENCES hr.users(user_id),
    voided_at         TIMESTAMPTZ,
    void_reason       TEXT CHECK (btrim(void_reason) <> ''),
    CONSTRAINT goods_received_void_complete CHECK (num_nonnulls(voided_by, voided_at, void_reason) IN (0, 3))
);

-- The API keeps the total received within the requested quantity, because that limit depends on other tables.
CREATE TABLE inventory.goods_received_detail (
    grd_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    gr_id    VARCHAR(20) NOT NULL REFERENCES inventory.goods_received(gr_id),
    prd_id   UUID NOT NULL REFERENCES inventory.purchase_request_detail(prd_id),
    qty      NUMERIC(14,3) NOT NULL CHECK (qty > 0),
    remarks  TEXT CHECK (btrim(remarks) <> ''),
    CONSTRAINT goods_received_detail_gr_id_prd_id_key UNIQUE (gr_id, prd_id)
);

CREATE TABLE inventory.goods_received_photo (
    photo_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    gr_id       VARCHAR(20) NOT NULL REFERENCES inventory.goods_received(gr_id),
    file        VARCHAR(100) NOT NULL UNIQUE, -- file name in api/uploads/goods-received
    created_by  UUID NOT NULL REFERENCES hr.users(user_id),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX goods_received_received_date_idx ON inventory.goods_received (received_date, gr_id);
CREATE INDEX goods_received_vendor_id_idx ON inventory.goods_received (vendor_id);
CREATE INDEX goods_received_detail_prd_id_idx ON inventory.goods_received_detail (prd_id);
CREATE INDEX goods_received_photo_gr_id_idx ON inventory.goods_received_photo (gr_id);

COMMIT;
