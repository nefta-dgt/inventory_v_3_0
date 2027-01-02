-- Run in schema inventory, database company_staging (staging)
-- New Purchase Request structure: docs/dokumentasi/purchase-request/purchase-request_architecture.id.md
-- The old tables are kept unchanged under the names *_old. Their data is not copied: accepted items
-- have no Purchase By, and date, remarks, and multiple objects have no place in the new structure.
-- PR numbers continue from the same sequence, so new numbers never repeat old ones.
-- Undo with ../rollback/010_purchase_request_redesign.sql
BEGIN;

ALTER TABLE inventory.purchase_request RENAME TO purchase_request_old;
ALTER TABLE inventory.purchase_request_detail RENAME TO purchase_request_detail_old;
-- Index names are unique per schema, so the old ones make room for the new tables.
ALTER INDEX inventory.purchase_request_pkey RENAME TO purchase_request_old_pkey;
ALTER INDEX inventory.purchase_request_pr_no_key RENAME TO purchase_request_old_pr_no_key;
ALTER INDEX inventory.purchase_request_detail_pkey RENAME TO purchase_request_detail_old_pkey;
ALTER INDEX inventory.purchase_request_detail_pr_id_idx RENAME TO purchase_request_detail_old_pr_id_idx;

CREATE TABLE inventory.purchase_request (
    pr_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pr_no             VARCHAR(20) NOT NULL UNIQUE DEFAULT 'PR-' || lpad(nextval('inventory.pr_no_seq')::text, 6, '0'),
    requester_id      UUID NOT NULL REFERENCES hr.users(user_id),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    purchase_purpose  TEXT NOT NULL CHECK (btrim(purchase_purpose) <> '')
);

CREATE TABLE inventory.purchase_request_detail (
    prd_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pr_id          UUID NOT NULL REFERENCES inventory.purchase_request(pr_id),
    sku_id         VARCHAR(20) REFERENCES inventory.sku(sku_id),
    item_name      VARCHAR(255) NOT NULL CHECK (btrim(item_name) <> ''),
    qty            NUMERIC(14,3) NOT NULL CHECK (qty > 0),
    unit           VARCHAR(20) NOT NULL CHECK (btrim(unit) <> ''),
    pic            VARCHAR(150) NOT NULL CHECK (btrim(pic) <> ''),
    department     VARCHAR(50) NOT NULL CHECK (department IN ('inventory', 'machining', 'maintenance', 'other')),
    object         VARCHAR(255) NOT NULL CHECK (btrim(object) <> ''),
    status         VARCHAR(10) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'accepted', 'rejected', 'cancelled', 'closed')),
    decided_by     UUID REFERENCES hr.users(user_id),
    decided_at     TIMESTAMPTZ,
    purchase_by    VARCHAR(150) CHECK (btrim(purchase_by) <> ''),
    reject_reason  TEXT CHECK (btrim(reject_reason) <> ''),
    closed_by      UUID REFERENCES hr.users(user_id),
    closed_at      TIMESTAMPTZ,
    close_reason   TEXT CHECK (btrim(close_reason) <> ''),
    -- Each column is filled exactly when the status needs it.
    CONSTRAINT purchase_request_detail_status_complete CHECK (
        (status IN ('accepted', 'rejected', 'closed')) = (decided_by IS NOT NULL)
        AND (status IN ('accepted', 'rejected', 'closed')) = (decided_at IS NOT NULL)
        AND (status IN ('accepted', 'closed')) = (purchase_by IS NOT NULL)
        AND (status = 'rejected') = (reject_reason IS NOT NULL)
        AND (status = 'closed') = (closed_by IS NOT NULL)
        AND (status = 'closed') = (closed_at IS NOT NULL)
        AND (status = 'closed') = (close_reason IS NOT NULL)
    )
);

CREATE TABLE inventory.purchase_request_log (
    log_id      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    pr_id       UUID NOT NULL REFERENCES inventory.purchase_request(pr_id),
    prd_id      UUID REFERENCES inventory.purchase_request_detail(prd_id), -- empty: the request itself changed
    action      VARCHAR(20) NOT NULL
        CHECK (action IN ('create', 'edit', 'cancel', 'accept', 'reject', 'return_to_pending', 'close')),
    changes     JSONB NOT NULL,
    user_id     UUID NOT NULL REFERENCES hr.users(user_id),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX purchase_request_requester_idx ON inventory.purchase_request (requester_id, created_at);
CREATE INDEX purchase_request_created_at_idx ON inventory.purchase_request (created_at);
CREATE INDEX purchase_request_detail_pr_id_idx ON inventory.purchase_request_detail (pr_id);
CREATE INDEX purchase_request_detail_status_idx ON inventory.purchase_request_detail (status);
CREATE INDEX purchase_request_log_pr_id_idx ON inventory.purchase_request_log (pr_id, created_at);

-- The log can only be added to.
CREATE FUNCTION inventory.purchase_request_log_protect() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'purchase_request_log is append-only';
END;
$$;

CREATE TRIGGER purchase_request_log_protect
    BEFORE UPDATE OR DELETE OR TRUNCATE ON inventory.purchase_request_log
    FOR EACH STATEMENT EXECUTE FUNCTION inventory.purchase_request_log_protect();

COMMIT;
