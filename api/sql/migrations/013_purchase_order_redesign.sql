-- Run in schemas inventory and finance, database company_staging (staging), after 010-012.
-- New Purchase Order structure: docs/dokumentasi/purchase-order/purchase-order_architecture.id.md
-- The old tables are kept unchanged under the names *_old, because purchase_order_grd_match and the views
-- v_allocation_value and v_sku_avg_cost depend on them. These follow the rename and keep reading the old data.
-- The old data is not copied: old items have no purchase request item.
-- PO numbers continue from the same sequence, so new numbers never repeat old ones.
-- Schema finance may be used by other systems: this only adds one table to it.
-- Undo with ../rollback/013_purchase_order_redesign.sql
BEGIN;

ALTER TABLE inventory.purchase_order RENAME TO purchase_order_old;
ALTER TABLE inventory.purchase_order_detail RENAME TO purchase_order_detail_old;
ALTER TABLE inventory.purchase_order_other_fee RENAME TO purchase_order_other_fee_old;
-- Index names are unique per schema, so the old ones make room for the new tables.
ALTER INDEX inventory.purchase_order_pkey RENAME TO purchase_order_old_pkey;
ALTER INDEX inventory.purchase_order_detail_pkey RENAME TO purchase_order_detail_old_pkey;
ALTER INDEX inventory.purchase_order_other_fee_pkey RENAME TO purchase_order_other_fee_old_pkey;

-- Master data

CREATE TABLE inventory.owner (
    owner_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name       VARCHAR(150) NOT NULL CHECK (btrim(name) <> ''),
    address    TEXT NOT NULL CHECK (btrim(address) <> ''),
    npwp       VARCHAR(30) NOT NULL CHECK (btrim(npwp) <> ''),
    phone      VARCHAR(60) NOT NULL CHECK (btrim(phone) <> ''),
    is_active  BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE inventory.ship_to (
    ship_to_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    address_name  VARCHAR(150) NOT NULL CHECK (btrim(address_name) <> ''),
    type          VARCHAR(20) NOT NULL CHECK (type IN ('workshop', 'other')),
    address       TEXT NOT NULL CHECK (btrim(address) <> ''),
    is_active     BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE finance.cost_of_accounting (
    coa_id      VARCHAR(20) PRIMARY KEY CHECK (btrim(coa_id) <> ''), -- typed by the user
    category_1  VARCHAR(150) NOT NULL CHECK (btrim(category_1) <> ''),
    category_2  VARCHAR(150) NOT NULL CHECK (btrim(category_2) <> ''),
    category_3  VARCHAR(150) NOT NULL CHECK (btrim(category_3) <> ''),
    name        VARCHAR(150) NOT NULL CHECK (btrim(name) <> ''),
    remarks     TEXT,
    is_active   BOOLEAN NOT NULL DEFAULT true
);

-- Purchase orders

CREATE TABLE inventory.purchase_order (
    po_id           VARCHAR(20) PRIMARY KEY DEFAULT 'PO-' || lpad(nextval('inventory.po_id_seq')::text, 6, '0'),
    vendor_id       VARCHAR(20) NOT NULL REFERENCES inventory.vendor(vendor_id),
    owner_id        UUID NOT NULL REFERENCES inventory.owner(owner_id),
    ship_to_id      UUID NOT NULL REFERENCES inventory.ship_to(ship_to_id),
    order_date      DATE NOT NULL,
    currency        CHAR(3) NOT NULL DEFAULT 'IDR' CHECK (currency ~ '^[A-Z]{3}$'),
    exchange_rate   NUMERIC(18,6) NOT NULL DEFAULT 1 CHECK (exchange_rate > 0),
    purchase_type   VARCHAR(20) NOT NULL CHECK (purchase_type IN ('rental', 'maintenance', 'manufacture')),
    payment_method  VARCHAR(20) NOT NULL CHECK (payment_method IN ('Cash', 'Bank Transfer', 'Credit Term', 'Company Card')),
    remarks         TEXT,
    created_by      UUID NOT NULL REFERENCES hr.users(user_id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT purchase_order_idr_rate CHECK (currency <> 'IDR' OR exchange_rate = 1)
);

CREATE TABLE inventory.purchase_order_detail (
    pod_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    po_id          VARCHAR(20) NOT NULL REFERENCES inventory.purchase_order(po_id),
    prd_id         UUID NOT NULL REFERENCES inventory.purchase_request_detail(prd_id),
    sku_id         VARCHAR(20) REFERENCES inventory.sku(sku_id),
    coa_id         VARCHAR(20) NOT NULL REFERENCES finance.cost_of_accounting(coa_id),
    item_name      VARCHAR(255) NOT NULL CHECK (btrim(item_name) <> ''),
    qty            NUMERIC(14,3) NOT NULL CHECK (qty > 0),
    unit           VARCHAR(20) NOT NULL CHECK (btrim(unit) <> ''),
    unit_price     NUMERIC(18,4) NOT NULL CHECK (unit_price >= 0),
    remarks        TEXT,
    cancelled_by   UUID REFERENCES hr.users(user_id),
    cancelled_at   TIMESTAMPTZ,
    cancel_reason  TEXT CHECK (btrim(cancel_reason) <> ''),
    CONSTRAINT purchase_order_detail_cancel_complete CHECK (num_nonnulls(cancelled_by, cancelled_at, cancel_reason) IN (0, 3))
);

CREATE TABLE inventory.purchase_order_other_fee (
    fee_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    po_id     VARCHAR(20) NOT NULL REFERENCES inventory.purchase_order(po_id),
    coa_id    VARCHAR(20) NOT NULL REFERENCES finance.cost_of_accounting(coa_id),
    amount    NUMERIC(18,2) NOT NULL CHECK (amount <> 0), -- negative: discount for the whole PO
    inc_cogs  BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE inventory.purchase_order_payment (
    payment_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    po_id          VARCHAR(20) NOT NULL REFERENCES inventory.purchase_order(po_id),
    cj_id          VARCHAR(50) NOT NULL CHECK (btrim(cj_id) <> ''), -- plain text, one CJ can pay several POs
    amount         NUMERIC(18,2) NOT NULL CHECK (amount > 0),
    payment_date   DATE NOT NULL,
    remarks        TEXT,
    created_by     UUID NOT NULL REFERENCES hr.users(user_id),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    cancelled_by   UUID REFERENCES hr.users(user_id),
    cancelled_at   TIMESTAMPTZ,
    cancel_reason  TEXT CHECK (btrim(cancel_reason) <> ''),
    CONSTRAINT purchase_order_payment_cancel_complete CHECK (num_nonnulls(cancelled_by, cancelled_at, cancel_reason) IN (0, 3))
);

CREATE TABLE inventory.purchase_item_unavailable (
    unavailable_id  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    prd_id          UUID NOT NULL REFERENCES inventory.purchase_request_detail(prd_id),
    reason          TEXT NOT NULL CHECK (btrim(reason) <> ''),
    created_by      UUID NOT NULL REFERENCES hr.users(user_id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    cleared_by      UUID REFERENCES hr.users(user_id),
    cleared_at      TIMESTAMPTZ,
    CONSTRAINT purchase_item_unavailable_clear_complete CHECK (num_nonnulls(cleared_by, cleared_at) IN (0, 2))
);

CREATE TABLE inventory.purchase_order_log (
    log_id      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    po_id       VARCHAR(20) NOT NULL REFERENCES inventory.purchase_order(po_id),
    pod_id      UUID REFERENCES inventory.purchase_order_detail(pod_id), -- empty: the PO itself, a fee, or a payment changed
    action      VARCHAR(20) NOT NULL CHECK (action IN ('create', 'edit', 'cancel', 'payment', 'cancel_payment')),
    changes     JSONB NOT NULL,
    user_id     UUID NOT NULL REFERENCES hr.users(user_id),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX purchase_order_order_date_idx ON inventory.purchase_order (order_date, po_id);
CREATE INDEX purchase_order_vendor_id_idx ON inventory.purchase_order (vendor_id);
CREATE INDEX purchase_order_detail_po_id_idx ON inventory.purchase_order_detail (po_id);
CREATE INDEX purchase_order_detail_prd_id_idx ON inventory.purchase_order_detail (prd_id);
-- A request item can be in only one active PO, also when two people save at the same time.
CREATE UNIQUE INDEX purchase_order_detail_active_prd_key ON inventory.purchase_order_detail (prd_id) WHERE cancelled_at IS NULL;
CREATE INDEX purchase_order_other_fee_po_id_idx ON inventory.purchase_order_other_fee (po_id);
CREATE INDEX purchase_order_payment_po_id_idx ON inventory.purchase_order_payment (po_id);
CREATE UNIQUE INDEX purchase_item_unavailable_active_key ON inventory.purchase_item_unavailable (prd_id) WHERE cleared_at IS NULL;
CREATE INDEX purchase_order_log_po_id_idx ON inventory.purchase_order_log (po_id, created_at);

-- The log can only be added to.
CREATE FUNCTION inventory.purchase_order_log_protect() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'purchase_order_log is append-only';
END;
$$;

CREATE TRIGGER purchase_order_log_protect
    BEFORE UPDATE OR DELETE OR TRUNCATE ON inventory.purchase_order_log
    FOR EACH STATEMENT EXECUTE FUNCTION inventory.purchase_order_log_protect();

COMMIT;
