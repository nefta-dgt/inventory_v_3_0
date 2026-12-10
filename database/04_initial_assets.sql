-- Initial Assets - aset awal (saldo awal sebelum sistem dipakai)
SET search_path TO inventory, public;

CREATE TABLE initial_assets (
    id             SERIAL PRIMARY KEY,
    "timestamp"    TIMESTAMP NOT NULL DEFAULT NOW(),
    date           DATE NOT NULL DEFAULT CURRENT_DATE,
    items_name     VARCHAR(150) NOT NULL,
    qty            INT NOT NULL CHECK (qty > 0),
    serial_number  VARCHAR(100),
    location       VARCHAR(150) NOT NULL,
    pic            VARCHAR(100) NOT NULL
);

-- Data dummy acak
INSERT INTO initial_assets (date, items_name, qty, serial_number, location, pic)
SELECT DATE '2026-01-02' + (floor(random() * 30))::int,
       it.name,
       CASE WHEN it.has_sn THEN 1 ELSE 2 + floor(random() * 20)::int END,
       CASE WHEN it.has_sn THEN upper(substr(md5(random()::text), 1, 10)) END,
       (ARRAY['Kantor Pusat - Lt. 1','Kantor Pusat - Lt. 2','Ruang HR','Ruang Server','Gudang Cikarang','Workshop Pompa','Site Proyek Bekasi'])[1 + floor(random() * 7)::int],
       (ARRAY['Andi Pratama','Siti Rahma','Budi Santoso','Maya Lestari','Agus Setiawan','Hendra Gunawan'])[1 + floor(random() * 6)::int]
FROM (VALUES
  ('Laptop Lenovo ThinkPad T480', true), ('Laptop HP ProBook 440', true), ('PC Desktop Dell OptiPlex', true),
  ('Monitor Samsung 22 inch', true), ('Printer Canon G2010', true), ('Proyektor Epson EB-X500', true),
  ('UPS APC 1200VA', true), ('Server Rack 42U', true), ('Kursi Kantor', false), ('Meja Kerja', false),
  ('Lemari Arsip', false), ('AC Daikin 1 PK', true), ('Pompa Beton Portable Sany', true),
  ('Genset 10 kVA Yanmar', true), ('Kompresor Angin', true), ('Pipa Pompa Beton 3m', false),
  ('Helm Safety', false), ('Toolbox Krisbow', false), ('Mesin Las Lakoni', true), ('CCTV Hikvision', true)
) AS it(name, has_sn);
