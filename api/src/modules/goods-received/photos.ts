import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { Rejected } from "./shared.js";

// Delivery note photos are kept in api/uploads/goods-received (not in Git). They are only sent by this module's own
// endpoint, which checks goods_received:view. File names are random and never shown.
export const PHOTO_DIR = fileURLToPath(new URL("../../../uploads/goods-received/", import.meta.url));
mkdirSync(PHOTO_DIR, { recursive: true });

export const MAX_PHOTOS = 5; // per GRC
export const TOO_MANY = `A GRC can have at most ${MAX_PHOTOS} photos`;

// Kept in memory until everything has been checked, so a refused request leaves no file behind.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: MAX_PHOTOS, fields: 1, fieldSize: 512 * 1024 },
}).array("photos", MAX_PHOTOS);

const MESSAGES: Record<string, string> = {
  LIMIT_FILE_SIZE: "Each photo can be at most 5 MB",
  LIMIT_FILE_COUNT: TOO_MANY,
  LIMIT_UNEXPECTED_FILE: TOO_MANY, // multer's code for one file too many in this field
};

export function readPhotos(req: Request, res: Response, next: NextFunction) {
  upload(req, res, (err: unknown) => {
    if (!err) return next();
    // Anything else that fails here is a broken or interrupted upload, not a server error.
    next(new Rejected(400, (err instanceof multer.MulterError && MESSAGES[err.code]) || "The photos could not be read. Try again"));
  });
}

// Decided by the first bytes of the file, not by the name or type the browser sends.
function extensionOf(data: Buffer): string | null {
  if (data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return ".jpg";
  if (data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return ".png";
  if (data.toString("latin1", 0, 4) === "RIFF" && data.toString("latin1", 8, 12) === "WEBP") return ".webp";
  return null;
}

export interface NewPhoto {
  file: string;
  data: Buffer;
}

export function checkPhotos(req: Request): NewPhoto[] {
  return ((req.files as Express.Multer.File[] | undefined) ?? []).map(({ buffer }) => {
    const extension = extensionOf(buffer);
    if (!extension) throw new Rejected(400, "Photos must be JPG, PNG, or WEBP");
    return { file: randomUUID() + extension, data: buffer };
  });
}

// Runs work after writing the files, and removes them again if it fails.
export async function withFiles<T>(photos: NewPhoto[], work: () => Promise<T>): Promise<T> {
  try {
    for (const p of photos) await writeFile(join(PHOTO_DIR, p.file), p.data, { flag: "wx" });
    return await work();
  } catch (err) {
    await Promise.all(photos.map((p) => unlink(join(PHOTO_DIR, p.file)).catch(() => {})));
    throw err;
  }
}
