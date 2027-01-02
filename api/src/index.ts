import express from "express";
import session from "express-session";
import { existsSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { env } from "./core/env.js";
import { pool } from "./core/db.js";
import { authRouter, requireAuth, SESSION_COOKIE } from "./core/auth.js";
import { notificationsRouter } from "./modules/common/notifications.js";
import { purchaseRequestRouter } from "./modules/purchase-request/index.js";
import { purchasingRouter } from "./modules/purchasing/index.js";
import { goodsReceivedRouter } from "./modules/goods-received/index.js";
import { inventoryRouter } from "./modules/inventory/index.js";
import { assetsRouter } from "./modules/assets/index.js";

const app = express();
app.disable("x-powered-by");
// Di belakang proxy HTTPS (Coolify/Traefik): percayai X-Forwarded-Proto, supaya cookie sesi secure terkirim saat diakses lewat HTTPS.
app.set("trust proxy", 1);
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
app.use("/api/purchase-requests", requireAuth, purchaseRequestRouter);
app.use("/api/purchasing", requireAuth, purchasingRouter);
app.use("/api/goods-received", requireAuth, goodsReceivedRouter);
app.use("/api/inventory", requireAuth, inventoryRouter);
app.use("/api/assets", requireAuth, assetsRouter);

app.use("/api", (_req, res) => res.status(404).json({ error: "Endpoint not found" }));

// Production: web (hasil build web/dist) disajikan server yang sama. Saat pengembangan dilayani Vite.
const webDist = fileURLToPath(new URL("../../web/dist/", import.meta.url));
if (env.isProd && existsSync(webDist)) {
  // redirect: false karena ada route halaman /assets/... yang senama dengan folder hasil build Vite.
  app.use(express.static(webDist, { index: false, redirect: false }));
  // Route halaman (tanpa ekstensi) dikirimi index.html supaya reload dan tautan langsung berfungsi.
  app.use((req, res, next) => {
    if ((req.method !== "GET" && req.method !== "HEAD") || extname(req.path)) return next();
    res.sendFile(join(webDist, "index.html"));
  });
}

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: "Something went wrong on the server" });
});

// 0.0.0.0: bisa diakses dari HP di jaringan lokal yang sama lewat IP PC.
// Tidak wajib untuk web dev server (Vite men-proxy /api ke sini dari proses
// Node di PC yang sama), tapi berguna kalau API dipanggil langsung.
app.listen(env.port, "0.0.0.0", () =>
  console.log(`Inventory API at http://localhost:${env.port} (and 0.0.0.0)`),
);
