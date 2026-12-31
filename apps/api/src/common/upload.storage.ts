import { diskStorage } from 'multer';
import { randomUUID } from 'crypto';
import { existsSync, mkdirSync } from 'fs';
import path from 'path';

const UPLOAD_ROOT = path.join(process.cwd(), process.env.UPLOAD_DIR || 'uploads', 'incidents');

function ensureDir(): string {
  if (!existsSync(UPLOAD_ROOT)) mkdirSync(UPLOAD_ROOT, { recursive: true });
  return UPLOAD_ROOT;
}

/** Multer disk storage used by incident attachment uploads. */
export const incidentStorage = diskStorage({
  destination: (_req, _file, cb) => cb(null, ensureDir()),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).slice(0, 12);
    cb(null, `${Date.now()}-${randomUUID()}${ext}`);
  },
});

export const ATTACHMENT_UPLOAD_ROOT = UPLOAD_ROOT;
