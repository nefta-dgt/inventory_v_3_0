-- Undoes ../migrations/015_goods_received.sql and brings the old tables back.
-- Stops without changing anything if there is already a goods received record, because it would be lost.
BEGIN;

LOCK TABLE inventory.goods_received IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM inventory.goods_received) THEN
        RAISE EXCEPTION 'The new goods_received table contains records. Save them first.';
    END IF;
END;
$$;

DROP TABLE inventory.goods_received_photo;
DROP TABLE inventory.goods_received_detail;
DROP TABLE inventory.goods_received;
DROP SEQUENCE inventory.gr_id_seq;

ALTER TABLE inventory.goods_received_old RENAME TO goods_received;
ALTER TABLE inventory.goods_received_detail_old RENAME TO goods_received_detail;
ALTER INDEX inventory.goods_received_old_pkey RENAME TO goods_received_pkey;
ALTER INDEX inventory.goods_received_detail_old_pkey RENAME TO goods_received_detail_pkey;

COMMIT;
