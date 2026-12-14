-- Schema assets untuk database STAGING. Struktur mengikuti ekspor schema `assets` (11 Des 2026),
-- hanya tabel yang dipakai halaman Assets. Pilihan kondisi dan daftar kategori dari branch inventory-assets.
-- Sengaja gagal kalau schema sudah ada, supaya tidak menimpa apa pun.
BEGIN;
CREATE SCHEMA assets;

CREATE TYPE assets.asset_condition_enum AS ENUM ('Baik', 'Rusak Ringan', 'Rusak Berat', 'Hilang');

CREATE TABLE assets.kategori_1 (
    kode  VARCHAR(5) PRIMARY KEY,
    nama  VARCHAR(100) NOT NULL
);

CREATE TABLE assets.kategori_2 (
    kategori_1  VARCHAR(5) NOT NULL REFERENCES assets.kategori_1(kode) ON UPDATE CASCADE,
    kode        VARCHAR(6) NOT NULL,
    nama        VARCHAR(100) NOT NULL,
    PRIMARY KEY (kategori_1, kode)
);

CREATE SEQUENCE assets.sku_assets_seq;

CREATE TABLE assets.sku_assets (
    sku_id         VARCHAR(20) PRIMARY KEY DEFAULT 'AST-' || lpad(nextval('assets.sku_assets_seq')::text, 5, '0'),
    "timestamp"    TIMESTAMP NOT NULL DEFAULT NOW(),
    user_id        UUID REFERENCES hr.users(user_id) ON DELETE SET NULL,
    item_name      VARCHAR(150) NOT NULL,
    unit           VARCHAR(20) NOT NULL DEFAULT 'unit',
    serial_number  VARCHAR(100),
    merk           VARCHAR(100),
    remarks        TEXT,
    foto           VARCHAR(255),
    kategori_1     VARCHAR(5),
    kategori_2     VARCHAR(6),
    FOREIGN KEY (kategori_1, kategori_2) REFERENCES assets.kategori_2(kategori_1, kode) ON UPDATE CASCADE
);

CREATE TABLE assets.initial_assets (
    "timestamp"  TIMESTAMP NOT NULL DEFAULT NOW(),
    date         DATE NOT NULL DEFAULT CURRENT_DATE,
    qty          INTEGER NOT NULL CHECK (qty > 0),
    location     VARCHAR(150) NOT NULL,
    pic          VARCHAR(100) NOT NULL,
    sku_id       VARCHAR(20) PRIMARY KEY REFERENCES assets.sku_assets(sku_id) ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE TABLE assets.stock_opname_assets (
    id           SERIAL PRIMARY KEY,
    "timestamp"  TIMESTAMP NOT NULL DEFAULT NOW(),
    user_id      UUID REFERENCES hr.users(user_id) ON DELETE SET NULL,
    so_date      DATE NOT NULL DEFAULT CURRENT_DATE,
    sku_id       VARCHAR(20) NOT NULL REFERENCES assets.sku_assets(sku_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    qty          INTEGER NOT NULL CHECK (qty >= 0),
    condition    assets.asset_condition_enum NOT NULL DEFAULT 'Baik',
    location     VARCHAR(150) NOT NULL,
    pic          VARCHAR(100) NOT NULL,
    foto         TEXT[] NOT NULL DEFAULT '{}',
    sumber       VARCHAR(30) NOT NULL DEFAULT 'manual'
);

INSERT INTO assets.kategori_1 (kode, nama) VALUES
('ELK', 'Elektronik'),
('FUR', 'Furniture'),
('MSN', 'Mesin'),
('PRL', 'Peralatan');

INSERT INTO assets.kategori_2 (kategori_1, kode, nama) VALUES
-- Elektronik
('ELK','AC','AC'), ('ELK','ACL','Air Cooler'), ('ELK','ACLR','Air Cooler (lama)'), ('ELK','AWF','Adaptor Wifi'),
('ELK','BLW','Blower'), ('ELK','CCR','Mesin Absen Check Roll'), ('ELK','CCTV','CCTV'), ('ELK','CFM','Coffee Maker'),
('ELK','CLN','Cleaner'), ('ELK','CPU','CPU'), ('ELK','DSC','Dash Cam'), ('ELK','DSP','Dispenser'), ('ELK','DVR','DVR'),
('ELK','FDR','Filament Dryer'), ('ELK','FKT','Filament Konektor'), ('ELK','FNR','Mesin Absen Finger'),
('ELK','HPK','HP Kantor'), ('ELK','HRD','Hard Disk'), ('ELK','HT','HT'), ('ELK','HTG','Heat Gun'),
('ELK','KAL','Kalkulator'), ('ELK','KLS','Kulkas'), ('ELK','KPS','Kipas Angin'), ('ELK','KYB','Keyboard'),
('ELK','LMP','Lampu'), ('ELK','LMR','Laminating Roll'), ('ELK','LTP','Laptop'), ('ELK','MCW','Microwave'),
('ELK','MDM','Modem'), ('ELK','MON','Monitor'), ('ELK','MSC','Mesin Cuci'), ('ELK','PCL','Panci Listrik'),
('ELK','PMS','Pompa Submersible'), ('ELK','PNL','Panel Listrik'), ('ELK','PRN','Printer'), ('ELK','PWS','Power Supply'),
('ELK','RTR','Router'), ('ELK','SCN','Scanner'), ('ELK','SHR','Shredder'), ('ELK','SNT','Senter'),
('ELK','SNY','Pompa Air Sanyo'), ('ELK','SPK','Speaker'), ('ELK','SST','Sound System'), ('ELK','STB','Stabilizer'),
('ELK','STC','Switch'), ('ELK','STL','Starlink'), ('ELK','SYG','Synology / NAS'), ('ELK','TLK','Telepon Kantor'),
('ELK','TOA','Toa / Megaphone'), ('ELK','TRF','Trafo'), ('ELK','TTS','Total Station / Alat Survey'), ('ELK','TV','TV'),
('ELK','UPS','UPS'), ('ELK','USBH','USB Hub'), ('ELK','WTH','Water Heater'),
-- Furniture
('FUR','BRK','Brankas'), ('FUR','CNB','Container Box'), ('FUR','ETL','Etalase'), ('FUR','GTB','Gantungan Baju'),
('FUR','KCS','Kitchen Set'), ('FUR','KRS','Kursi'), ('FUR','LCI','Laci'), ('FUR','LKR','Loker'), ('FUR','LMR','Lemari'),
('FUR','MEJ','Meja'), ('FUR','PPNT','Papan Tulis'), ('FUR','RAK','Rak'), ('FUR','SOF','Sofa'), ('FUR','TRL','Troli'),
-- Mesin
('MSN','ARX','Armix'), ('MSN','BBP','Mesin Bobok Pipa'), ('MSN','BND','Mesin Bending'), ('MSN','BOR','Mesin Bor'),
('MSN','CRB','Coring Beton'), ('MSN','CTB','Cutting Beton'), ('MSN','GNS','Genset'), ('MSN','GRD','Gerinda'),
('MSN','IMP','Impact'), ('MSN','JHT','Mesin Jahit'), ('MSN','KMP','Kompresor'), ('MSN','MLN','Molen'),
('MSN','PTL','Power Trowel'), ('MSN','PWP','Power Pack'), ('MSN','STK','Stamper Kuda'),
('MSN','STP','Stamper / Plate Compactor'), ('MSN','TMB','Mesin Timbangan'), ('MSN','VBR','Vibrator'),
-- Peralatan
('PRL','AFY','Air Fryer'), ('PRL','APR','APAR'), ('PRL','CHB','Chain Block'), ('PRL','CNT','Container'),
('PRL','CO2','Tabung CO2'), ('PRL','CON','Cone'), ('PRL','CRP','Crane Portabel'), ('PRL','DLB','Dispenser Lakban'),
('PRL','GBA','Gerobak Angkong'), ('PRL','GPM','Gunting Plat Manual'), ('PRL','KCB','Kaca Pembesar'),
('PRL','LPG','Tabung LPG'), ('PRL','LTR','Literan'), ('PRL','OKS','Tabung Oksigen (O2)'), ('PRL','P3K','Kotak P3K'),
('PRL','PMK','Pembolong / Pemotong Kertas'), ('PRL','PPA','Pipa Air'), ('PRL','PRM','Prisma'),
('PRL','RVB','River Block'), ('PRL','SPB','Stapler Besar'), ('PRL','STB','Stang Blender'), ('PRL','TGG','Tangga'),
('PRL','TKS','Tangki Solar'), ('PRL','TMB','Timbangan'), ('PRL','TOR','Toren'), ('PRL','TPA','Tempat Absen'),
('PRL','TRD','Tripod'), ('PRL','TRL','Troli'), ('PRL','TRM','Termos');

COMMIT;
