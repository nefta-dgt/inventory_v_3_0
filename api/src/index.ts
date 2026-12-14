import express from "express";
import session from "express-session";
import { env } from "./core/env.js";
import { pool } from "./core/db.js";
import { authRouter, requireAuth, SESSION_COOKIE } from "./core/auth.js";
import { notificationsRouter } from "./modules/common/notifications.js";
import { purchasingRouter } from "./modules/purchasing/index.js";
import { inventoryRouter } from "./modules/inventory/index.js";
import { assetsRouter } from "./modules/assets/index.js";

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "100kb" }));
app.use(
  session({
    name: SESSION_COOKIE,
    secret: env.sessionSecret,
    resave: false,
    saveUninitialized: false,
    // Sesi di memori server (sementara). Pindah ke penyimpanan permanen sebelum production.
    cookie: { httpOnly: true, sameSite: "lax", secure: env.isProd, maxAge: 1000 * 60 * 60 * 8 },
  }),
);

app.get("/api/health", async (_req, res) => {
  await pool.query("select 1");
  res.json({ ok: true });
});

// Umum
app.use("/api", authRouter);
app.use("/api", requireAuth, notificationsRouter);

// Section dipisah per prefix agar tidak bercampur
app.use("/api/purchasing", requireAuth, purchasingRouter);
app.use("/api/inventory", requireAuth, inventoryRouter);
app.use("/api/assets", requireAuth, assetsRouter);

app.use("/api", (_req, res) => res.status(404).json({ error: "Endpoint tidak ditemukan" }));

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: "Terjadi kesalahan di server" });
});

// 0.0.0.0: bisa diakses dari HP di jaringan lokal yang sama lewat IP PC.
// Tidak wajib untuk web dev server (Vite men-proxy /api ke sini dari proses
// Node di PC yang sama), tapi berguna kalau API dipanggil langsung.
app.listen(env.port, "0.0.0.0", () =>
  console.log(`Inventory API di http://localhost:${env.port} (dan 0.0.0.0)`),
);
