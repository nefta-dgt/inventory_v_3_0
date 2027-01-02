-- Run in schema inventory, database company_staging (staging)
-- Purchase Request status moves from the header to each item.
-- decision stores only what the request admin decides. Ordered, received, and handed over
-- will be derived from purchase order, goods received, and handover data in later stages.
BEGIN;

ALTER TABLE inventory.purchase_request_detail
    ADD COLUMN decision       VARCHAR(10) NOT NULL DEFAULT 'pending'
        CHECK (decision IN ('pending', 'forwarded', 'rejected')),
    ADD COLUMN decided_by     UUID REFERENCES hr.users(user_id),
    ADD COLUMN decided_at     TIMESTAMPTZ,
    ADD COLUMN reject_reason  TEXT,
    ADD CONSTRAINT purchase_request_detail_decision_complete CHECK (
        (decision = 'pending') = (decided_by IS NULL)
        AND (decision = 'pending') = (decided_at IS NULL)
        AND (decision = 'rejected') = (reject_reason IS NOT NULL)
    );

-- Generated column that was always 'received'; it carries no information.
ALTER TABLE inventory.purchase_request DROP COLUMN status;

COMMIT;
