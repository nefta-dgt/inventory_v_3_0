import { Router } from "express";

// Section inventory: dipasang di /api/inventory. Belum ada endpoint.
// Stok hanya boleh diubah lewat modul ini.
// Jangan meng-import dari modules/purchasing; yang dipakai bersama hanya core/.
export const inventoryRouter = Router();
