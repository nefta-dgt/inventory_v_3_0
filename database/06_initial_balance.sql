-- Form Initial Balance: kategori di SKU + foto di stock opname
SET search_path TO inventory, public;

ALTER TABLE sku_assets
  ADD COLUMN kategori_1 VARCHAR(100),
  ADD COLUMN kategori_2 VARCHAR(100);

ALTER TABLE stock_opname_assets
  ADD COLUMN foto TEXT[] NOT NULL DEFAULT '{}';
