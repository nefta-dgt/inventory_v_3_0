-- Master kategori + format SKU: <KAT1>-<KAT2>-<NNN>, contoh ELK-LTP-001
SET search_path TO inventory, public;

CREATE TABLE kategori_1 (
    kode  VARCHAR(5) PRIMARY KEY,
    nama  VARCHAR(100) NOT NULL
);

CREATE TABLE kategori_2 (
    kategori_1  VARCHAR(5) NOT NULL REFERENCES kategori_1(kode) ON UPDATE CASCADE,
    kode        VARCHAR(6) NOT NULL,
    nama        VARCHAR(100) NOT NULL,
    PRIMARY KEY (kategori_1, kode)
);

INSERT INTO kategori_1 (kode, nama) VALUES
('ELK', 'Elektronik'),
('FUR', 'Furniture'),
('MSN', 'Mesin'),
('PRL', 'Peralatan');

INSERT INTO kategori_2 (kategori_1, kode, nama) VALUES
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

-- sku_assets.kategori_* sekarang menyimpan KODE kategori
UPDATE sku_assets SET kategori_1 = NULL, kategori_2 = NULL;  -- nilai lama = nama kategori contoh
ALTER TABLE sku_assets ALTER COLUMN kategori_1 TYPE VARCHAR(5);
ALTER TABLE sku_assets ALTER COLUMN kategori_2 TYPE VARCHAR(6);
ALTER TABLE sku_assets ADD CONSTRAINT sku_assets_kategori_fkey
  FOREIGN KEY (kategori_1, kategori_2) REFERENCES kategori_2(kategori_1, kode) ON UPDATE CASCADE;

-- Nomor SKU berikutnya untuk satu kategori, contoh next_sku_id('ELK','LTP') -> 'ELK-LTP-001'
CREATE FUNCTION next_sku_id(k1 TEXT, k2 TEXT) RETURNS TEXT LANGUAGE sql STABLE AS $$
  SELECT k1 || '-' || k2 || '-' || lpad((COALESCE(MAX(substring(sku_id FROM '-(\d+)$')::int), 0) + 1)::text, 3, '0')
  FROM inventory.sku_assets
  WHERE sku_id ~ ('^' || k1 || '-' || k2 || '-\d+$')
$$;
