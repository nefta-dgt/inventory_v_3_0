-- Undoes ../migrations/010_purchase_request_redesign.sql and brings the old tables back.
-- Stops without changing anything if the new tables already contain requests, because they would be lost.
BEGIN;

LOCK TABLE inventory.purchase_request IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM inventory.purchase_request) THEN
        RAISE EXCEPTION 'The new purchase_request table contains requests. Save them first.';
    END IF;
END;
$$;

DROP TABLE inventory.purchase_request_log;
DROP FUNCTION inventory.purchase_request_log_protect();
DROP TABLE inventory.purchase_request_detail;
DROP TABLE inventory.purchase_request;

ALTER TABLE inventory.purchase_request_old RENAME TO purchase_request;
ALTER TABLE inventory.purchase_request_detail_old RENAME TO purchase_request_detail;
ALTER INDEX inventory.purchase_request_old_pkey RENAME TO purchase_request_pkey;
ALTER INDEX inventory.purchase_request_old_pr_no_key RENAME TO purchase_request_pr_no_key;
ALTER INDEX inventory.purchase_request_detail_old_pkey RENAME TO purchase_request_detail_pkey;
ALTER INDEX inventory.purchase_request_detail_old_pr_id_idx RENAME TO purchase_request_detail_pr_id_idx;

COMMIT;
