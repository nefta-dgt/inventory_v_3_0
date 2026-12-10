-- Data dummy acak tambahan (boleh dijalankan berulang)
SET search_path TO inventory, public;

DO $$
DECLARE
  pics      text[] := ARRAY['Andi Pratama','Siti Rahma','Budi Santoso','Rina Wijaya','Dedi Kurniawan','Joko Susilo','Maya Lestari','Agus Setiawan','Fitri Handayani','Hendra Gunawan'];
  employees text[] := ARRAY['Rina Wijaya','Dedi Kurniawan','Joko Susilo','Maya Lestari','Agus Setiawan','Fitri Handayani','Hendra Gunawan','Yusuf Maulana','Dewi Anggraini','Rudi Hartono','Lina Marlina','Taufik Hidayat'];
  locations text[] := ARRAY['Kantor Pusat - Lt. 1','Kantor Pusat - Lt. 2','Ruang HR','Ruang Server','Gudang Cikarang','Site Proyek Bekasi','Site Proyek Karawang','Site Proyek Tangerang','Workshop Pompa'];
  purposes  text[] := ARRAY['Operasional harian','Pengganti barang rusak','Karyawan baru','Kebutuhan proyek','Perawatan unit','Backup / cadangan'];
  -- nama | merk | unit | department
  catalog   text[][] := ARRAY[
    ['Laptop','Lenovo ThinkPad E14','unit','Digital'],
    ['Laptop','ASUS ExpertBook B1','unit','Digital'],
    ['Monitor 24 inch','Dell P2422H','unit','Digital'],
    ['Mouse Wireless','Logitech M331','pcs','Digital'],
    ['Keyboard','Logitech K120','pcs','Digital'],
    ['Router','MikroTik hAP ax2','unit','Digital'],
    ['Switch 24 Port','TP-Link TL-SG1024','unit','Digital'],
    ['Harddisk Eksternal 1TB','WD Elements','unit','Digital'],
    ['Kursi Kantor','Chitose','pcs','HR'],
    ['Meja Kerja','Informa','pcs','HR'],
    ['Printer','Epson L3210','unit','HR'],
    ['Lemari Arsip','Brother','unit','HR'],
    ['Dispenser','Miyako','unit','HR'],
    ['Kertas A4','Sinar Dunia','rim','HR'],
    ['Genset 5 kVA','Honda','unit','Rental'],
    ['Selang Pompa Beton','Esser','meter','Rental'],
    ['Pipa Pompa Beton 3m','Schwing','batang','Rental'],
    ['Clamp Pipa','Putzmeister','pcs','Rental'],
    ['Helm Safety','MSA','pcs','Rental'],
    ['Rompi Safety','Krisbow','pcs','Rental'],
    ['Sepatu Safety','King''s','pasang','Rental'],
    ['Oli Hidrolik','Shell Tellus','liter','Rental']
  ];
  dept text;
  ar_id int;
  ard_id int;
  c int;
  q int;
  used int;
BEGIN
  FOR i IN 1..25 LOOP
    dept := (ARRAY['Digital','HR','Rental'])[1 + floor(random() * 3)::int];
    INSERT INTO inventory_assets_received (department, date, pic, remarks)
    VALUES (dept::department_enum,
            CURRENT_DATE - (floor(random() * 365))::int,
            pics[1 + floor(random() * array_length(pics, 1))::int],
            'Penerimaan batch ' || i)
    RETURNING id_ar INTO ar_id;

    FOR j IN 1..(1 + floor(random() * 4))::int LOOP
      -- pilih barang yang cocok dengan department
      LOOP
        c := 1 + floor(random() * array_length(catalog, 1))::int;
        EXIT WHEN catalog[c][4] = dept;
      END LOOP;
      q := CASE WHEN catalog[c][3] IN ('unit') THEN 1 + floor(random() * 5)::int
                ELSE 5 + floor(random() * 46)::int END;
      INSERT INTO inventory_assets_received_detail (id_ar, nama_barang, merk, sn, qty, unit, remarks)
      VALUES (ar_id, catalog[c][1], catalog[c][2],
              CASE WHEN catalog[c][3] = 'unit' THEN upper(substr(md5(random()::text), 1, 10)) END,
              q, catalog[c][3], NULL)
      RETURNING id_ard INTO ard_id;

      -- pemakaian acak, tidak melebihi qty
      used := 0;
      FOR k IN 1..floor(random() * 3)::int LOOP
        EXIT WHEN used >= q;
        c := 1 + floor(random() * least(q - used, 5))::int;
        INSERT INTO inventory_assets_usage (id_ard, employee, qty, location, purpose)
        VALUES (ard_id,
                employees[1 + floor(random() * array_length(employees, 1))::int],
                c,
                locations[1 + floor(random() * array_length(locations, 1))::int],
                purposes[1 + floor(random() * array_length(purposes, 1))::int]);
        used := used + c;
      END LOOP;
    END LOOP;
  END LOOP;
END $$;
