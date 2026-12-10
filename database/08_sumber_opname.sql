-- Tandai asal data stock opname, supaya riwayat Form Initial Balance bisa difilter
SET search_path TO inventory, public;

ALTER TABLE stock_opname_assets
  ADD COLUMN sumber VARCHAR(30) NOT NULL DEFAULT 'manual';

CREATE INDEX idx_so_sumber ON stock_opname_assets(sumber, "timestamp" DESC);
