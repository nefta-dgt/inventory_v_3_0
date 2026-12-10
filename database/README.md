# Database Staging (PostgreSQL + pgAdmin)

1. Buka pgAdmin, connect ke server PostgreSQL lokal.
2. Pakai database `company_staging` (tabel masuk schema `inventory`).
3. Klik kanan `company_staging` > **Query Tool**.
4. Buka & jalankan (F5) berurutan:
   - `01_schema.sql` (tabel, relasi, view `v_asset_stock`)
   - `02_seed.sql` (data dummy)
5. Cek: `SELECT * FROM inventory.v_asset_stock;`

Reset ulang: `DROP VIEW inventory.v_asset_stock; DROP TABLE inventory.inventory_assets_usage, inventory.inventory_assets_received_detail, inventory.inventory_assets_received; DROP TYPE inventory.department_enum;` lalu ulangi langkah 3.
