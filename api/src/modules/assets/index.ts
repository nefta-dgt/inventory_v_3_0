import { Router } from "express";

// Section assets (inventaris aset kantor/proyek): dipasang di /api/assets. Belum ada endpoint.
// Referensi fitur: branch inventory-assets (SKU aset, Initial Balance, Stock Opname).
// Jangan meng-import dari modules/purchasing atau modules/inventory; yang dipakai bersama hanya core/.
export const assetsRouter = Router();
