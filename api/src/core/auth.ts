import bcrypt from "bcryptjs";
import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { pool } from "./db.js";
import { effectivePermissions, resolvePermissions, type AuthUser } from "./permissions.js";

declare module "express-session" {
  interface SessionData {
    userId: string;
  }
}

declare module "express-serve-static-core" {
  interface Request {
    user?: AuthUser;
  }
}

// Nama cookie khusus inventory. Cookie localhost dipakai bersama semua port,
// jadi nama harus beda dari "connect.sid" milik rental.
export const SESSION_COOKIE = "inventory.sid";

// Dipakai agar waktu respons sama baik user ada maupun tidak.
const DUMMY_HASH = bcrypt.hashSync("tidak-dipakai", 10);

interface UserRow {
  user_id: string;
  username: string;
  password_hash: string;
  employee_name: string;
  is_active: boolean;
  role: string | null;
}

// Read on every request, so permission changes apply without signing in again.
// An account has its main role (hr.users.role, shared with rental) plus any extra roles in access.user_role.
// Rows with a scope are skipped: scopes are not supported yet, and ignoring one would grant too much.
const USER_WITH_PERMISSIONS = `
  select u.user_id, u.username, u.employee_name, u.is_active, u.role,
         array(select permission_key from access.role_permission
               where scope is null
                 and (role = u.role or role in (select role from access.user_role where user_id = u.user_id))
               union
               select permission_key from access.user_permission
               where user_id = u.user_id and effect = 'allow' and scope is null) as granted,
         array(select permission_key from access.user_permission
               where user_id = u.user_id and effect = 'deny') as denied
  from hr.users u
  where u.user_id = $1`;

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ error: "Not signed in" });
  const { rows } = await pool.query<Omit<UserRow, "password_hash"> & { granted: string[]; denied: string[] }>(
    USER_WITH_PERMISSIONS,
    [userId],
  );
  const row = rows[0];
  if (!row || !row.is_active) return res.status(401).json({ error: "Not signed in" });
  req.user = {
    userId: row.user_id,
    username: row.username,
    name: row.employee_name,
    role: row.role,
    permissions: resolvePermissions(row.role, row.granted, row.denied),
  };
  next();
}

const loginBody = z.object({ username: z.string().min(1), password: z.string().min(1) });

export const authRouter = Router();

authRouter.post("/login", async (req, res) => {
  const parsed = loginBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Username and password are required" });

  const { rows } = await pool.query<UserRow>(
    "select user_id, username, password_hash, employee_name, is_active, role from hr.users where username = $1",
    [parsed.data.username],
  );
  const row = rows[0];
  const match = await bcrypt.compare(parsed.data.password, row?.password_hash ?? DUMMY_HASH);
  if (!row || !row.is_active || !match) {
    return res.status(401).json({ error: "Incorrect username or password" });
  }

  req.session.regenerate((err) => {
    if (err) return res.status(500).json({ error: "Failed to create session" });
    req.session.userId = row.user_id;
    res.json({ username: row.username, name: row.employee_name, role: row.role });
  });
});

authRouter.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.clearCookie(SESSION_COOKIE);
    res.json({ ok: true });
  });
});

authRouter.get("/me", requireAuth, (req, res) => {
  const user = req.user!;
  res.json({
    username: user.username,
    name: user.name,
    role: user.role,
    permissions: effectivePermissions(user),
  });
});
