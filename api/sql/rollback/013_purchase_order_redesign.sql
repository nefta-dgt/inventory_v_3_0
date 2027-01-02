-- Undoes ../migrations/013_purchase_order_redesign.sql and brings the old tables back.
-- Stops without changing anything if a new table already contains data, because it would be lost.
-- The PO number sequence is not turned back.
BEGIN;

LOCK TABLE inventory.purchase_order, inventory.purchase_item_unavailable, inventory.owner, inventory.ship_to,
    finance.cost_of_accounting IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM inventory.purchase_order) THEN
        RAISE EXCEPTION 'The new purchase_order table contains purchase orders. Save them first.';
    END IF;
    IF EXISTS (SELECT 1 FROM inventory.purchase_item_unavailable) THEN
        RAISE EXCEPTION 'purchase_item_unavailable contains data. Save it first.';
    END IF;
    IF EXISTS (SELECT 1 FROM inventory.owner) OR EXISTS (SELECT 1 FROM inventory.ship_to)
        OR EXISTS (SELECT 1 FROM finance.cost_of_accounting) THEN
        RAISE EXCEPTION 'owner, ship_to, or cost_of_accounting contains data. Save it first.';
    END IF;
END;
$$;

DROP TABLE inventory.purchase_order_log;
DROP FUNCTION inventory.purchase_order_log_protect();
DROP TABLE inventory.purchase_item_unavailable;
DROP TABLE inventory.purchase_order_payment;
DROP TABLE inventory.purchase_order_other_fee;
DROP TABLE inventory.purchase_order_detail;
DROP TABLE inventory.purchase_order;
DROP TABLE finance.cost_of_accounting;
DROP TABLE inventory.ship_to;
DROP TABLE inventory.owner;

ALTER TABLE inventory.purchase_order_old RENAME TO purchase_order;
ALTER TABLE inventory.purchase_order_detail_old RENAME TO purchase_order_detail;
ALTER TABLE inventory.purchase_order_other_fee_old RENAME TO purchase_order_other_fee;
ALTER INDEX inventory.purchase_order_old_pkey RENAME TO purchase_order_pkey;
ALTER INDEX inventory.purchase_order_detail_old_pkey RENAME TO purchase_order_detail_pkey;
ALTER INDEX inventory.purchase_order_other_fee_old_pkey RENAME TO purchase_order_other_fee_pkey;

COMMIT;
