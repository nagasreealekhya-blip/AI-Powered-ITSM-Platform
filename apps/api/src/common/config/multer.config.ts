/**
 * Multer configuration for ticket attachment uploads.
 * Files are stored to disk; controller streams to MinIO in production.
 */
import multer from 'multer';
import * as path from 'path';
import * as fs from 'fs';

const UPLOAD_DIR = './uploads/tickets';

// Ensure upload directory exists
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

export const multerConfig = {
  multer: multer({
    storage: multer.diskStorage({
      destination: UPLOAD_DIR,
      filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
        const ext = path.extname(file.originalname);
        cb(null, `${file.fieldname}-${uniqueSuffix}${ext}`);
      },
    }),
    limits: {
      fileSize: 25 * 1024 * 1024, // 25MB max
    },
    fileFilter: (req, file, cb) => {
      // Block dangerous file types
      const blockedExtensions = [
        '.exe', '.bat', '.sh', '.cmd', '.com', '.ps1', '.vbs', '.js',
      ];
      const ext = path.extname(file.originalname).toLowerCase();
      if (blockedExtensions.includes(ext)) {
        return cb(new Error('File type not allowed'), false);
      }
      cb(null, true);
    },
  }),
};
