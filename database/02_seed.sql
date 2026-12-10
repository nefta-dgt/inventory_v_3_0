-- Data dummy staging
SET search_path TO inventory, public;

INSERT INTO inventory_assets_received (department, date, pic, remarks) VALUES
('Digital', '2026-11-03', 'Andi Pratama', 'Pengadaan laptop tim IT'),
('HR',      '2026-11-15', 'Siti Rahma',   'Perlengkapan kantor HR'),
('Rental',  '2026-12-01', 'Budi Santoso', 'Peralatan proyek rental');


INSERT INTO inventory_assets_received_detail (id_ar, nama_barang, merk, sn, qty, unit, remarks) VALUES
(1, 'Laptop',            'Lenovo ThinkPad E14', 'LNV-E14-0001', 5,  'unit', 'RAM 16GB'),
(1, 'Monitor 24"',       'Dell P2422H',         'DL-P24-7781',  5,  'unit', NULL),
(2, 'Kursi Kantor',      'Chitose',             NULL,           10, 'pcs',  'Warna hitam'),
(2, 'Printer',           'Epson L3210',         'EPS-L32-5521', 1,  'unit', NULL),
(3, 'Genset 5 kVA',      'Honda',               'HND-GS5-0912', 2,  'unit', 'Untuk site'),
(3, 'Selang Pompa Beton','Esser',               NULL,           20, 'meter', NULL);

INSERT INTO inventory_assets_usage (id_ard, employee, qty, location, purpose) VALUES
(1, 'Rina Wijaya',  1, 'Kantor Pusat - Lt. 2', 'Operasional developer'),
(1, 'Dedi Kurniawan', 1, 'Kantor Pusat - Lt. 2', 'Operasional developer'),
(3, 'Siti Rahma',   4, 'Ruang HR',            'Kursi staf HR'),
(5, 'Joko Susilo',  1, 'Site Proyek Bekasi',  'Supply listrik pompa');
